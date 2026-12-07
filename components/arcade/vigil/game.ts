// Vigil engine: a bullet-hell dodge-survival. You are a tiny light; the dark hurls escalating storms of
// shadow-fire. Weave through them. Skim a bolt without touching it (a GRAZE) for score and to charge your
// FLARE — a screen-clearing burst of light. Hold focus to move slow and precise (and see your true hitbox).
// Three lives, then the dark wins. Survive as long as you can. GPU via Pixi + bloom, pooled bolts, scaled by
// deviceBudget. The hitbox is tiny and the sprite is big — that gap is the whole art of dodging.

import type * as PixiNS from "pixi.js";
import { deviceBudget } from "@/lib/perf/device";
import { glowTexture, ringTexture } from "../engine/textures";
import { hasCharm } from "@/lib/arcade/charms-client";
import * as sfx from "@/components/codex/sound";

export type HudEvent =
  | { t: "hud"; time: number; score: number; lives: number; focus: number; phase: number }
  | { t: "graze"; combo: number }
  | { t: "hit"; lives: number }
  | { t: "flare" }
  | { t: "over"; time: number; score: number };

export interface GameInit {
  host: HTMLElement;
  reduced: boolean;
  onEvent: (e: HudEvent) => void;
}
export interface GameApi {
  start(): Promise<void>;
  setFocus(on: boolean): void;
  flare(): void;
  destroy(): void;
}

const CORE_R = 5;
const GRAZE_R = 26;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

// bolt "kinds" carry a tint so each pattern reads as its own weather, not one purple soup.
const KIND = {
  radial: "198,96,255", // violet — the big "breathe out" rings
  aimed: "255,120,150", // rose — the sharp shots that hunt you
  wall: "120,180,255", // cold blue — the slow walls with a gap to find
  spiral: "190,150,255", // soft lilac — the lacework drizzle
} as const;
type KindName = keyof typeof KIND;

interface Bolt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  grazed: boolean;
  active: boolean;
  born: number; // elapsed time it spawned, for a short fade-in telegraph
  s: PixiNS.Sprite;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  s: PixiNS.Sprite;
}

interface Ring {
  life: number;
  max: number;
  from: number;
  to: number;
  s: PixiNS.Sprite;
}

export async function makeGame(init: GameInit): Promise<GameApi> {
  const { host, reduced, onEvent } = init;
  const budget = deviceBudget();

  const PIXI = (await import("pixi.js")) as typeof PixiNS;
  await import("pixi.js/unsafe-eval");
  const filters = (await import("pixi-filters")) as unknown as { AdvancedBloomFilter: new (o: Record<string, unknown>) => PixiNS.Filter };

  const app = new PIXI.Application();
  await app.init({
    resizeTo: host,
    background: 0x070611,
    antialias: false,
    resolution: Math.min(window.devicePixelRatio || 1, budget.resolution),
    autoDensity: true,
    preference: "webgl",
  });
  host.appendChild(app.canvas);

  // one soft disc, tinted per bolt kind at spawn (cheaper than many textures)
  const boltTex = glowTexture(PIXI, 40, "255,255,255", 0.4);
  const gloamTex = glowTexture(PIXI, 90, "127,200,255", 0.44);
  const lanternTex = glowTexture(PIXI, 96, "255,210,122", 0.3);
  await PIXI.Assets.load("/art/arcade/shadow-maw.webp").catch(() => {});
  const bossPaintTex = PIXI.Texture.from("/art/arcade/shadow-maw.webp");
  const flareTex = ringTexture(PIXI, 320, "190,230,255");
  const sparkTex = glowTexture(PIXI, 24, "255,255,255", 0.5);

  const back = new PIXI.Graphics();
  const vignette = new PIXI.Graphics(); // damage flash + edge graze glow, screen-wide but never a strobe
  const bossC = new PIXI.Container();
  const boltLayer = new PIXI.Container();
  const sparkLayer = new PIXI.Container();
  const lightFx = new PIXI.Container();
  app.stage.addChild(back, vignette, bossC, boltLayer, sparkLayer, lightFx);
  if (budget.bloom) {
    boltLayer.filters = [new filters.AdvancedBloomFilter({ threshold: 0.2, bloomScale: 1.15, blur: 7, quality: budget.tier === "high" ? 5 : 4 })];
    lightFx.filters = [new filters.AdvancedBloomFilter({ threshold: 0.2, bloomScale: 1.2, blur: 8, quality: budget.tier === "high" ? 5 : 4 })];
    sparkLayer.filters = [new filters.AdvancedBloomFilter({ threshold: 0.15, bloomScale: 1.3, blur: 6, quality: budget.tier === "high" ? 4 : 3 })];
  }
  // the lightFx bloom scale gets bumped briefly on a flare, then eased back — a "bloom pop".
  let bloomPop = 0;

  // the dark presence at the top
  const boss = new PIXI.Sprite(bossPaintTex);
  boss.anchor.set(0.5, 0); // top-anchored: the maw looms down from the top of the screen
  const bossEyes = new PIXI.Graphics();
  bossC.addChild(boss, bossEyes);
  let bossFire = 0; // 0..1 pulse that spikes when the boss fires, then decays — drives its eyes/scale "tell"

  // Gloam
  const gloamC = new PIXI.Container();
  const gGlow = new PIXI.Sprite(gloamTex);
  gGlow.anchor.set(0.5);
  const gLant = new PIXI.Sprite(lanternTex);
  gLant.anchor.set(0.5);
  gLant.position.set(0, -5);
  const gBody = new PIXI.Graphics();
  gBody.circle(0, 0, 14).fill({ color: 0x1b1630 }).circle(0, 0, 14).stroke({ color: 0x79b8ff, width: 1.7, alpha: 0.75 });
  const gEyes = new PIXI.Graphics();
  gEyes.ellipse(-5, -1.5, 1.9, 2.3).fill({ color: 0xeaf2ff }).ellipse(5, -1.5, 1.9, 2.3).fill({ color: 0xeaf2ff });
  // the true hitbox — a tiny brilliant core. Faintly visible always, bright in focus, so the art of dodging is legible.
  const hitDot = new PIXI.Graphics();
  hitDot.circle(0, 0, CORE_R).fill({ color: 0xffffff }).circle(0, 0, CORE_R + 2).stroke({ color: 0xbfe6ff, width: 1, alpha: 0.9 });
  hitDot.alpha = 0;
  const grazeRing = new PIXI.Graphics();
  grazeRing.circle(0, 0, GRAZE_R).stroke({ color: 0x9fd8ff, width: 1.5, alpha: 0.5 });
  grazeRing.alpha = 0;
  gloamC.addChild(gGlow, gLant, gBody, gEyes, grazeRing, hitDot);
  lightFx.addChild(gloamC);
  let grazeFlash = 0; // brief grazeRing brightening, decays — makes each skim pop

  // flare shockwave rings (pooled-ish, usually just a couple alive)
  const rings: Ring[] = [];
  function spawnRing(from: number, to: number, life: number) {
    const s = new PIXI.Sprite(flareTex);
    s.anchor.set(0.5);
    s.position.set(gx, gy);
    lightFx.addChild(s);
    rings.push({ life, max: life, from, to, s });
  }

  // sparks — graze flecks and the clearing burst
  const sparks: Spark[] = [];
  const sparkPool: Spark[] = [];
  const SPARK_CAP = Math.round(90 * Math.max(0.4, budget.particles));
  function spawnSpark(x: number, y: number, ang: number, speed: number, life: number, scale: number) {
    if (sparks.length >= SPARK_CAP) return;
    let sp = sparkPool.pop();
    if (!sp) {
      const s = new PIXI.Sprite(sparkTex);
      s.anchor.set(0.5);
      sparkLayer.addChild(s);
      sp = { x, y, vx: 0, vy: 0, life, max: life, s };
    } else {
      sp.s.visible = true;
    }
    sp.x = x;
    sp.y = y;
    sp.vx = Math.cos(ang) * speed;
    sp.vy = Math.sin(ang) * speed;
    sp.life = life;
    sp.max = life;
    sp.s.scale.set(scale);
    sparks.push(sp);
  }

  const flareRing = new PIXI.Sprite(flareTex);
  flareRing.anchor.set(0.5);
  flareRing.visible = false;
  lightFx.addChild(flareRing);

  let VW = app.screen.width;
  let VH = app.screen.height;
  let MARGIN = 0;
  let bx = 0, by = 0;
  function layout() {
    VW = app.screen.width;
    VH = app.screen.height;
    MARGIN = Math.max(20, VW * 0.03);
    bx = VW / 2;
    by = VH * 0.13;
    boss.position.set(bx, -VH * 0.03);
    boss.scale.set((VH * 0.62) / (bossPaintTex.height || 1020));
  }
  layout();
  app.renderer.on("resize", layout);

  // ---- state ----
  const bolts: Bolt[] = [];
  const pool: Bolt[] = [];
  let gx = 0, gy = 0;
  let pointerActive = false, ptx = 0, pty = 0;
  const keys = { l: false, r: false, u: false, d: false };
  let focus = false;
  let focusMeter = 0;
  let lives = 3;
  let invuln = 0;
  let shake = 0;
  let elapsed = 0;
  let grazeCombo = 0;
  let grazeCd = 0;
  let score = 0;
  let running = false;
  let over = false;
  let patternTimer = 1.4; // longer first beat so the opening reads as "here it comes", not an instant wall
  let spiralAngle = 0;
  let spiralTick = 0;
  let slowmo = 1; // 1 = normal; dips toward ~0.35 on a flare, eases back (skipped when reduced)
  let damageFlash = 0; // red vignette on hit, decays fast (never a repeating strobe)
  // the CLUTCH: thread a bolt within a hair of the core and time hitches for a breath — the "I-can't-believe-
  // I-made-that" beat that makes dodging addictive. Rate-limited so it stays a thrill, never a stutter.
  let clutchCd = 0;
  let clutchFlash = 0;
  // the LAST STAND: on your final life the valley cools and a slow red heartbeat breathes at the edges and the
  // maw leans in. A held breath, not a jump-scare. Eases in/out; stilled under reduced motion.
  let lastStand = 0;
  let hudAcc = 0;
  const flares: { life: number }[] = [];
  const BOLT_CAP = Math.round(240 * Math.max(0.4, budget.particles));
  const rng = (() => {
    let a = 0x51ed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();

  // A phase every 14s (was 16): slightly quicker ramp so the escalation keeps arriving, but the first two
  // phases (0–28s) are the "learn the language" stretch — gentle counts, readable gaps.
  const phase = () => Math.floor(elapsed / 14);
  const tint = (rgb: string) => {
    const [r, g, b] = rgb.split(",").map(Number);
    return (r << 16) | (g << 8) | b;
  };

  function emit(x: number, y: number, ang: number, speed: number, r = 7, kind: KindName = "radial") {
    if (bolts.length >= BOLT_CAP) return;
    let b = pool.pop();
    if (!b) {
      const s = new PIXI.Sprite(boltTex);
      s.anchor.set(0.5);
      boltLayer.addChild(s);
      b = { x, y, vx: 0, vy: 0, r, grazed: false, active: true, born: elapsed, s };
    } else {
      b.s.visible = true;
    }
    b.x = x;
    b.y = y;
    b.vx = Math.cos(ang) * speed;
    b.vy = Math.sin(ang) * speed;
    b.r = r;
    b.grazed = false;
    b.active = true;
    b.born = elapsed;
    b.s.tint = tint(KIND[kind]);
    b.s.scale.set((r * 2) / 40 * 1.3);
    bolts.push(b);
  }

  // the boss "winds up" before a pattern, so the eyes flash tell what's coming — and firing feels authored.
  function tellFire(intensity: number) {
    bossFire = Math.max(bossFire, intensity);
  }

  function firePattern() {
    const ph = phase();
    // speed ramp, gentler early then steeper: base 140 (was 150), +12/phase (was +16), capped so a Chromebook
    // and a human can both still read a bolt. Walls stay slow so there's always a solve-able screen.
    const sp = Math.min(140 + ph * 12, 320);
    const pick = rng();
    if (pick < 0.4) {
      // radial burst — the boss breathes out a full ring. Count grows but is capped; an odd ring always has gaps.
      const n = Math.min(9 + ph * 2, 26); // was 10 + ph*3 (ran away fast); now gentler + capped
      const off = rng() * Math.PI * 2;
      for (let i = 0; i < n; i++) emit(bx, by, off + (i / n) * Math.PI * 2, sp, 7, "radial");
      tellFire(1);
      sfx.flare();
    } else if (pick < 0.72) {
      // aimed spread at Gloam — the hunting shots. Narrower, fewer early; the spread is readable, not a cone of death.
      const base = Math.atan2(gy - by, gx - bx);
      const n = Math.min(3 + Math.floor(ph / 2), 7); // capped (was unbounded)
      const spread = 0.14;
      for (let i = 0; i < n; i++) emit(bx, by, base + (i - (n - 1) / 2) * spread, sp + 45, 7, "aimed");
      tellFire(0.85);
      sfx.strike();
    } else {
      // a wall from a random edge with a gap you must find. Gap widened (was 70) so there's a real door; wall is slow.
      const fromTop = rng() < 0.5;
      const gapHalf = Math.max(78, 95 - ph * 3); // door starts generous, tightens with phases but never slams shut
      const gap = MARGIN + gapHalf + rng() * (VW - 2 * MARGIN - 2 * gapHalf);
      const count = Math.min(13 + ph * 2, 30);
      for (let i = 0; i < count; i++) {
        const x = MARGIN + (i / count) * (VW - 2 * MARGIN);
        if (Math.abs(x - gap) < gapHalf) continue;
        emit(x, fromTop ? -10 : VH + 10, fromTop ? Math.PI / 2 : -Math.PI / 2, sp * 0.78, 7, "wall");
      }
      tellFire(0.7);
      sfx.strike();
    }
  }

  function clearBolts(cx: number, cy: number, radius: number, burst: boolean) {
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      if (Math.hypot(b.x - cx, b.y - cy) < radius) {
        if (burst) spawnSpark(b.x, b.y, rng() * Math.PI * 2, 60 + rng() * 140, 0.3 + rng() * 0.25, 0.4 + rng() * 0.5);
        b.active = false;
        b.s.visible = false;
        bolts.splice(i, 1);
        pool.push(b);
      }
    }
  }

  function doFlare() {
    if (!running || over || focusMeter < 1) return;
    focusMeter = 0;
    clearBolts(gx, gy, Math.hypot(VW, VH), true);
    invuln = Math.max(invuln, 1.0);
    // the spectacle: a core burst ring, a wide shockwave, a sweep of sparks, a bloom pop, and a beat of slow-mo
    flareRing.visible = true;
    flareRing.position.set(gx, gy);
    flares.push({ life: 0.5 });
    spawnRing(0.1, 2.6, 0.55);
    spawnRing(0.1, 4.2, 0.8);
    const sweepN = Math.round(26 * Math.max(0.4, budget.particles));
    for (let i = 0; i < sweepN; i++) spawnSpark(gx, gy, (i / sweepN) * Math.PI * 2, 220 + rng() * 180, 0.4 + rng() * 0.3, 0.6 + rng() * 0.7);
    if (!reduced) {
      bloomPop = 1;
      slowmo = 0.35; // dramatic hitch; eases back to 1 over ~0.4s
      shake = Math.max(shake, 7);
    }
    sfx.resolve();
    onEvent({ t: "flare" });
  }

  function hit() {
    if (invuln > 0) return;
    lives--;
    invuln = 1.6; // a touch more mercy after a hit (was 1.5) so you can reset, not instantly die again
    grazeCombo = 0;
    clearBolts(gx, gy, 190, true); // slightly bigger breathing room + a clearing burst so the loss reads
    if (!reduced) {
      shake = 22; // harder than before (was 18) — getting hit must land
      damageFlash = 1;
    }
    sfx.strike();
    sfx.miss();
    if (lives <= 0) {
      over = true;
      running = false;
      onEvent({ t: "over", time: Math.round(elapsed * 10) / 10, score: Math.round(score) });
    } else {
      onEvent({ t: "hit", lives });
    }
  }

  function step(dtRaw: number) {
    if (!running || over) return;
    // slow-mo scales the SIM, not the real clock. Survival time + score still count real seconds, so a flare
    // hitch doesn't pad the score. Ease slowmo back toward 1.
    if (!reduced && slowmo < 1) slowmo = Math.min(1, slowmo + dtRaw / 0.4);
    const dt = dtRaw * (reduced ? 1 : slowmo);
    elapsed += dtRaw;
    if (invuln > 0) invuln -= dtRaw;
    if (grazeCd > 0) grazeCd -= dtRaw;
    if (clutchCd > 0) clutchCd -= dtRaw;
    score += dtRaw * 100;

    // movement — focus is slow + precise. Focus speed nudged up (170→195) so focusing isn't a trap that
    // strands you in a wall; free speed unchanged at 440 (feels right for weaving).
    const speed = focus ? 195 : 440;
    if (pointerActive) {
      const dx = ptx - gx, dy = pty - gy;
      const d = Math.hypot(dx, dy) || 1;
      const mv = Math.min(d, speed * dt);
      gx += (dx / d) * mv;
      gy += (dy / d) * mv;
    } else {
      let mx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
      let my = (keys.d ? 1 : 0) - (keys.u ? 1 : 0);
      const ml = Math.hypot(mx, my) || 1;
      mx /= ml;
      my /= ml;
      gx += mx * speed * dt;
      gy += my * speed * dt;
    }
    gx = clamp(gx, MARGIN, VW - MARGIN);
    gy = clamp(gy, MARGIN, VH - MARGIN);

    // director
    patternTimer -= dt;
    if (patternTimer <= 0) {
      firePattern();
      // interval: starts at 1.6s (was 1.5) and floors at 0.6 (was 0.55) — a touch more air between volleys so
      // the screen clears and the next pattern is readable; still tightens with phase.
      patternTimer = clamp(1.6 - phase() * 0.1, 0.6, 1.6);
    }
    // the spiral drizzle only starts at phase 3 (~42s, was phase 2 / 32s) — the lacework is a late-game thrill,
    // not something that buries a beginner. Fewer arms, a touch slower.
    if (phase() >= 3) {
      spiralTick -= dt;
      if (spiralTick <= 0) {
        spiralTick = 0.08; // was 0.07
        spiralAngle += 0.4;
        const arms = 2 + Math.min(3, Math.floor((phase() - 3) / 3));
        for (let a = 0; a < arms; a++) emit(bx, by, spiralAngle + (a / arms) * Math.PI * 2, 145 + phase() * 9, 6, "spiral");
      }
    }

    // bolts
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      // a hit() mid-loop calls clearBolts(), which splices this very array — so a stale index can land past the
      // new end. Skip the hole rather than read .x off undefined. (The bolts near Gloam were just cleared anyway.)
      if (!b) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.s.position.set(b.x, b.y);
      // a quick fade-in so a just-spawned bolt doesn't appear mid-screen hard — a tiny fairness telegraph
      const age = elapsed - b.born;
      b.s.alpha = age < 0.12 ? age / 0.12 : 1;
      const d = Math.hypot(b.x - gx, b.y - gy);
      if (d < CORE_R + b.r) {
        hit();
        if (over) return;
      } else if (!b.grazed && d < (focus ? GRAZE_R + 8 : GRAZE_R) + b.r) {
        b.grazed = true;
        grazeFlash = 1;
        // a couple of flecks fly off toward Gloam — the skim feels physical
        if (!reduced) {
          const ga = Math.atan2(gy - b.y, gx - b.x);
          spawnSpark(b.x, b.y, ga + (rng() - 0.5) * 0.8, 90 + rng() * 80, 0.22 + rng() * 0.15, 0.3 + rng() * 0.35);
        }
        if (grazeCd <= 0) {
          grazeCombo++;
          grazeCd = 0.04;
          sfx.ding(grazeCombo); // the chain climbs a semitone per graze — a streak sounds like it's building
        }
        // longer chains charge the flare faster — rewards living dangerously (0.045 base, +up to 0.03)
        focusMeter = clamp(focusMeter + 0.045 + Math.min(0.03, grazeCombo * 0.004), 0, 1);
        if (focusMeter >= 1 && focusMeter - 0.05 < 1) sfx.lock(); // the "flare ready" gold tick, once at full
        score += 20 + grazeCombo * 2;
        onEvent({ t: "graze", combo: grazeCombo });
      }
      // a CLUTCH: a bolt threaded within a hair of the core — closer than a graze, and only when truly in
      // danger (not mid-invuln). Time hitches for a breath so the save feels earned. Rate-limited to stay special.
      if (clutchCd <= 0 && !reduced && invuln <= 0 && d >= CORE_R + b.r && d < CORE_R + b.r + 11) {
        clutchCd = 1.15;
        clutchFlash = 1;
        slowmo = Math.min(slowmo, 0.55);
        shake = Math.max(shake, 3);
      }
      if (b.x < -40 || b.x > VW + 40 || b.y < -40 || b.y > VH + 40) {
        b.active = false;
        b.s.visible = false;
        bolts.splice(i, 1);
        pool.push(b);
      }
    }

    // sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.life -= dtRaw; // sparks live on the real clock (look right even during slow-mo decay)
      sp.x += sp.vx * dtRaw;
      sp.y += sp.vy * dtRaw;
      sp.vx *= 0.92;
      sp.vy *= 0.92;
      sp.s.position.set(sp.x, sp.y);
      sp.s.alpha = clamp(sp.life / sp.max, 0, 1);
      if (sp.life <= 0) {
        sp.s.visible = false;
        sparks.splice(i, 1);
        sparkPool.push(sp);
      }
    }

    // ---- draw ----
    back.clear();
    const dang = clamp(elapsed / 120, 0, 1);
    back.rect(0, 0, VW, VH).fill({ color: 0x070611 });
    back.rect(0, 0, VW, VH * 0.3).fill({ color: (Math.round(30 + dang * 40) << 16) | (10 << 8) | 40, alpha: 0.4 });

    // the last stand eases in on your final life (and back out if a flare/charm buys a life back)
    const wantLast = lives === 1 && !over ? 1 : 0;
    lastStand += (wantLast - lastStand) * Math.min(1, dtRaw * 3);

    // boss: a breathing dark presence whose eyes flare and whose body swells when it fires — you can read a volley coming
    bossFire = Math.max(0, bossFire - dtRaw * 2.2);
    bossEyes.clear();
    const bp = 1 + Math.sin(elapsed * 2) * 0.03 + bossFire * 0.08 + lastStand * 0.06; // leans in on your last life
    boss.scale.set(((VH * 0.62) / (bossPaintTex.height || 1020)) * bp);
    boss.alpha = 0.9 + Math.sin(elapsed * 2) * 0.06 + lastStand * 0.05;
    boss.tint = bossFire > 0.4 ? 0xffb0c0 : lastStand > 0.3 ? 0xffccc6 : 0xffffff; // flushes to fire; cools red on the last stand

    // vignette: damage red + a faint graze-chain warm edge glow. Both ease down; neither flickers.
    damageFlash = Math.max(0, damageFlash - dtRaw * 3);
    const chainGlow = grazeCombo >= 3 ? Math.min(0.14, 0.03 + grazeCombo * 0.008) : 0;
    vignette.clear();
    if (damageFlash > 0.01) {
      vignette.rect(0, 0, VW, VH).fill({ color: 0xff2a3a, alpha: damageFlash * 0.22 });
    } else if (chainGlow > 0.01 && !reduced) {
      vignette.rect(0, 0, VW, VH).fill({ color: 0xc6a0ff, alpha: chainGlow });
    }
    // the last stand: a slow red heartbeat breathing at the edges only, so the middle stays clear to dodge in
    if (lastStand > 0.02 && !reduced) {
      const beat = 0.5 + 0.5 * Math.sin(elapsed * 5.2);
      const a = lastStand * (0.12 + beat * 0.18);
      const t = Math.max(24, VW * 0.06);
      vignette.rect(0, 0, VW, t).fill({ color: 0xff2a3a, alpha: a });
      vignette.rect(0, VH - t, VW, t).fill({ color: 0xff2a3a, alpha: a });
      vignette.rect(0, 0, t, VH).fill({ color: 0xff2a3a, alpha: a });
      vignette.rect(VW - t, 0, t, VH).fill({ color: 0xff2a3a, alpha: a });
    }

    gloamC.position.set(gx, gy);
    gloamC.alpha = invuln > 0 ? 0.45 + Math.sin(invuln * 42) * 0.35 : 1;
    gGlow.scale.set(1 + Math.sin(elapsed * 3) * 0.04); // gentle idle breathing of the big soft glow
    gLant.scale.set(1 + focusMeter * 0.35);
    gLant.alpha = 0.8 + focusMeter * 0.2 + (focusMeter >= 1 ? Math.sin(elapsed * 6) * 0.08 : 0); // pulses when flare-ready
    clutchFlash = Math.max(0, clutchFlash - dtRaw * 3.2);
    hitDot.alpha = Math.min(1, (focus ? 0.95 : 0.3) + clutchFlash); // flares bright for a beat on a clutch
    hitDot.scale.set(1 + clutchFlash * 0.9);
    grazeFlash = Math.max(0, grazeFlash - dtRaw * 4);
    grazeRing.alpha = (focus ? 0.5 : 0) + grazeFlash * 0.6 + clutchFlash * 0.55;
    grazeRing.scale.set(1 + grazeFlash * 0.25 + clutchFlash * 0.5);

    // flare core burst
    for (let i = flares.length - 1; i >= 0; i--) {
      const f = flares[i];
      f.life -= dtRaw;
      const t = 1 - f.life / 0.5;
      flareRing.scale.set(0.2 + t * 2.2);
      flareRing.alpha = 1 - t;
      if (f.life <= 0) {
        flareRing.visible = false;
        flares.splice(i, 1);
      }
    }
    // flare shockwave rings
    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i];
      rg.life -= dtRaw;
      const t = 1 - clamp(rg.life / rg.max, 0, 1);
      rg.s.scale.set(rg.from + (rg.to - rg.from) * t);
      rg.s.alpha = (1 - t) * 0.9;
      if (rg.life <= 0) {
        rg.s.destroy();
        rings.splice(i, 1);
      }
    }

    // bloom pop: briefly swell the light-layer bloom after a flare, then ease back
    if (budget.bloom && bloomPop > 0.001) {
      bloomPop = Math.max(0, bloomPop - dtRaw * 1.6);
      const f = lightFx.filters as PixiNS.Filter[] | undefined;
      const bf = f?.[0] as unknown as { bloomScale?: number } | undefined;
      if (bf) bf.bloomScale = 1.2 + bloomPop * 1.1;
    }

    if (shake > 0.1 && !reduced) {
      shake *= Math.exp(-dtRaw / 0.12);
      app.stage.position.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    } else if (!reduced) {
      app.stage.position.set(0, 0);
    }

    hudAcc += dtRaw;
    if (hudAcc >= 0.08) {
      hudAcc = 0;
      onEvent({ t: "hud", time: Math.round(elapsed * 10) / 10, score: Math.round(score), lives, focus: focusMeter, phase: phase() });
    }
  }

  app.ticker.add((tk: PixiNS.Ticker) => step(Math.min(0.04, tk.deltaMS / 1000)));
  app.ticker.stop();

  // ---- input ----
  function kd(e: KeyboardEvent) {
    const k = e.key.toLowerCase();
    if (k === "a" || k === "arrowleft") keys.l = true;
    else if (k === "d" || k === "arrowright") keys.r = true;
    else if (k === "w" || k === "arrowup") keys.u = true;
    else if (k === "s" || k === "arrowdown") keys.d = true;
    else if (k === "shift") focus = true;
    else if (k === " ") {
      doFlare();
      e.preventDefault();
      return;
    } else return;
    pointerActive = false;
    e.preventDefault();
  }
  function ku(e: KeyboardEvent) {
    const k = e.key.toLowerCase();
    if (k === "a" || k === "arrowleft") keys.l = false;
    else if (k === "d" || k === "arrowright") keys.r = false;
    else if (k === "w" || k === "arrowup") keys.u = false;
    else if (k === "s" || k === "arrowdown") keys.d = false;
    else if (k === "shift") focus = false;
  }
  function pm(e: PointerEvent) {
    const rect = app.canvas.getBoundingClientRect();
    ptx = e.clientX - rect.left;
    pty = e.clientY - rect.top;
    pointerActive = true;
  }
  function pdown(e: PointerEvent) {
    pm(e);
  }
  window.addEventListener("keydown", kd);
  window.addEventListener("keyup", ku);
  app.canvas.addEventListener("pointermove", pm);
  app.canvas.addEventListener("pointerdown", pdown);

  function resetSparksAndRings() {
    for (const sp of sparks) {
      sp.s.visible = false;
      sparkPool.push(sp);
    }
    sparks.length = 0;
    for (const rg of rings) rg.s.destroy();
    rings.length = 0;
    flares.length = 0;
    flareRing.visible = false;
  }

  const api: GameApi = {
    async start() {
      if (running) return;
      over = false;
      for (const b of bolts) {
        b.s.visible = false;
        pool.push(b);
      }
      bolts.length = 0;
      resetSparksAndRings();
      gx = VW / 2;
      gy = VH * 0.72;
      focus = false;
      focusMeter = 0;
      lives = hasCharm("steady-flame") ? 4 : 3; // the Steady flame charm (bought with teaching-light) grants one extra life
      invuln = 1.2; // a slightly longer grace to settle in at the start
      elapsed = 0;
      score = 0;
      grazeCombo = 0;
      grazeCd = 0;
      patternTimer = 1.4;
      spiralAngle = 0;
      spiralTick = 0;
      slowmo = 1;
      bloomPop = 0;
      bossFire = 0;
      damageFlash = 0;
      grazeFlash = 0;
      clutchCd = 0;
      clutchFlash = 0;
      lastStand = 0;
      shake = 0;
      pointerActive = false;
      running = true;
      app.ticker.start();
    },
    setFocus(on: boolean) {
      focus = on;
    },
    flare() {
      doFlare();
    },
    destroy() {
      running = false;
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      app.canvas.removeEventListener("pointermove", pm);
      app.canvas.removeEventListener("pointerdown", pdown);
      app.renderer.off("resize", layout);
      app.destroy(true, { children: true });
    },
  };
  return api;
}
