// Glidepath engine: a flow racer. Gloam glides down the night valley leaving a ribbon of light; the world
// rushes toward it and you steer left/right to weave the shadows. Skimming a shadow (a near-miss) feeds your
// FLOW — speed, brightness and score all climb — so the reward is nerve, not caution. Hitting one costs light;
// run out of light and the run ends. GPU via Pixi + bloom, scaled by deviceBudget. Driven imperatively; React
// only hears throttled HUD events, same pattern as the other arcade games.

import type * as PixiNS from "pixi.js";
import { deviceBudget } from "@/lib/perf/device";
import { glowTexture } from "../engine/textures";
import * as sfx from "@/components/codex/sound";

export type HudEvent =
  | { t: "hud"; distance: number; glow: number; flow: number; score: number; speed: number }
  | { t: "nearmiss"; combo: number }
  | { t: "over"; distance: number; score: number };

export interface GameInit {
  host: HTMLElement;
  reduced: boolean;
  onEvent: (e: HudEvent) => void;
}

export interface GameApi {
  start(): Promise<void>;
  setSteer(dir: number): void; // -1 left, 0 none, 1 right (from touch); keyboard is handled internally
  setMuted(m: boolean): void;
  destroy(): void;
}

const PPM = 42; // pixels per "metre" for the distance readout
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

interface Obstacle {
  x: number;
  y: number;
  r: number;
  passed: boolean; // already credited a near-miss / pass
  s: PixiNS.Sprite;
  rim: PixiNS.Sprite;
}
interface Mote {
  x: number;
  y: number;
  taken: boolean;
  s: PixiNS.Sprite;
}
interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  life0: number;
  s: PixiNS.Sprite;
}
// A speed-line streak: a short bright dash that rushes down past Gloam, more of them the faster the flow.
interface Streak {
  x: number;
  y: number;
  len: number;
  life: number;
  life0: number;
  s: PixiNS.Sprite;
}

export async function makeGame(init: GameInit): Promise<GameApi> {
  const { host, reduced, onEvent } = init;
  const budget = deviceBudget();

  const PIXI = (await import("pixi.js")) as typeof PixiNS;
  await import("pixi.js/unsafe-eval");
  const filters = (await import("pixi-filters")) as unknown as {
    AdvancedBloomFilter: new (o: Record<string, unknown>) => PixiNS.Filter;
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
  const gloamTex = glowTexture(PIXI, 110, "127,168,216", 0.42);
  const lanternTex = glowTexture(PIXI, 120, "255,210,122", 0.3);
  const moteTex = glowTexture(PIXI, 44, "244,219,160", 0.34);
  const rimTex = glowTexture(PIXI, 150, "92,78,140", 0.62);
  await PIXI.Assets.load("/art/arcade/shadow-lurker.webp").catch(() => {});
  const obPaintTex = PIXI.Texture.from("/art/arcade/shadow-lurker.webp");
  const sparkTex = glowTexture(PIXI, 26, "255,246,216", 0.5);
  // a long soft dash for speed-lines: tall + thin so a stretched sprite reads as a streak of motion
  const streakTex = glowTexture(PIXI, 24, "198,224,255", 0.2);

  // ---- valley backdrop (static, dim, far below the light) ----
  const bgUrl = "/art/senior/valley-1-dark.webp";
  await PIXI.Assets.load(bgUrl).catch(() => {});
  const bg = PIXI.Sprite.from(bgUrl);
  bg.anchor.set(0.5);
  bg.alpha = 0.5;

  // ---- layers ----
  const world = new PIXI.Container();
  const obstacleLayer = new PIXI.Container();
  const streakLayer = new PIXI.Container(); // speed-lines, behind the light so they rush past
  const lightFx = new PIXI.Container(); // bloom: trail, motes, gloam, sparks
  world.addChild(bg, streakLayer, obstacleLayer, lightFx);
  app.stage.addChild(world);
  if (budget.bloom) lightFx.filters = [new filters.AdvancedBloomFilter({ threshold: 0.22, bloomScale: 1.3, blur: 9, quality: budget.tier === "high" ? 5 : 4 })];

  // flow vignette + crash flash: full-screen overlays OUTSIDE the shaking world so they don't jitter.
  // Vignette darkens the edges as flow climbs, pulling the eye into the rushing centre (gated by !reduced).
  const vignette = new PIXI.Graphics();
  vignette.alpha = 0;
  const flash = new PIXI.Graphics();
  flash.alpha = 0;
  app.stage.addChild(vignette, flash);

  // trail ribbon
  const ribbon = new PIXI.Graphics();
  lightFx.addChild(ribbon);

  // Gloam
  const gloamC = new PIXI.Container();
  const gloamGlow = new PIXI.Sprite(gloamTex);
  gloamGlow.anchor.set(0.5);
  const lantern = new PIXI.Sprite(lanternTex);
  lantern.anchor.set(0.5);
  lantern.position.set(0, -4);
  const body = new PIXI.Graphics();
  body.circle(0, 0, 20).fill({ color: 0x1b1630 }).circle(0, 0, 20).stroke({ color: 0x6f8fd8, width: 2, alpha: 0.65 });
  const eyes = new PIXI.Graphics();
  eyes.ellipse(-7, -2, 2.6, 3).fill({ color: 0xeaf2ff }).ellipse(7, -2, 2.6, 3).fill({ color: 0xeaf2ff });
  gloamC.addChild(lantern, gloamGlow, body, eyes);
  lightFx.addChild(gloamC);

  // ---- layout ----
  let VW = app.screen.width;
  let VH = app.screen.height;
  let GLOAM_Y = 0;
  let MARGIN = 0;
  function layout() {
    VW = app.screen.width;
    VH = app.screen.height;
    GLOAM_Y = Math.round(VH * 0.74);
    MARGIN = Math.max(28, VW * 0.06);
    if (bg.texture && bg.texture.width > 2) {
      const sc = Math.max(VW / bg.texture.width, VH / bg.texture.height);
      bg.scale.set(sc);
      bg.position.set(VW / 2, VH / 2);
    }
    // crash flash fills the screen; its alpha is animated per-frame
    flash.clear().rect(0, 0, VW, VH).fill({ color: 0xff6b5a });
    // vignette: a dark frame drawn as a thick stroke that feathers inward (a ring of rectangles)
    vignette.clear();
    const band = Math.max(VW, VH) * 0.26;
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      vignette.rect(0, 0, VW, VH).stroke({ width: band * (1 - t), color: 0x05040a, alpha: 0.16, alignment: 0 });
    }
  }
  layout();
  app.renderer.on("resize", layout);

  // ---- state ----
  const obstacles: Obstacle[] = [];
  const motes: Mote[] = [];
  const sparks: Spark[] = [];
  const streaks: Streak[] = [];
  const trail: { x: number; y: number }[] = [];
  let gloamX = VW / 2;
  let gloamVX = 0;
  let steerKey = 0; // from keyboard
  let steerTouch = 0; // from touch
  let running = false;
  let over = false;

  let speed = 400; // px/s downward scroll
  let distance = 0; // metres
  let score = 0;
  let glow = 1; // light / health
  let flow = 0; // 0..1
  let combo = 0; // near-miss streak
  let invuln = 0;
  let shake = 0;
  let spawnAcc = 0;
  let moteAcc = 0;
  let hudAcc = 0;
  let streakAcc = 0; // paces speed-line emission
  let hitStop = 0; // freezes the sim for a few frames on a crash so the impact lands
  let flashA = 0; // crash flash alpha (eased down each frame)
  let flareCd = 0; // whoosh cooldown so sfx.flare fires on big skims, not every frame
  let flowPulse = 0; // brief bump when a near-miss lands, for a screen "breathe"
  let slowmo = 1; // razor-skim bullet-time: dips to ~0.45 for a beat on a thread-the-needle skim, then eases back
  let slowmoCd = 0; // so bullet-time stays a rare thrill, not a constant stutter
  const SPAWN_SAFE = 0.78; // doubles must leave this fraction of width clear between the pair → always a gap

  const obPool: Obstacle[] = [];
  const motePool: Mote[] = [];
  const streakPool: Streak[] = [];

  function spawnObstacle(forceX?: number) {
    const r = 24 + Math.random() * 40;
    const lo = MARGIN + r;
    const span = VW - 2 * MARGIN - 2 * r;
    const x = forceX !== undefined ? clamp(forceX, lo, lo + Math.max(0, span)) : lo + Math.random() * Math.max(0, span);
    let o = obPool.pop();
    if (!o) {
      const s = new PIXI.Sprite(obPaintTex);
      s.anchor.set(0.5);
      const rim = new PIXI.Sprite(rimTex);
      rim.anchor.set(0.5);
      obstacleLayer.addChild(rim, s);
      o = { x, y: -r, r, passed: false, s, rim };
    } else {
      o.s.visible = o.rim.visible = true;
    }
    o.x = x;
    o.y = -r - 10;
    o.r = r;
    o.passed = false;
    o.s.scale.set((r * 2 * 1.7) / (obPaintTex.width || 640));
    o.rim.scale.set((r * 2) / 150 * 1.6);
    obstacles.push(o);
    return o;
  }

  // a speed-line: a stretched dash spawned near the top at a random x, rushing down past Gloam.
  function spawnStreak() {
    const x = MARGIN * 0.4 + Math.random() * (VW - MARGIN * 0.8);
    let s = streakPool.pop();
    if (!s) {
      const sp = new PIXI.Sprite(streakTex);
      sp.anchor.set(0.5);
      streakLayer.addChild(sp);
      s = { x, y: -40, len: 1, life: 1, life0: 1, s: sp };
    } else {
      s.s.visible = true;
    }
    s.x = x;
    s.y = -40 - Math.random() * 80;
    s.len = 1;
    s.life = 0.5 + Math.random() * 0.3;
    s.life0 = s.life;
    s.s.scale.x = 0.5;
    streaks.push(s);
  }

  function spawnMote() {
    const x = MARGIN + Math.random() * (VW - 2 * MARGIN);
    let m = motePool.pop();
    if (!m) {
      const s = new PIXI.Sprite(moteTex);
      s.anchor.set(0.5);
      s.scale.set(0.5);
      lightFx.addChild(s);
      m = { x, y: -20, taken: false, s };
    } else {
      m.s.visible = true;
    }
    m.x = x;
    m.y = -20;
    m.taken = false;
    motes.push(m);
  }

  function addSpark(x: number, y: number, tint: number, burst = 1) {
    const n = Math.round(6 * burst * budget.particles);
    for (let i = 0; i < n; i++) {
      const s = new PIXI.Sprite(sparkTex);
      s.anchor.set(0.5);
      s.tint = tint;
      lightFx.addChild(s);
      const a = Math.random() * Math.PI * 2;
      const sp = (80 + Math.random() * 160) * (0.8 + 0.5 * burst);
      const life = 0.5 + Math.random() * 0.25 * burst;
      sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life, life0: life, s });
    }
  }

  function endRun() {
    if (over) return;
    over = true;
    running = false;
    // the light going out: a low fade, not a buzzer (strike already fired on the impact itself)
    sfx.miss();
    onEvent({ t: "over", distance: Math.round(distance), score: Math.round(score) });
  }

  function step(dt: number) {
    if (!running || over) return;

    // hit-stop: on a crash the whole sim freezes for a few frames so the impact has weight. We still ease the
    // flash + shake below (via a tiny slice of time) so the screen reacts, but the world stops rushing.
    if (hitStop > 0) {
      hitStop -= dt;
      flashA *= Math.exp(-dt / 0.09);
      flash.alpha = reduced ? 0 : flashA;
      if (shake > 0.1) {
        shake *= Math.exp(-dt / 0.12);
        world.position.set((Math.random() - 0.5) * shake * (reduced ? 0 : 1), (Math.random() - 0.5) * shake * (reduced ? 0 : 1));
      }
      return;
    }

    // razor-skim bullet-time: ease the slow-mo back toward real time and run the whole world on the slowed clock.
    // The juice timers below just ride it — a ~0.2s dip is negligible to them, and the hitch sells the skim.
    const rdt = dt;
    if (slowmoCd > 0) slowmoCd -= rdt;
    if (!reduced) {
      if (slowmo < 1) slowmo = Math.min(1, slowmo + rdt / 0.35);
      dt = dt * slowmo;
    }

    // difficulty ramp with distance. Slower, later cap so ~30s in isn't a wall; flow adds less raw speed so the
    // flow state reads as BRIGHTER and juicier rather than simply faster-and-deadlier.
    const ramp = 1 + Math.min(1.25, distance / 2800);
    const targetSpeed = 400 * ramp * (1 + flow * 0.38);
    speed += (targetSpeed - speed) * (1 - Math.exp(-dt / 0.6));

    // steering
    const steer = clamp(steerKey + steerTouch, -1, 1);
    const MAX_LAT = 560;
    const targetVX = steer * MAX_LAT;
    const rate = steer !== 0 ? 3400 : 2600;
    gloamVX += clamp(targetVX - gloamVX, -rate * dt, rate * dt);
    gloamX = clamp(gloamX + gloamVX * dt, MARGIN, VW - MARGIN);

    // trail
    trail.unshift({ x: gloamX, y: GLOAM_Y });
    for (const p of trail) p.y += speed * dt;
    while (trail.length && trail[trail.length - 1].y > VH + 30) trail.pop();
    if (trail.length > 90) trail.length = 90;

    // flow decays (gentler, so a skilled player can actually SUSTAIN the flow state between skims); glow slowly
    // regenerates a touch faster so one mistake isn't near-permanent.
    flow = clamp(flow - dt * 0.11, 0, 1);
    glow = clamp(glow + dt * 0.02, 0, 1);
    if (invuln > 0) invuln -= dt;
    if (flareCd > 0) flareCd -= dt;
    if (flowPulse > 0) flowPulse = Math.max(0, flowPulse - dt * 4);

    // distance + score
    distance += (speed * dt) / PPM;
    score += dt * (10 + flow * 40);

    // spawn obstacles + motes. The interval floor is a bit higher (0.3 vs 0.26) and the double-spawn now places the
    // second blob on the OPPOSITE side with a guaranteed clear lane, so a pair is a weave, never an unavoidable wall.
    spawnAcc += dt;
    const obEvery = clamp(0.66 - distance / 6500, 0.3, 0.66);
    if (spawnAcc >= obEvery) {
      spawnAcc = 0;
      const first = spawnObstacle();
      const doubleChance = clamp(0.12 + distance / 9000, 0.12, 0.42);
      if (Math.random() < doubleChance) {
        // keep a real gap: put the partner on the far side of the lane from the first
        const onLeft = first.x < VW / 2;
        const safe = (VW - 2 * MARGIN) * (1 - SPAWN_SAFE);
        const partnerX = onLeft ? VW - MARGIN - Math.random() * safe : MARGIN + Math.random() * safe;
        spawnObstacle(partnerX);
      }
    }
    moteAcc += dt;
    if (moteAcc >= 0.5) {
      moteAcc = 0;
      if (Math.random() < 0.8) spawnMote();
    }

    // speed-lines: emission rate climbs steeply with flow so the flow state FEELS fast. Off entirely under
    // reduced-motion, and the count is implicitly particle-budgeted (it's gated by flow + capped below).
    if (!reduced && budget.particles > 0) {
      streakAcc += dt;
      const rate = (6 + flow * flow * 46) * budget.particles; // streaks/sec, ramps hard in the flow
      const interval = 1 / rate;
      let guard = 0;
      while (streakAcc >= interval && streaks.length < 70 * budget.particles && guard++ < 6) {
        streakAcc -= interval;
        spawnStreak();
      }
      if (streakAcc > 0.25) streakAcc = 0;
    }

    // obstacles move + collide + near-miss
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.y += speed * dt;
      o.s.position.set(o.x, o.y);
      o.rim.position.set(o.x, o.y);
      o.s.alpha = 0.92;
      o.rim.alpha = 0.33;
      const dx = o.x - gloamX;
      const dy = o.y - GLOAM_Y;
      const dist = Math.hypot(dx, dy);
      const hitR = o.r + 17;
      // near-miss window widens a little with flow so a confident player is rewarded for staying in the pocket.
      const skimBand = 36 + flow * 12;
      if (!o.passed) {
        if (dist < hitR) {
          // crash
          if (invuln <= 0) {
            glow = clamp(glow - 0.34, 0, 1);
            flow = 0;
            combo = 0;
            invuln = 0.85;
            shake = 20;
            hitStop = reduced ? 0 : 0.085; // freeze the world for ~5 frames so the hit lands
            flashA = 0.5;
            gloamVX = -Math.sign(dx || 1) * 460;
            // shadow burst: dark debris thrown from the blob, plus a cold spark ring off Gloam
            addSpark(o.x, o.y, 0x241830, 2.2);
            addSpark(gloamX, GLOAM_Y, 0x8a6bd0, 1.6);
            sfx.strike();
            o.passed = true;
            if (glow <= 0) {
              endRun();
              return;
            }
          }
        } else if (Math.abs(dy) < o.r + 6 && dist < hitR + skimBand) {
          // near-miss: skimmed its edge as it passed Gloam's line. The closer the skim, the bigger the reward.
          o.passed = true;
          combo++;
          const closeness = clamp(1 - (dist - hitR) / skimBand, 0, 1); // 1 = razor-thin skim
          flow = clamp(flow + 0.08 + closeness * 0.05, 0, 1);
          glow = clamp(glow + 0.012 + closeness * 0.01, 0, 1);
          score += 15 + combo * 2 + Math.round(closeness * 15);
          shake = Math.max(shake, reduced ? 0 : 2 + closeness * 3);
          flowPulse = Math.min(1, flowPulse + 0.5 + closeness * 0.5);
          // a thread-the-needle skim drops the world into bullet-time for a breath — the signature Glidepath thrill
          if (!reduced && closeness > 0.8 && slowmoCd <= 0) {
            slowmo = 0.45;
            slowmoCd = 1.1;
          }
          addSpark(o.x - Math.sign(dx) * o.r, GLOAM_Y, 0xffe6a8, 0.7 + closeness);
          // satisfying whoosh on a good skim — but cooled-down so it's an accent, not a per-frame buzz
          if (flareCd <= 0 && (closeness > 0.45 || combo % 4 === 0)) {
            sfx.flare();
            flareCd = 0.5;
          }
          onEvent({ t: "nearmiss", combo });
        }
      }
      if (o.y - o.r > VH + 20) {
        o.s.visible = o.rim.visible = false;
        obstacles.splice(i, 1);
        obPool.push(o);
      }
    }

    // motes move + collect
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i];
      m.y += speed * dt;
      m.s.position.set(m.x, m.y);
      m.s.alpha = 0.7 + Math.sin((m.y + m.x) * 0.03) * 0.3;
      if (!m.taken && Math.hypot(m.x - gloamX, m.y - GLOAM_Y) < 30) {
        m.taken = true;
        score += 50;
        glow = clamp(glow + 0.05, 0, 1);
        flow = clamp(flow + 0.04, 0, 1);
        addSpark(m.x, m.y, 0xf4dba0);
        sfx.ding(Math.min(12, combo));
      }
      if (m.taken || m.y > VH + 20) {
        m.s.visible = false;
        motes.splice(i, 1);
        motePool.push(m);
      }
    }

    // sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.life -= dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 220 * dt;
      sp.s.position.set(sp.x, sp.y);
      sp.s.alpha = clamp(sp.life / sp.life0, 0, 1);
      if (sp.life <= 0) {
        lightFx.removeChild(sp.s);
        sp.s.destroy();
        sparks.splice(i, 1);
      }
    }

    // speed-lines: fall faster than the world (they read as motion past Gloam), stretch along their travel,
    // and brighten with flow. Pooled, never destroyed.
    for (let i = streaks.length - 1; i >= 0; i--) {
      const st = streaks[i];
      st.life -= dt;
      const vy = speed * (1.5 + flow * 1.1);
      st.y += vy * dt;
      st.s.position.set(st.x, st.y);
      st.s.scale.set(0.5, 1.2 + flow * 2.6); // taller dash the faster the flow
      const fade = clamp(st.life / st.life0, 0, 1);
      st.s.alpha = fade * (0.12 + flow * 0.5);
      if (st.life <= 0 || st.y > VH + 60) {
        st.s.visible = false;
        streaks.splice(i, 1);
        streakPool.push(st);
      }
    }

    // ---- draw ----
    // Gloam bank + glow with flow. The lantern swells with flow (its light is the flow state) and a near-miss
    // gives it an extra pop via flowPulse.
    gloamC.position.set(gloamX, GLOAM_Y);
    gloamC.rotation = clamp(gloamVX / 2600, -0.3, 0.3);
    gloamC.alpha = invuln > 0 ? 0.5 + Math.sin(invuln * 40) * 0.3 : 1;
    const lanternScale = 1 + flow * 0.6 + glow * 0.1 + flowPulse * 0.25;
    lantern.scale.set(lanternScale);
    lantern.alpha = 0.85 + flow * 0.15;
    gloamGlow.scale.set(1 + flow * 0.35);

    // ribbon of light through the trail, tapering + warming + WIDENING with flow. At high flow it goes gold and
    // nearly doubles in width, so the trail itself sells the flow state.
    ribbon.clear();
    const col = (255 << 16) | ((210 + Math.round(flow * 40)) << 8) | (122 + Math.round((1 - flow) * 80));
    const wideBoost = 1 + flow * 0.9 + flowPulse * 0.4;
    for (let i = 0; i < trail.length - 1; i++) {
      const a = trail[i];
      const b = trail[i + 1];
      const f = 1 - i / trail.length;
      ribbon.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: (16 * f + 2) * wideBoost, color: col, alpha: f * (0.5 + flow * 0.45), cap: "round" });
    }

    // flow vignette: edges darken as flow climbs, pulling focus into the rush. A gentle pulse at very high flow.
    // Gated by !reduced (no motion/brightness swings for reduced-motion users).
    if (!reduced) {
      const pulse = flow > 0.66 ? Math.sin(distance * 0.12) * 0.06 : 0;
      vignette.alpha = flow * 0.55 + flowPulse * 0.12 + pulse;
    } else {
      vignette.alpha = 0;
    }
    // crash flash eases toward 0 (hit-stop branch handles it while frozen)
    flashA *= Math.exp(-dt / 0.16);
    flash.alpha = reduced ? 0 : flashA;

    // camera shake
    if (shake > 0.1) {
      shake *= Math.exp(-dt / 0.12);
      world.position.set((Math.random() - 0.5) * shake * (reduced ? 0 : 1), (Math.random() - 0.5) * shake * (reduced ? 0 : 1));
    } else {
      world.position.set(0, 0);
    }

    // throttled HUD
    hudAcc += dt;
    if (hudAcc >= 0.08) {
      hudAcc = 0;
      onEvent({ t: "hud", distance: Math.round(distance), glow, flow, score: Math.round(score), speed: Math.round(speed) });
    }
  }

  app.ticker.add((tk: PixiNS.Ticker) => step(Math.min(0.05, tk.deltaMS / 1000)));
  app.ticker.stop();

  // ---- input ----
  function onKey(down: boolean) {
    return (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "a" || k === "arrowleft") {
        steerKey = down ? -1 : steerKey < 0 ? 0 : steerKey;
        e.preventDefault();
      } else if (k === "d" || k === "arrowright") {
        steerKey = down ? 1 : steerKey > 0 ? 0 : steerKey;
        e.preventDefault();
      }
    };
  }
  const kd = onKey(true);
  const ku = onKey(false);
  window.addEventListener("keydown", kd);
  window.addEventListener("keyup", ku);

  const api: GameApi = {
    async start() {
      if (running) return;
      over = false;
      obstacles.length = 0;
      motes.length = 0;
      sparks.length = 0;
      streaks.length = 0;
      trail.length = 0;
      obstacleLayer.removeChildren();
      streakLayer.removeChildren();
      streakPool.length = 0;
      gloamX = VW / 2;
      gloamVX = 0;
      speed = 400;
      distance = 0;
      score = 0;
      glow = 1;
      flow = 0;
      combo = 0;
      invuln = 0;
      shake = 0;
      hitStop = 0;
      flashA = 0;
      flareCd = 0;
      flowPulse = 0;
      slowmo = 1;
      slowmoCd = 0;
      streakAcc = 0;
      flash.alpha = 0;
      vignette.alpha = 0;
      world.position.set(0, 0);
      running = true;
      app.ticker.start();
    },
    setSteer(dir: number) {
      steerTouch = clamp(dir, -1, 1);
    },
    setMuted(m: boolean) {
      sfx.setMuted(m);
    },
    destroy() {
      running = false;
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      app.renderer.off("resize", layout);
      app.destroy(true, { children: true });
    },
  };
  return api;
}
