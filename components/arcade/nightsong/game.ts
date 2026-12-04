// The engine: Pixi render + the lookahead scheduler + the rAF draw loop that reads the audio clock. This
// consolidates the scheduler, notes, Gloam, valley re-light, bloom, input and scoring into one cohesive
// module (fewer type boundaries = fewer bugs). The sacred rule from the spec: the SONG runs off
// audioCtx.currentTime; rAF only draws; input is mapped onto the audio timeline before it is judged.

import type * as PixiNS from "pixi.js";
import { deviceBudget } from "@/lib/perf/device";
import { glowTexture, ringTexture } from "../engine/textures";
import { makeClock, anchor, nowAudioMs, inputToAudioMs, type Clock } from "./clock";
import { makeSong, buildChart, LANE_HZ, sectionAtBar, chordAtBeat, type Song, type SectionName } from "./song";
import { makeMusic, setMuted, kick, snare, hat, bass, pad, metroClick, leadNote, type Music } from "./music";
import { windowsFor, nearestNote, classify, type Windows, type JudgeNote } from "./judge";
import type { GameApi, GameInit, Judgment } from "./state";

const SCHEDULE_AHEAD = 0.12; // s
const LOOKAHEAD_TICK = 25; // ms
const LANE_COLOR_COOL: [number, number, number] = [0x9f, 0xd8, 0xff];
const LANE_COLOR_WARM: [number, number, number] = [0xff, 0xd2, 0x7a];

interface RtNote extends JudgeNote {
  beat: number;
  lane: 0 | 1 | 2 | 3;
  chord: boolean;
  result: Judgment | null;
  sprite: PixiNS.Sprite | null;
  trail: PixiNS.Sprite | null; // additive ribbon streaming up behind the falling note
  fade: number; // >0 while a judged note's sprite fades out
}

interface Flare {
  sprite: PixiNS.Sprite;
  life: number;
  max: number;
  from: number;
  to: number;
}

// A short-lived vertical column of light that blooms up a lane on a clean hit (draw-only juice).
interface Beam {
  sprite: PixiNS.Sprite;
  life: number;
  max: number;
  peak: number; // peak alpha
}

// A soft spark that drifts up off the seam on a clean hit (draw-only juice, count scaled by budget).
interface Spark {
  sprite: PixiNS.Sprite;
  life: number;
  max: number;
  vx: number;
  vy: number;
  x: number;
  y: number;
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function mixRgb(a: [number, number, number], b: [number, number, number], t: number): number {
  const r = Math.round(lerp(a[0], b[0], t));
  const g = Math.round(lerp(a[1], b[1], t));
  const bl = Math.round(lerp(a[2], b[2], t));
  return (r << 16) | (g << 8) | bl;
}

export async function makeGame(init: GameInit): Promise<GameApi> {
  const { host, mode, keymap, oneButton, seed, reduced, onEvent } = init;
  let userOffsetMs = init.userOffsetMs;
  const budget = deviceBudget();

  const PIXI = (await import("pixi.js")) as typeof PixiNS;
  await import("pixi.js/unsafe-eval");
  const filters = (await import("pixi-filters")) as unknown as {
    AdvancedBloomFilter: new (opts: Record<string, unknown>) => PixiNS.Filter & { bloomScale: number; threshold: number };
  };

  const app = new PIXI.Application();
  await app.init({
    resizeTo: host,
    background: 0x0a0812,
    antialias: false,
    resolution: Math.min(window.devicePixelRatio || 1, budget.resolution),
    autoDensity: true,
    preference: "webgl",
  });
  host.appendChild(app.canvas);

  // ---- textures ----
  const noteTex = glowTexture(PIXI, 56, "255,255,255", 0.4);
  const lanternTex = glowTexture(PIXI, 160, "255,210,122", 0.26);
  const gloamTex = glowTexture(PIXI, 120, "127,168,216", 0.44);
  await PIXI.Assets.load("/art/arcade/gloam.webp").catch(() => {});
  const gloamPaintTex = PIXI.Texture.from("/art/arcade/gloam.webp");
  const ringTex = ringTexture(PIXI, 256, "255,255,255");
  const beamTex = glowTexture(PIXI, 64, "255,255,255", 0.2); // soft disc stretched into a lane column
  const sparkTex = glowTexture(PIXI, 24, "255,246,216", 0.5); // tiny ember drifting off a clean hit

  // ---- valley backdrop (dark base + lit overlays crossfaded by lightPower) ----
  const bgUrls = ["/art/senior/valley-1-dark.webp", "/art/senior/valley-1-lit.webp", "/art/senior/valley-3-lit.webp"];
  await PIXI.Assets.load(bgUrls).catch(() => {});
  const mkCover = (url: string) => {
    const s = PIXI.Sprite.from(url);
    s.anchor.set(0.5);
    return s;
  };
  const bgDark = mkCover(bgUrls[0]);
  const bgLit1 = mkCover(bgUrls[1]);
  const bgLit2 = mkCover(bgUrls[2]);
  bgLit1.alpha = 0;
  bgLit2.alpha = 0;

  // ---- containers (back→front) ----
  const world = new PIXI.Container();
  const bgLayer = new PIXI.Container();
  const shaftLayer = new PIXI.Container();
  const trailLayer = new PIXI.Container(); // additive ribbons behind falling notes
  const notesLayer = new PIXI.Container();
  const lightFx = new PIXI.Container();
  const gloamC = new PIXI.Container();
  trailLayer.blendMode = "add";
  bgLayer.addChild(bgDark, bgLit1, bgLit2);
  world.addChild(bgLayer, shaftLayer, trailLayer, notesLayer, lightFx, gloamC);
  app.stage.addChild(world);

  if (budget.bloom) {
    const f = new filters.AdvancedBloomFilter({ threshold: 0.25, bloomScale: 1.0, blur: 8, quality: budget.tier === "high" ? 5 : 4 });
    lightFx.filters = [f];
    (lightFx as PixiNS.Container & { bloomF?: typeof f }).bloomF = f;
  }

  // ---- Gloam ----
  const gloamGlow = new PIXI.Sprite(gloamTex);
  gloamGlow.anchor.set(0.5);
  gloamGlow.scale.set(0.95);
  const lantern = new PIXI.Sprite(lanternTex);
  lantern.anchor.set(0.5);
  // the painted Gloam carries the body + face; blink is a no-op now (it has its own eyes)
  const drawEyes = (open: number) => {
    void open;
  };
  const gPaint = new PIXI.Sprite(gloamPaintTex);
  gPaint.anchor.set(0.5, 0.58); // body centre near the seam, lantern up top
  gPaint.scale.set(78 / (gloamPaintTex.height || 609));
  gloamC.addChild(lantern, gloamGlow, gPaint);

  // ---- lane shafts + hit seam ----
  const shafts: PixiNS.Graphics[] = [0, 1, 2, 3].map(() => {
    const g = new PIXI.Graphics();
    shaftLayer.addChild(g);
    return g;
  });
  const seam = new PIXI.Graphics();
  shaftLayer.addChild(seam);

  // ---- layout (initial + on resize) ----
  let VW = app.screen.width;
  let VH = app.screen.height;
  let HIT_Y = 0;
  const SPAWN_Y = -50;
  const laneX = [0, 0, 0, 0];
  function layout() {
    VW = app.screen.width;
    VH = app.screen.height;
    HIT_Y = Math.round(VH * 0.8);
    for (let i = 0; i < 4; i++) laneX[i] = (i + 0.5) * (VW / 4);
    // valley cover-fit
    for (const s of [bgDark, bgLit1, bgLit2]) {
      if (!s.texture || s.texture.width < 2) continue;
      const sc = Math.max(VW / s.texture.width, VH / s.texture.height);
      s.scale.set(sc);
      s.position.set(VW / 2, VH / 2);
    }
    // gloam center-bottom at the seam
    gloamC.position.set(VW / 2, HIT_Y);
    lantern.scale.set(1);
  }
  layout();
  app.renderer.on("resize", layout);

  // ---- state ----
  const windows: Windows = windowsFor(mode);
  const song: Song = makeSong(mode);
  const chart = buildChart(song, mode, seed);
  const clock: Clock = makeClock(null as unknown as AudioContext); // ctx set on start
  let music: Music | null = null;
  let rtNotes: RtNote[] = [];
  let running = false;
  let paused = false;
  let finished = false;

  let combo = 0;
  let maxCombo = 0;
  let score = 0;
  let judgedCount = 0;
  let accWeight = 0; // sum of per-note weights
  let lightPower = 0;
  let lastSection: SectionName | "" = "";
  const bannerAt = new Set<number>();

  const flares: Flare[] = [];
  const beams: Beam[] = [];
  const sparks: Spark[] = [];
  // How many drifting sparks a clean hit may emit, scaled by the device budget (0 on reduced-motion / weak GPU).
  const SPARK_BUDGET = reduced ? 0 : Math.round(budget.particles * 6);
  // Per-lane brighten that flashes up on a hit and eases back down (draw-only; 0..1).
  const lanePulse = [0, 0, 0, 0];
  // Gloam's reaction energy: a clean hit nudges it up, it eases back; drives a satisfied squash/glow.
  let gloamJoy = 0;
  // A gentle, whole-screen "lift". `liftHold` is set by the section (held for the whole chorus); `liftBump` is a
  // transient swell on a milestone that fades over a few seconds; `lift` eases toward their sum. Never a flash.
  let liftHold = 0;
  let liftBump = 0;
  let lift = 0;

  const spritePool: PixiNS.Sprite[] = [];
  const acquire = (): PixiNS.Sprite => {
    const s = spritePool.pop() ?? new PIXI.Sprite(noteTex);
    s.anchor.set(0.5);
    s.alpha = 1;
    s.scale.set(0.5);
    s.visible = true;
    notesLayer.addChild(s);
    return s;
  };
  const release = (s: PixiNS.Sprite) => {
    s.visible = false;
    notesLayer.removeChild(s);
    if (spritePool.length < 48) spritePool.push(s);
  };

  // --- trail (ribbon) pool: a stretched additive glow that streams up behind each falling note ---
  const trailPool: PixiNS.Sprite[] = [];
  const acquireTrail = (): PixiNS.Sprite => {
    const s = trailPool.pop() ?? new PIXI.Sprite(noteTex);
    s.anchor.set(0.5, 1); // anchored at its bottom so it tapers upward from the note
    s.alpha = 0;
    s.visible = true;
    trailLayer.addChild(s);
    return s;
  };
  const releaseTrail = (s: PixiNS.Sprite) => {
    s.visible = false;
    trailLayer.removeChild(s);
    if (trailPool.length < 48) trailPool.push(s);
  };

  const tierFor = (c: number) => (c >= 40 ? 3 : c >= 20 ? 2 : c >= 8 ? 1 : 0);

  // ---- scheduler (backing layers only; the lead voice fires on hit/miss) ----
  let schedInt: ReturnType<typeof setInterval> | null = null;
  let schedEighth = 0; // index of the next 0.5-beat to schedule
  const beatToCtx = (beat: number) => clock.songStartCtxTime + beat * song.secPerBeat;

  function scheduleBackingAt(b: number) {
    if (!music) return;
    const bar = Math.floor(b / 4) + 1;
    const sec = sectionAtBar(bar);
    const beatInBar = ((b % 4) + 4) % 4;
    const tier = tierFor(combo);
    const isEighth = Math.abs(b % 1 - 0.5) < 1e-6;
    const swing = isEighth ? song.swing * song.secPerBeat : 0;
    const when = beatToCtx(b) + swing;
    if (when < music.ctx.currentTime) return;

    // hats from verse onward
    if (sec !== "intro") hat(music, when, !isEighth);
    // kick on 1 & 3 always
    if (!isEighth && (beatInBar === 0 || beatInBar === 2)) kick(music, when);
    // snare on 2 & 4 once grooving
    if (!isEighth && (beatInBar === 1 || beatInBar === 3) && sec !== "intro" && tier >= 1) snare(music, when);
    // bass per beat once grooving
    if (!isEighth && sec !== "intro" && tier >= 1) {
      const ch = chordAtBeat(b);
      bass(music, ch.rootHz, when, song.secPerBeat * 0.9);
    }
    // pad on each bar's downbeat
    if (!isEighth && beatInBar === 0) {
      const ch = chordAtBeat(b);
      pad(music, ch.tones, when, song.secPerBeat * 3.6);
    }
  }

  function schedulerTick() {
    if (!music || paused) return;
    const ahead = music.ctx.currentTime + SCHEDULE_AHEAD;
    while (schedEighth * 0.5 <= song.totalBeats && beatToCtx(schedEighth * 0.5) < ahead) {
      scheduleBackingAt(schedEighth * 0.5);
      schedEighth++;
    }
  }

  // ---- judging ----
  function emitCombo() {
    onEvent({ t: "combo", combo, tier: tierFor(combo) });
  }
  function emitScore() {
    const accuracy = judgedCount ? accWeight / judgedCount : 1;
    onEvent({ t: "score", score, accuracy });
  }

  function flare(x: number, color: string, big: boolean) {
    const s = new PIXI.Sprite(ringTex);
    s.anchor.set(0.5);
    s.position.set(x, HIT_Y);
    s.tint = color === "gold" ? 0xffd27a : 0x9fd8ff;
    lightFx.addChild(s);
    flares.push({ sprite: s, life: 0, max: 0.18, from: big ? 0.5 : 0.36, to: big ? 1.7 : 1.15 });
  }

  // A vertical column of light blooming up the struck lane — the "hit landed" lift. Gentle alpha, no flash.
  function beam(lane: number, gold: boolean) {
    if (reduced) return;
    const s = new PIXI.Sprite(beamTex);
    s.anchor.set(0.5, 1);
    s.position.set(laneX[lane], HIT_Y);
    s.tint = gold ? 0xffd9a0 : 0xb8e2ff;
    s.width = 110; // set before first draw so there's never a one-frame full-texture pop
    s.height = (HIT_Y - SPAWN_Y) * 0.5;
    s.alpha = 0;
    lightFx.addChild(s);
    beams.push({ sprite: s, life: 0, max: 0.34, peak: gold ? 0.5 : 0.34 });
  }

  // Embers drifting up off a clean hit. Count scaled by the device budget; nothing on reduced-motion.
  function emitSparks(lane: number, n: number) {
    if (SPARK_BUDGET <= 0) return;
    const count = Math.min(n, SPARK_BUDGET);
    for (let i = 0; i < count; i++) {
      const s = new PIXI.Sprite(sparkTex);
      s.anchor.set(0.5);
      const x = laneX[lane] + (Math.random() - 0.5) * 34;
      const y = HIT_Y + (Math.random() - 0.5) * 8;
      s.position.set(x, y);
      s.tint = 0xffe6a8;
      s.scale.set(0.9);
      s.alpha = 0.9;
      lightFx.addChild(s);
      sparks.push({
        sprite: s,
        life: 0,
        max: 0.45 + Math.random() * 0.35,
        vx: (Math.random() - 0.5) * 40,
        vy: -70 - Math.random() * 80,
        x,
        y,
      });
    }
  }

  // Visual-only reaction to a judged hit. Called from applyResult AFTER scoring; touches no timing/score state.
  function reactToHit(lane: number, judgment: Judgment) {
    if (judgment === "perfect") {
      lanePulse[lane] = 1;
      gloamJoy = Math.min(1.5, gloamJoy + 0.5);
      beam(lane, true);
      emitSparks(lane, 6);
    } else if (judgment === "good") {
      lanePulse[lane] = 0.7;
      gloamJoy = Math.min(1.5, gloamJoy + 0.3);
      beam(lane, false);
      emitSparks(lane, 3);
    } else if (judgment === "off") {
      lanePulse[lane] = 0.4;
      gloamJoy = Math.min(1.5, gloamJoy + 0.12);
    } else {
      // miss: a kind, quiet dim on the lane — no flash, no shake
      lanePulse[lane] = -0.5;
      gloamJoy = Math.max(-0.6, gloamJoy - 0.4);
    }
  }

  function applyResult(note: RtNote, judgment: Judgment) {
    note.judged = true;
    note.result = judgment;
    judgedCount++;
    const when = music ? music.ctx.currentTime : 0;
    const tier = tierFor(combo);
    if (music) leadNote(music, when, LANE_HZ[note.lane], note.beat, judgment, tier);

    if (judgment === "perfect") {
      score += 300;
      combo++;
      accWeight += 1;
      flare(laneX[note.lane], "gold", true);
      lantern.scale.set(1.18);
    } else if (judgment === "good") {
      score += 150;
      combo++;
      accWeight += 0.6;
      flare(laneX[note.lane], "blue", false);
      lantern.scale.set(1.1);
    } else if (judgment === "off") {
      score += 50;
      accWeight += 0.2;
      // no combo change, no penalty — it still played (muffled)
    } else {
      // miss: no score. Chill drops a tier; Normal/Night reset. Never fails.
      if (mode === "chill") combo = Math.max(0, tierThreshold(tierFor(combo) - 1));
      else combo = 0;
      drawEyes(0.3);
      blinkBack = 0.18;
    }
    maxCombo = Math.max(maxCombo, combo);

    // visual-only reaction (lane pulse, sparks, beam, Gloam joy/flinch) — never touches score/combo/timing
    reactToHit(note.lane, judgment);

    // milestone banners
    for (const m of [25, 50, 100]) {
      if (combo >= m && !bannerAt.has(m)) {
        bannerAt.add(m);
        onEvent({ t: "banner", text: m === 25 ? "the night is listening" : m === 50 ? "the valley sings" : "Nightsong" });
        // a gentle whole-screen lift at each milestone (eases in and settles; never a flash)
        if (!reduced) liftBump = Math.min(0.6, liftBump + 0.4);
      }
    }
    emitCombo();
    emitScore();
  }

  function tierThreshold(tier: number) {
    return tier >= 3 ? 40 : tier >= 2 ? 20 : tier >= 1 ? 8 : 0;
  }

  function strike(lane: number, eventMs: number) {
    if (!running || paused || finished || !music) return;
    const inputAudioMs = inputToAudioMs(clock, eventMs, userOffsetMs);
    const hit = nearestNote(rtNotes as JudgeNote[], lane, inputAudioMs, windows);
    if (!hit) return; // ghost: harmless, no score, no penalty
    applyResult(rtNotes[hit.index], classify(hit.delta, windows));
  }

  // ---- keyboard ----
  const lanes = keymap.lanes.map((k) => k.toLowerCase());
  const arrowMap: Record<string, number> = { arrowleft: 0, arrowdown: 1, arrowup: 2, arrowright: 3 };
  function onKey(e: KeyboardEvent) {
    if (e.repeat || !running || paused) return;
    const k = e.key.toLowerCase();
    let lane = -2;
    if (oneButton && (k === " " || k === "spacebar" || lanes.includes(k))) lane = -1;
    else {
      const li = lanes.indexOf(k);
      if (li >= 0) lane = li;
      else if (k in arrowMap) lane = arrowMap[k];
    }
    if (lane !== -2) {
      e.preventDefault();
      strike(lane, e.timeStamp);
    }
  }
  window.addEventListener("keydown", onKey);

  // ---- blink / idle ----
  let blinkTimer = 2;
  let blinkBack = 0;

  // ---- the frame (draw only; the clock is the source of truth) ----
  let countShown = 5;
  function frame(dt: number) {
    if (!running) return;
    if (paused) return;
    const now = nowAudioMs(clock);
    const nowSec = now / 1000;
    const beatsElapsed = (nowSec - clock.songStartCtxTime) / song.secPerBeat;

    // count-in (beats -4..-1 before the first note window); clear it once the song starts
    if (beatsElapsed < 0) {
      const n = Math.ceil(-beatsElapsed);
      if (n !== countShown && n <= 4) {
        countShown = n;
        onEvent({ t: "countin", n });
      }
    } else if (countShown !== 0) {
      countShown = 0;
      onEvent({ t: "countin", n: 0 });
    }

    // section change
    if (beatsElapsed >= 0) {
      const bar = Math.floor(beatsElapsed / 4) + 1;
      const sec = sectionAtBar(bar);
      if (sec !== lastSection) {
        lastSection = sec;
        onEvent({ t: "section", name: sec });
        // section drives the gentle "lift": the chorus is the big (but soft) lift of the song
        if (!reduced) {
          liftHold = sec === "chorus" ? 1 : sec === "build" ? 0.55 : sec === "outro" ? 0.3 : sec === "intro" ? 0 : 0.2;
        }
      }
    }

    // notes
    const comboHeat = clamp(combo / 40, 0, 1);
    const tint = mixRgb(LANE_COLOR_COOL, LANE_COLOR_WARM, comboHeat);
    for (const note of rtNotes) {
      const dtMs = note.audioMs - now;
      if (!note.judged) {
        if (dtMs <= song.approachMs && dtMs > -windows.good - 10) {
          if (!note.sprite) note.sprite = acquire();
          const y = HIT_Y - (dtMs / song.approachMs) * (HIT_Y - SPAWN_Y);
          note.sprite.position.set(laneX[note.lane], y);
          note.sprite.tint = tint;
          note.sprite.scale.set(note.chord ? 0.62 : 0.5);
          // ribbon trail streaming up behind the falling note (brighter as the night lights up)
          if (!reduced && budget.particles > 0) {
            if (!note.trail) note.trail = acquireTrail();
            const len = clamp((HIT_Y - y) * 0.9, 14, 150);
            note.trail.position.set(laneX[note.lane], y + 6);
            note.trail.width = (note.chord ? 22 : 17) * (0.7 + comboHeat * 0.5);
            note.trail.height = len;
            note.trail.tint = tint;
            note.trail.alpha = (0.12 + comboHeat * 0.22) * clamp(dtMs / song.approachMs + 0.2, 0, 1);
          }
        } else if (dtMs <= -windows.good) {
          applyResult(note, "miss");
        }
      }
      if (note.trail && (note.judged || !note.sprite)) {
        releaseTrail(note.trail);
        note.trail = null;
      }
      if (note.judged && note.sprite) {
        note.fade += dt;
        const f = note.fade;
        note.sprite.alpha = Math.max(0, 1 - f / 0.18);
        note.sprite.scale.set(0.5 + f * 1.2);
        if (f >= 0.18) {
          release(note.sprite);
          note.sprite = null;
        }
      }
    }

    // flares
    for (let i = flares.length - 1; i >= 0; i--) {
      const fl = flares[i];
      fl.life += dt;
      const t = clamp(fl.life / fl.max, 0, 1);
      fl.sprite.scale.set(lerp(fl.from, fl.to, t));
      fl.sprite.alpha = 1 - t;
      if (t >= 1) {
        lightFx.removeChild(fl.sprite);
        fl.sprite.destroy();
        flares.splice(i, 1);
      }
    }

    // lane beams (vertical light columns): rise fast, settle slow — a soft swell, never a flash
    for (let i = beams.length - 1; i >= 0; i--) {
      const bm = beams[i];
      bm.life += dt;
      const t = clamp(bm.life / bm.max, 0, 1);
      const env = t < 0.25 ? t / 0.25 : 1 - (t - 0.25) / 0.75; // quick rise, gentle fall
      bm.sprite.height = (HIT_Y - SPAWN_Y) * (0.5 + 0.5 * t);
      bm.sprite.width = 70 + 40 * (1 - t);
      bm.sprite.alpha = bm.peak * env;
      if (t >= 1) {
        lightFx.removeChild(bm.sprite);
        bm.sprite.destroy();
        beams.splice(i, 1);
      }
    }

    // sparks drifting up off clean hits
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.life += dt;
      const t = clamp(sp.life / sp.max, 0, 1);
      sp.vy += 60 * dt; // slight gravity pulls the arc back down
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.sprite.position.set(sp.x, sp.y);
      sp.sprite.alpha = (1 - t) * 0.9;
      sp.sprite.scale.set(0.9 - t * 0.4);
      if (t >= 1) {
        lightFx.removeChild(sp.sprite);
        sp.sprite.destroy();
        sparks.splice(i, 1);
      }
    }

    // ease the reaction state: pulses snap up then relax; joy and the whole-screen lift settle gently
    for (let i = 0; i < 4; i++) lanePulse[i] += (0 - lanePulse[i]) * (1 - Math.exp(-dt / 0.22));
    gloamJoy += (0 - gloamJoy) * (1 - Math.exp(-dt / 0.5));
    liftBump += (0 - liftBump) * (1 - Math.exp(-dt / 4)); // milestone swell fades over seconds
    lift += (clamp(liftHold + liftBump, 0, 1) - lift) * (1 - Math.exp(-dt / 0.6));

    // valley re-light + bloom. The whole-screen "lift" (chorus / milestones) adds a soft swell on top of combo.
    const target = comboHeat * 0.6 + (judgedCount ? accWeight / judgedCount : 0) * 0.4 + lift * 0.18;
    lightPower += (target - lightPower) * (1 - Math.exp(-dt / 0.4));
    bgLit1.alpha = clamp(lightPower * 1.4, 0, 0.9);
    bgLit2.alpha = clamp((lightPower - 0.5) * 2, 0, 1) * 0.6 + lift * 0.18;
    const bloomF = (lightFx as PixiNS.Container & { bloomF?: { bloomScale: number; threshold: number } }).bloomF;
    if (bloomF) {
      const bt = 1.0 + tierFor(combo) * 0.3 + lift * 0.35; // bloom steps up in the lift, eased (no pop)
      bloomF.bloomScale += (bt - bloomF.bloomScale) * (1 - Math.exp(-dt / 0.3));
    }

    // Gloam: beat-bob off the audio clock, lantern ease back, blink, plus a visual reaction to how it's going.
    const joyUp = Math.max(0, gloamJoy); // happy swell on clean hits / streaks
    const flinch = Math.max(0, -gloamJoy); // small kind recoil on a miss
    const bob = reduced ? 0 : Math.abs(Math.sin(Math.max(0, beatsElapsed) * Math.PI)) * (6 + joyUp * 4);
    gloamC.y = HIT_Y - bob + (reduced ? 0 : flinch * 4); // flinch dips it slightly, never a jolt
    // a satisfied squash-and-stretch on a clean hit, settling back to round
    if (!reduced) {
      gloamC.scale.set(1 + joyUp * 0.08 - flinch * 0.05, 1 + joyUp * 0.12 - flinch * 0.04);
    }
    gloamGlow.scale.set(lerp(gloamGlow.scale.x, 0.95 + joyUp * 0.3 + lightPower * 0.1, 0.15));
    lantern.scale.set(lerp(lantern.scale.x, 1 + lightPower * 0.15 + joyUp * 0.2, 0.1));
    lantern.alpha = 0.85 + (reduced ? 0 : Math.abs(Math.sin(Math.max(0, beatsElapsed) * Math.PI)) * 0.1 + joyUp * 0.1);
    if (blinkBack > 0) {
      blinkBack -= dt;
      if (blinkBack <= 0) drawEyes(1);
    } else {
      blinkTimer -= dt;
      if (blinkTimer <= 0) {
        drawEyes(0.1);
        blinkBack = 0.09;
        blinkTimer = 2.4 + Math.random() * 2;
      }
    }

    // lane shafts: a base glow that rises with combo + the whole-song lift, and a per-lane pulse on each hit.
    // A miss reads as a brief kind dim (negative pulse) — never a flash.
    for (let i = 0; i < 4; i++) {
      const g = shafts[i];
      g.clear();
      const w = VW / 4;
      const x = i * w;
      const pulse = lanePulse[i];
      const base = 0.05 + comboHeat * 0.05 + lift * 0.05;
      const alpha = clamp(base + Math.max(0, pulse) * 0.28 + Math.min(0, pulse) * 0.06, 0.015, 0.5);
      const col = pulse > 0.5 ? mixRgb([tint >> 16 & 255, tint >> 8 & 255, tint & 255], LANE_COLOR_WARM, Math.min(1, pulse)) : tint;
      // a hit widens its lane shaft briefly, so the struck column visibly "answers"
      const half = w * (0.44 + Math.max(0, pulse) * 0.12) * 0.5;
      g.rect(x + w / 2 - half, SPAWN_Y, half * 2, HIT_Y - SPAWN_Y).fill({ color: col, alpha });
    }
    seam.clear();
    const seamGlow = 0.5 + lightPower * 0.3 + lift * 0.15;
    const seamLift = Math.max(...lanePulse.map((p) => Math.max(0, p)));
    seam.rect(0, HIT_Y - 1.5 - seamLift * 1.5, VW, 3 + seamLift * 3).fill({ color: 0xffd27a, alpha: clamp(seamGlow, 0, 0.95) });

    // end of run
    if (beatsElapsed > song.totalBeats + 2 && !finished) {
      finished = true;
      running = false;
      const accuracy = judgedCount ? accWeight / judgedCount : 1;
      onEvent({ t: "finished", result: { score, maxCombo, accuracy, fullClear: true } });
    }
  }

  app.ticker.add((tk: PixiNS.Ticker) => frame(Math.min(0.05, tk.deltaMS / 1000)));
  app.ticker.stop(); // started in start()

  // ---- visibility safety ----
  function onVisibility() {
    if (document.hidden && running && !paused) api.pause(true);
  }
  document.addEventListener("visibilitychange", onVisibility);

  // ---- the API ----
  const api: GameApi = {
    async start() {
      if (running) return;
      const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      await ctx.resume();
      clock.ctx = ctx;
      music = makeMusic(ctx);
      setMuted(music, false);
      anchor(clock);
      // first note gets a full approach on screen AND the 4-beat count-in must fit before beat 0.
      const leadIn = Math.max(song.approachMs / 1000, 4 * song.secPerBeat) + 0.25;
      clock.songStartCtxTime = ctx.currentTime + leadIn;
      // precompute note times
      rtNotes = chart.map((c) => ({
        beat: c.beat,
        lane: c.lane,
        chord: !!c.chord,
        audioMs: (clock.songStartCtxTime + c.beat * song.secPerBeat) * 1000,
        judged: false,
        result: null,
        sprite: null,
        trail: null,
        fade: 0,
      }));
      // count-in clicks on beats -4..-1 (skip any that would land before "now")
      for (let b = -4; b < 0; b++) {
        const when = beatToCtx(b);
        if (when >= ctx.currentTime + 0.01) metroClick(music, when, b === -4);
      }
      schedEighth = 0;
      running = true;
      paused = false;
      finished = false;
      app.ticker.start();
      schedInt = setInterval(schedulerTick, LOOKAHEAD_TICK);
      onEvent({ t: "ready" });
    },
    strike(lane: number, eventMs: number) {
      strike(lane, eventMs);
    },
    setMuted(m: boolean) {
      if (music) setMuted(music, m);
    },
    setOffsetMs(ms: number) {
      userOffsetMs = ms;
    },
    pause(p: boolean) {
      if (!running || p === paused) return;
      paused = p;
      if (p) {
        app.ticker.stop();
        if (schedInt) clearInterval(schedInt);
        schedInt = null;
        if (music) music.ctx.suspend();
      } else {
        if (music) music.ctx.resume();
        anchor(clock); // performance.now() advanced while suspended; re-anchor the input map
        app.ticker.start();
        schedInt = setInterval(schedulerTick, LOOKAHEAD_TICK);
      }
    },
    destroy() {
      running = false;
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVisibility);
      if (schedInt) clearInterval(schedInt);
      app.renderer.off("resize", layout);
      try {
        if (music) music.ctx.close();
      } catch {
        /* already closed */
      }
      app.destroy(true, { children: true });
    },
  };
  return api;
}
