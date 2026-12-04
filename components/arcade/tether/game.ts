// Tether engine: a grapple-swing. Hold to catch a beam of light on the nearest anchor and swing on it like a
// rigid pendulum; release to fly off on your momentum and catch the next anchor. Chain swings across the night
// valley for distance. Fall into the dark below and the run ends. Momentum is the whole game. Pixi + bloom.

import type * as PixiNS from "pixi.js";
import { deviceBudget } from "@/lib/perf/device";
import { glowTexture, ringTexture } from "../engine/textures";
import * as sfx from "@/components/codex/sound";

export type HudEvent =
  | { t: "hud"; distance: number; chain: number; attached: boolean }
  | { t: "grab"; chain: number }
  | { t: "over"; distance: number; chain: number };

export interface GameInit {
  host: HTMLElement;
  reduced: boolean;
  onEvent: (e: HudEvent) => void;
}
export interface GameApi {
  start(): Promise<void>;
  setHold(down: boolean): void;
  destroy(): void;
}

const PPM = 42;

// ---- BALANCE (tuned for a controllable, momentum-y swing; see report) ----
// Gravity. 1500 made the first arc snap down faster than a new player could read; 1350 gives the pendulum a
// touch more hang time so you can actually find the next anchor, without turning floaty.
const G = 1350; // gravity px/s^2
// How far the light-beam can reach to catch an anchor. The previous 460 was SMALLER than the widest anchor gap
// (up to ~500 after spacing changes), so early grabs could whiff with nothing in range. 520 keeps the nearest
// anchor ahead reliably catchable while you learn, without letting you cling to the whole screen.
const ATTACH_RANGE = 520;
// A forward bias so "grab" prefers the anchor you're flying TOWARD over one slightly nearer behind/below —
// stops the beam from snapping backward and killing your momentum.
const FORWARD_BIAS = 0.75;

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

interface Anchor {
  x: number;
  y: number;
  g: PixiNS.Sprite;
  ring: PixiNS.Sprite; // pulse ring, shown on catch
  pulse: number; // 0..1 catch-pulse timer
  bob: number; // idle phase
}

interface Burst {
  g: PixiNS.Sprite;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

export async function makeGame(init: GameInit): Promise<GameApi> {
  const { host, reduced, onEvent } = init;
  const budget = deviceBudget();
  const P = budget.particles; // particle budget multiplier

  const PIXI = (await import("pixi.js")) as typeof PixiNS;
  await import("pixi.js/unsafe-eval");
  const filters = (await import("pixi-filters")) as unknown as { AdvancedBloomFilter: new (o: Record<string, unknown>) => PixiNS.Filter };

  const app = new PIXI.Application();
  await app.init({
    resizeTo: host,
    background: 0x070912,
    antialias: true,
    resolution: Math.min(window.devicePixelRatio || 1, budget.resolution),
    autoDensity: true,
    preference: "webgl",
  });
  host.appendChild(app.canvas);

  const gloamTex = glowTexture(PIXI, 100, "127,168,216", 0.44);
  const lanternTex = glowTexture(PIXI, 110, "255,210,122", 0.3);
  const anchorTex = glowTexture(PIXI, 60, "158,216,255", 0.4);
  const ringTex = ringTexture(PIXI, 256, "190,230,255");
  const sparkTex = glowTexture(PIXI, 28, "255,246,216", 0.5);

  // parallax valley backdrop (two dim layers, fixed to screen, nudged by camera for depth)
  const bgUrl = "/art/senior/valley-1-dark.webp";
  await PIXI.Assets.load(bgUrl).catch(() => {});
  const far = PIXI.Sprite.from(bgUrl);
  far.anchor.set(0.5, 1);
  far.alpha = 0.4;
  const near = PIXI.Sprite.from(bgUrl);
  near.anchor.set(0.5, 1);
  near.alpha = 0.3;

  const starG = new PIXI.Graphics();

  const world = new PIXI.Container(); // scrolls with camera
  const anchorsC = new PIXI.Container();
  const lightFx = new PIXI.Container(); // bloom: rope, trail, gloam, anchors glow
  world.addChild(anchorsC, lightFx);
  app.stage.addChild(far, starG, near, world);
  if (budget.bloom) lightFx.filters = [new filters.AdvancedBloomFilter({ threshold: 0.24, bloomScale: 1.2, blur: 8, quality: budget.tier === "high" ? 5 : 4 })];

  const rope = new PIXI.Graphics();
  const trail = new PIXI.Graphics();
  const speedLines = new PIXI.Graphics(); // high-velocity motion streaks
  const burstC = new PIXI.Container(); // release / grab sparks
  lightFx.addChild(trail, speedLines, rope, burstC);

  const gloamC = new PIXI.Container();
  const gGlow = new PIXI.Sprite(gloamTex);
  gGlow.anchor.set(0.5);
  const gLant = new PIXI.Sprite(lanternTex);
  gLant.anchor.set(0.5);
  gLant.position.set(0, -6);
  const gBody = new PIXI.Graphics();
  gBody.circle(0, 0, 16).fill({ color: 0x1b1630 }).circle(0, 0, 16).stroke({ color: 0x6f8fd8, width: 1.8, alpha: 0.7 });
  const gEyes = new PIXI.Graphics();
  gEyes.ellipse(-5.5, -1.5, 2, 2.4).fill({ color: 0xeaf2ff }).ellipse(5.5, -1.5, 2, 2.4).fill({ color: 0xeaf2ff });
  gloamC.addChild(gLant, gGlow, gBody, gEyes);
  lightFx.addChild(gloamC);

  let VW = app.screen.width;
  let VH = app.screen.height;
  function mulberry(seed: number) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function layout() {
    VW = app.screen.width;
    VH = app.screen.height;
    for (const s of [far, near]) {
      if (s.texture && s.texture.width > 2) s.scale.set(Math.max((VW * 1.4) / s.texture.width, 1));
      s.position.set(VW / 2, VH + 6);
    }
    starG.clear();
    const rng2 = mulberry(7);
    for (let i = 0; i < Math.round(130 * Math.max(0.4, P)); i++) {
      starG.circle(rng2() * VW, rng2() * VH * 0.7, 0.5 + rng2() * 1.3).fill({ color: 0xcbd8ff, alpha: 0.2 + rng2() * 0.5 });
    }
  }
  layout();
  app.renderer.on("resize", layout);

  // ---- state ----
  const anchors: Anchor[] = [];
  const trailPts: { x: number; y: number }[] = [];
  const bursts: Burst[] = [];
  let gx = 0, gy = 0, vx = 0, vy = 0;
  let attached: Anchor | null = null;
  let ropeLen = 0;
  let hold = false;
  let running = false;
  let over = false;
  let camX = 0;
  let camY = 0; // vertical follow, eased
  let chain = 0;
  let maxReach = 0; // furthest x reached (distance)
  let lastAnchorX = 0;
  let shake = 0; // screen-shake impulse, decays
  let flash = 0; // grab-flash timer
  let lean = 0; // Gloam's smoothed lean into the arc
  let dead = 0; // death-fall timer (dramatic fall-into-dark before over fires)
  const rng = mulberry(12345);
  const BUDGET_PARTICLES = Math.max(2, Math.round(10 * P));

  function spawnBurst(x: number, y: number, n: number, speed: number, tex: PixiNS.Texture, tint: number, spread = Math.PI * 2, baseAngle = 0) {
    if (reduced) return;
    const count = Math.max(1, Math.round(n * P));
    for (let i = 0; i < count; i++) {
      const g = new PIXI.Sprite(tex);
      g.anchor.set(0.5);
      g.tint = tint;
      const ang = baseAngle + (rng() - 0.5) * spread;
      const sp = speed * (0.5 + rng());
      const b: Burst = { g, x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 0, maxLife: 0.35 + rng() * 0.35 };
      g.position.set(x, y);
      burstC.addChild(g);
      bursts.push(b);
    }
  }

  function addAnchor(x: number, y: number) {
    const g = new PIXI.Sprite(anchorTex);
    g.anchor.set(0.5);
    g.position.set(x, y);
    g.scale.set(0.8);
    const r = new PIXI.Sprite(ringTex);
    r.anchor.set(0.5);
    r.position.set(x, y);
    r.alpha = 0;
    r.scale.set(0.1);
    anchorsC.addChild(g, r);
    anchors.push({ x, y, g, ring: r, pulse: 0, bob: rng() * Math.PI * 2 });
    lastAnchorX = x;
  }

  function ensureAnchors() {
    // keep anchors populated up to camX + 2 screens ahead
    while (lastAnchorX < camX + VW * 2) {
      // Progression: difficulty rises with distance, but gently. Gaps widen and heights vary more the further you
      // go. Early gaps are tight (280–380) so the first swings are a near-sure thing; the ramp tops out so it
      // stays FAST but always within ATTACH_RANGE on the next grab.
      const prog = clamp(maxReach / (PPM * 1800), 0, 1); // 0 at start → 1 around 1800m
      const minGap = 280 + prog * 70; // 280 → 350
      const span = 100 + prog * 70; // 100 → 170 of randomness
      const gap = minGap + rng() * span; // early 280–380, late 350–520
      const spread = 0.22 + prog * 0.16; // vertical variety grows with distance
      const y = (0.16 + rng() * spread) * VH;
      addAnchor(lastAnchorX + gap, y);
    }
    // cull far behind
    while (anchors.length && anchors[0].x < camX - VW) {
      const a = anchors.shift()!;
      if (a === attached) attached = null;
      anchorsC.removeChild(a.g);
      anchorsC.removeChild(a.ring);
      a.g.destroy();
      a.ring.destroy();
    }
  }

  function grab() {
    // pick the best anchor in range — distance, but biased toward anchors AHEAD of you so the beam catches the
    // one you're swinging toward instead of snapping backward and killing momentum.
    let best: Anchor | null = null;
    let bestScore = Infinity;
    for (const a of anchors) {
      const dx = a.x - gx;
      const dy = a.y - gy;
      const d = Math.hypot(dx, dy);
      if (d > ATTACH_RANGE || d < 30) continue;
      // penalise anchors behind the direction of travel
      const behind = dx < 0 ? -dx * FORWARD_BIAS : 0;
      const score = d + behind;
      if (score < bestScore) {
        bestScore = score;
        best = a;
      }
    }
    if (best) {
      attached = best;
      ropeLen = Math.max(70, Math.hypot(best.x - gx, best.y - gy));
      chain++;
      best.pulse = 1;
      best.ring.scale.set(0.12);
      best.ring.alpha = 0.9;
      flash = 1;
      if (!reduced) shake = Math.min(1, shake + 0.35);
      spawnBurst(best.x, best.y, 10, 240, sparkTex, 0xbfe3ff, Math.PI * 2);
      onEvent({ t: "grab", chain });
      sfx.flare();
      sfx.ding(chain); // rising combo tick, climbs per swing
    }
  }

  function release() {
    if (!attached) return;
    // a satisfying burst flung along your velocity as you let go
    const sp = Math.hypot(vx, vy);
    const ang = Math.atan2(vy, vx);
    spawnBurst(gx, gy, 12, Math.max(160, sp * 0.4), sparkTex, 0xffe6a8, 1.1, ang);
    attached = null;
    sfx.lock(); // a soft gold tick on release
  }

  function endRun() {
    if (over) return;
    over = true;
    running = false;
    sfx.miss();
    onEvent({ t: "over", distance: Math.round(maxReach / PPM), chain });
  }

  function step(dt: number) {
    if (!running || over) return;

    // physics
    vy += G * dt;
    gx += vx * dt;
    gy += vy * dt;

    if (attached) {
      const dx = gx - attached.x;
      const dy = gy - attached.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > ropeLen) {
        const nx = dx / d, ny = dy / d;
        gx = attached.x + nx * ropeLen;
        gy = attached.y + ny * ropeLen;
        const radial = vx * nx + vy * ny;
        if (radial > 0) {
          vx -= radial * nx;
          vy -= radial * ny;
        }
      }
    }
    // Speed caps. Horizontal is a touch higher than vertical so chained swings can build real cross-valley pace
    // without the fall velocity ever getting unreadable. (was a flat 1700 on both.)
    vx = clamp(vx, -1850, 1850);
    vy = clamp(vy, -1600, 1600);

    const speed = Math.hypot(vx, vy);

    maxReach = Math.max(maxReach, gx);
    camX = gx - VW * 0.34;
    // gentle vertical camera so big dives/climbs stay on screen (eased, so it never jolts)
    const targetCamY = clamp(gy - VH * 0.45, -VH * 0.3, VH * 0.35);
    camY += (targetCamY - camY) * Math.min(1, dt * 4);
    ensureAnchors();

    // fell into the dark — begin a brief dramatic plummet, THEN end the run
    if (gy - camY > VH + 60) {
      if (dead === 0 && !reduced) {
        spawnBurst(gx, gy, 14, 200, sparkTex, 0x6f8fd8, Math.PI * 2);
        shake = Math.min(1.2, shake + 0.6);
      }
      dead += dt;
      if (reduced || dead > 0.35) {
        endRun();
        return;
      }
    }

    // ---- camera + shake ----
    let sx = 0, sy = 0;
    if (shake > 0.001 && !reduced) {
      const m = shake * 10;
      sx = (rng() - 0.5) * m;
      sy = (rng() - 0.5) * m;
      shake *= Math.pow(0.0025, dt); // fast decay
    } else {
      shake = 0;
    }
    world.position.set(-camX + sx, -camY + sy);
    far.position.set(VW / 2 - (camX * 0.04) % VW + sx * 0.3, VH + 6 - camY * 0.04);
    near.position.set(VW / 2 - (camX * 0.08) % VW + sx * 0.5, VH + 6 - camY * 0.08);
    starG.position.set((-camX * 0.15) % VW, -camY * 0.1);

    // ---- Gloam: lean into the arc, lantern brightens with chain + speed ----
    gloamC.position.set(gx, gy);
    const targetLean = Math.atan2(vy, vx) * 0.3 + (attached ? clamp(vx, -400, 400) / 2600 : 0);
    lean += (targetLean - lean) * Math.min(1, dt * 10);
    gloamC.rotation = lean;
    const spd01 = clamp(speed / 1400, 0, 1);
    const lanternBoost = 1 + Math.min(0.5, chain * 0.02) + spd01 * 0.25;
    gLant.scale.set(lanternBoost);
    gLant.alpha = 0.85 + spd01 * 0.15;
    // grab-flash: a quick bright bloom on Gloam's glow when a beam catches
    if (flash > 0) {
      flash = Math.max(0, flash - dt * 3.2);
      gGlow.scale.set(1 + flash * 0.8);
      gGlow.alpha = 0.6 + flash * 0.4;
    } else {
      gGlow.scale.set(1);
      gGlow.alpha = 0.6;
    }

    // ---- anchors: idle bob, catch-pulse ring ----
    for (const a of anchors) {
      a.bob += dt;
      const isA = a === attached;
      const baseScale = isA ? 1.15 : 0.8;
      const bob = reduced ? 0 : Math.sin(a.bob * 2) * 0.03;
      a.g.scale.set(baseScale + bob);
      a.g.alpha = isA ? 1 : 0.55 + bob * 2;
      if (a.pulse > 0) {
        a.pulse = Math.max(0, a.pulse - dt * 2);
        const grow = 1 - a.pulse; // 0 → 1
        a.ring.scale.set(0.12 + grow * 1.1);
        a.ring.alpha = a.pulse * 0.9;
      } else if (a.ring.alpha !== 0) {
        a.ring.alpha = 0;
      }
    }

    // ---- rope: a shimmering, taut beam of light (thicker when faster) ----
    rope.clear();
    if (attached) {
      const w = 2.5 + spd01 * 2;
      // outer soft beam
      rope.moveTo(attached.x, attached.y).lineTo(gx, gy).stroke({ width: w + 4, color: 0x8fd0ff, alpha: 0.25 });
      // inner bright core
      rope.moveTo(attached.x, attached.y).lineTo(gx, gy).stroke({ width: w, color: 0xeaf6ff, alpha: 0.95 });
      // shimmer: a bright bead sliding along the beam
      if (!reduced) {
        const t = (performance.now() / 420) % 1;
        const bx = attached.x + (gx - attached.x) * t;
        const by = attached.y + (gy - attached.y) * t;
        rope.circle(bx, by, w * 0.9).fill({ color: 0xffffff, alpha: 0.5 });
      }
    }

    // ---- light trail (motion — off under reduced motion). Intensifies with speed. ----
    trail.clear();
    if (!reduced) {
      trailPts.unshift({ x: gx, y: gy });
      const maxLen = 20 + Math.round(spd01 * 16); // longer streak when fast
      if (trailPts.length > maxLen) trailPts.length = maxLen;
      const intensity = 0.35 + spd01 * 0.45;
      for (let i = 0; i < trailPts.length - 1; i++) {
        const a = trailPts[i], b = trailPts[i + 1];
        const f = 1 - i / trailPts.length;
        trail.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: (10 + spd01 * 8) * f + 1, color: 0xffe6a8, alpha: f * intensity, cap: "round" });
      }
    } else {
      trailPts.length = 0;
    }

    // ---- speed-lines: thin streaks behind you at high velocity ----
    speedLines.clear();
    if (!reduced && spd01 > 0.55) {
      const alpha = (spd01 - 0.55) / 0.45; // 0→1 as you approach top speed
      const dirx = vx / (speed || 1), diry = vy / (speed || 1);
      const n = BUDGET_PARTICLES;
      for (let i = 0; i < n; i++) {
        const off = (i / n - 0.5) * 120;
        // perpendicular offset
        const px = gx - diry * off - dirx * 30;
        const py = gy + dirx * off - diry * 30;
        const len = 40 + (i % 3) * 22;
        speedLines.moveTo(px, py).lineTo(px - dirx * len, py - diry * len).stroke({ width: 1.5, color: 0xcfe6ff, alpha: alpha * 0.4 });
      }
    }

    // ---- bursts (grab / release / death sparks) ----
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        burstC.removeChild(b.g);
        b.g.destroy();
        bursts.splice(i, 1);
        continue;
      }
      b.vy += G * 0.4 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const f = 1 - b.life / b.maxLife;
      b.g.position.set(b.x, b.y);
      b.g.alpha = f;
      b.g.scale.set(0.4 + f * 0.8);
    }

    onEvent({ t: "hud", distance: Math.round(maxReach / PPM), chain, attached: !!attached });
  }

  app.ticker.add((tk: PixiNS.Ticker) => step(Math.min(0.04, tk.deltaMS / 1000)));
  app.ticker.stop();

  const api: GameApi = {
    async start() {
      if (running) return;
      over = false;
      dead = 0;
      for (const a of anchors) {
        anchorsC.removeChild(a.g);
        anchorsC.removeChild(a.ring);
        a.g.destroy();
        a.ring.destroy();
      }
      anchors.length = 0;
      trailPts.length = 0;
      for (const b of bursts) {
        burstC.removeChild(b.g);
        b.g.destroy();
      }
      bursts.length = 0;
      chain = 0;
      maxReach = 0;
      camX = 0;
      camY = 0;
      shake = 0;
      flash = 0;
      lean = 0;
      lastAnchorX = 0;
      // seed the first anchors and hang Gloam under the first one, already moving
      addAnchor(VW * 0.34, VH * 0.3);
      ensureAnchors();
      attached = anchors[0];
      gx = anchors[0].x;
      gy = anchors[0].y + 150;
      ropeLen = 150;
      vx = 320;
      vy = 0;
      hold = true;
      running = true;
      app.ticker.start();
    },
    setHold(down: boolean) {
      if (!running || over) return;
      if (down && !hold) {
        hold = true;
        grab();
      } else if (!down && hold) {
        hold = false;
        release(); // release: fly off on momentum
      }
    },
    destroy() {
      running = false;
      app.renderer.off("resize", layout);
      app.destroy(true, { children: true });
    },
  };
  return api;
}
