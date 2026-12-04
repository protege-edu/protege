// Spire engine: a one-tap tower stacker. A slab of light slides across the top of your spire; tap to drop it.
// Whatever hangs past the slab below is sliced away and falls; the overlap becomes your new, narrower slab.
// Land it dead-centre (a "perfect") and the slab keeps its width — even grows back — and your streak climbs.
// Miss entirely and the spire tops out. Gloam rides the summit as it pierces the night. GPU via Pixi + bloom.

import type * as PixiNS from "pixi.js";
import { deviceBudget } from "@/lib/perf/device";
import { glowTexture, ringTexture } from "../engine/textures";
import * as sfx from "@/components/codex/sound";

export type HudEvent =
  | { t: "hud"; height: number; score: number; combo: number; perfect: boolean }
  | { t: "over"; height: number; score: number };

export interface GameInit {
  host: HTMLElement;
  reduced: boolean;
  onEvent: (e: HudEvent) => void;
}
export interface GameApi {
  start(): Promise<void>;
  drop(): void;
  destroy(): void;
}

const BH = 34; // block height
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function hslToHex(h: number, s: number, l: number): number {
  s /= 100;
  l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const to = (x: number) => Math.round(x * 255);
  return (to(f(0)) << 16) | (to(f(8)) << 8) | to(f(4));
}
// Colour climbs the hue wheel AND gets more vivid with height: saturation + lightness both rise, so a tall
// spire reads as brighter, more jewel-like light the higher you go (juice: "the tower gets more vivid").
const blockColor = (row: number) => {
  const sat = clamp(58 + row * 0.9, 58, 92);
  const lig = clamp(64 + row * 0.35, 64, 78);
  return hslToHex((205 + row * 11) % 360, sat, lig);
};

interface Block {
  x: number;
  w: number;
  row: number;
  g: PixiNS.Graphics;
}
interface Sliver {
  g: PixiNS.Graphics;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  life: number;
  maxLife: number;
}
// a bright additive mote flung from a perfect/slice
interface Spark {
  s: PixiNS.Sprite;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  scale: number;
}
// an expanding shockwave ring at a perfect
interface Wave {
  s: PixiNS.Sprite;
  life: number;
  maxLife: number;
  grow: number;
}

export async function makeGame(init: GameInit): Promise<GameApi> {
  const { host, reduced, onEvent } = init;
  const budget = deviceBudget();
  const pMul = budget.particles; // 0..1 particle scale from the device budget

  const PIXI = (await import("pixi.js")) as typeof PixiNS;
  await import("pixi.js/unsafe-eval");
  const filters = (await import("pixi-filters")) as unknown as {
    AdvancedBloomFilter: new (o: Record<string, unknown>) => PixiNS.Filter;
  };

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

  const gloamTex = glowTexture(PIXI, 90, "127,168,216", 0.44);
  const lanternTex = glowTexture(PIXI, 90, "255,210,122", 0.3);
  const sparkTex = glowTexture(PIXI, 28, "255,246,216", 0.5);
  const ringTex = ringTexture(PIXI, 256, "255,236,190");
  await PIXI.Assets.load("/art/arcade/gloam.webp").catch(() => {});
  const gloamPaintTex = PIXI.Texture.from("/art/arcade/gloam.webp");

  // valley + stars live in the world so they recede as the spire climbs
  const bgUrl = "/art/senior/valley-1-dark.webp";
  await PIXI.Assets.load(bgUrl).catch(() => {});
  const valley = PIXI.Sprite.from(bgUrl);
  valley.anchor.set(0.5, 1);
  valley.alpha = 0.5;

  const world = new PIXI.Container();
  const stars = new PIXI.Container();
  const tower = new PIXI.Container(); // bloom target: blocks, slivers, gloam
  const fx = new PIXI.Container(); // additive sparks + rings (bloom target too)
  fx.blendMode = "add";
  world.addChild(stars, tower, fx);
  app.stage.addChild(valley); // fixed distant horizon at the screen bottom (not in the scrolling world)
  app.stage.addChild(world);
  if (budget.bloom) tower.filters = [new filters.AdvancedBloomFilter({ threshold: 0.3, bloomScale: 1.1, blur: 7, quality: budget.tier === "high" ? 5 : 4 })];

  // Gloam riding the summit
  const gloamC = new PIXI.Container();
  const gGlow = new PIXI.Sprite(gloamTex);
  gGlow.anchor.set(0.5);
  gGlow.scale.set(0.7);
  const gLant = new PIXI.Sprite(lanternTex);
  gLant.anchor.set(0.5);
  gLant.position.set(0, -14);
  gLant.scale.set(0.7);
  // the hand-painted Gloam rides the summit (facing the camera), lit by the glow + lantern behind it
  const gPaint = new PIXI.Sprite(gloamPaintTex);
  gPaint.anchor.set(0.5, 0.56); // body centre sits below the image centre (its lantern is up top)
  gPaint.scale.set(56 / (gloamPaintTex.height || 609));
  gloamC.addChild(gGlow, gLant, gPaint);
  tower.addChild(gloamC);

  // starfield in world (above)
  const starG = new PIXI.Graphics();
  stars.addChild(starG);

  let VW = app.screen.width;
  let VH = app.screen.height;
  let ACTIVE_Y = 0;
  let baseW = 0;
  function layout() {
    VW = app.screen.width;
    VH = app.screen.height;
    ACTIVE_Y = Math.round(VH * 0.4);
    baseW = Math.round(clamp(VW * 0.42, 150, 340));
    if (valley.texture && valley.texture.width > 2) {
      const sc = Math.max((VW * 1.3) / valley.texture.width, 1);
      valley.scale.set(sc);
    }
    valley.position.set(VW / 2, VH + 10); // a distant horizon pinned to the screen bottom
    // stars across a tall strip above the base
    starG.clear();
    const rng = mulberry(42);
    for (let i = 0; i < Math.round(160 * Math.max(0.4, budget.particles)); i++) {
      const x = rng() * VW;
      const y = -rng() * 4000;
      starG.circle(x, y, 0.5 + rng() * 1.4).fill({ color: 0xcbd8ff, alpha: 0.2 + rng() * 0.5 });
    }
  }
  function mulberry(seed: number) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  layout();
  app.renderer.on("resize", layout);

  // world Y of a given row (row 0 = base at 0; up is negative)
  const rowY = (row: number) => -row * BH;

  const stack: Block[] = [];
  const slivers: Sliver[] = [];
  const sparks: Spark[] = [];
  const waves: Wave[] = [];
  let active: { x: number; w: number; row: number; dir: number } | null = null;
  const activeG = new PIXI.Graphics();
  tower.addChild(activeG);

  let running = false;
  let over = false;
  let speed = 210;
  let score = 0;
  let combo = 0;
  let camY = 0;
  // juice state (all gated behind !reduced where it moves the camera / flashes)
  let shake = 0; // decaying screen-shake magnitude (px)
  let punch = 0; // decaying camera "punch" that nudges the world down a touch on a perfect
  let edgeFlash = 0; // 0..1, briefly brightens the just-placed block's rim on a perfect
  let edgeFlashRow = -1;
  let toppling = false; // the end-of-run collapse is playing
  let toppleT = 0;

  function makeBlockG(x: number, w: number, row: number): PixiNS.Graphics {
    const g = new PIXI.Graphics();
    g.roundRect(-w / 2, -BH / 2 + 2, w, BH - 4, 7).fill({ color: blockColor(row) });
    g.position.set(x, rowY(row));
    tower.addChildAt(g, 0); // under gloam/active
    return g;
  }

  function spawnActive() {
    if (!stack.length) return;
    const top = stack[stack.length - 1];
    const row = top.row + 1;
    const fromLeft = row % 2 === 0;
    active = { x: fromLeft ? top.w / 2 : VW - top.w / 2, w: top.w, row, dir: fromLeft ? 1 : -1 };
  }

  function addSliver(x: number, w: number, row: number) {
    if (w < 2) return;
    const g = new PIXI.Graphics();
    g.roundRect(-w / 2, -BH / 2 + 2, w, BH - 4, 6).fill({ color: blockColor(row), alpha: 0.92 });
    g.position.set(x, rowY(row));
    tower.addChildAt(g, 0);
    const outward = x > VW / 2 ? 1 : -1;
    // tumble harder: more outward throw, a little upward pop, faster spin, so a sliced overhang really cartwheels off
    slivers.push({
      g,
      vx: outward * (90 + Math.random() * 120),
      vy: -60 - Math.random() * 90,
      rot: Math.random() * Math.PI,
      spin: outward * (3 + Math.random() * 5),
      life: 1.5,
      maxLife: 1.5,
    });
  }

  // a burst of additive motes at a world point; count scales with the streak and the device budget
  function burstSparks(wx: number, wy: number, n: number, spread: number, up: number) {
    const count = Math.round(n * pMul);
    for (let i = 0; i < count; i++) {
      const s = new PIXI.Sprite(sparkTex);
      s.anchor.set(0.5);
      s.position.set(wx + (Math.random() - 0.5) * 8, wy + (Math.random() - 0.5) * 8);
      const sc = 0.4 + Math.random() * 0.6;
      s.scale.set(sc);
      fx.addChild(s);
      const ang = Math.random() * Math.PI * 2;
      const sp = spread * (0.4 + Math.random() * 0.8);
      sparks.push({
        s,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - up,
        life: 0.5 + Math.random() * 0.4,
        maxLife: 0.9,
        scale: sc,
      });
    }
  }

  function addWave(wx: number, wy: number, grow: number) {
    if (!pMul) return;
    const s = new PIXI.Sprite(ringTex);
    s.anchor.set(0.5);
    s.position.set(wx, wy);
    s.scale.set(0.1);
    s.alpha = 0.9;
    fx.addChild(s);
    waves.push({ s, life: 0.5, maxLife: 0.5, grow });
  }

  function endRun() {
    if (over) return;
    over = true;
    running = false;
    sfx.strike();
    if (!reduced) {
      sfx.flare(); // low whoosh + 110Hz tone = a heavy collapse "thud"
      shake = Math.min(26, 10 + stack.length * 0.5);
      toppling = true;
      toppleT = 0;
    }
    const height = Math.max(0, stack.length - 1);
    onEvent({ t: "over", height, score: Math.round(score) });
  }

  function drop() {
    if (!running || over || !active) return;
    const below = stack[stack.length - 1];
    const aL = active.x - active.w / 2;
    const aR = active.x + active.w / 2;
    const bL = below.x - below.w / 2;
    const bR = below.x + below.w / 2;
    const left = Math.max(aL, bL);
    const right = Math.min(aR, bR);
    const overlap = right - left;
    if (overlap <= 1) {
      // whole slab misses — it topples off
      addSliver(active.x, active.w, active.row);
      endRun();
      return;
    }
    // Perfect window scales gently with slab width: a wide early slab is a touch more forgiving (fair to a new
    // player), a narrow slab demands real precision. Always >= 5px and capped so it never feels like a gimme.
    const perfWin = clamp(active.w * 0.045, 5, 11);
    const off = Math.abs(active.x - below.x);
    const perfect = off < perfWin;
    let newX: number;
    let newW: number;
    const placeWX = active.x;
    const placeWY = rowY(active.row);
    if (perfect) {
      newX = below.x;
      // regrow a little so a clean streak slowly earns its width back, but never past the base
      newW = Math.min(below.w + 10, baseW);
      combo++;
      score += 60 + combo * 12;
      sfx.ding(Math.min(12, combo)); // pitch already climbs a semitone per streak step
      sfx.lock();
      // JUICE: edge snap-flash, camera punch, shockwave + a burst that GROWS with the streak
      edgeFlash = 1;
      edgeFlashRow = active.row;
      if (!reduced) {
        punch = Math.min(10, 4 + combo * 0.8);
        addWave(placeWX, placeWY, 2.0 + Math.min(2.5, combo * 0.25));
        burstSparks(placeWX, placeWY, 8 + Math.min(26, combo * 3), 120 + Math.min(180, combo * 20), 40 + Math.min(120, combo * 12));
      }
    } else {
      combo = 0;
      newX = (left + right) / 2;
      newW = overlap;
      // the sliced overhang(s) fall away
      if (aL < bL) addSliver((aL + Math.min(aR, bL)) / 2, bL - aL, active.row);
      if (aR > bR) addSliver((Math.max(aL, bR) + aR) / 2, aR - bR, active.row);
      score += 100;
      sfx.strike();
      // JUICE: a crisp little spark line at the cut edge so a near-miss slice reads clearly
      if (!reduced) {
        const cutX = aL < bL ? bL : bR;
        burstSparks(cutX, placeWY, 5, 90, 10);
        shake = Math.min(6, shake + 2 + off * 0.01);
      }
    }
    const g = makeBlockG(newX, newW, active.row);
    stack.push({ x: newX, w: newW, row: active.row, g });
    // Speed ramp: gentler than before early on (a new player gets a few slow, readable slabs: ~217/224 for the
    // first drops vs 251 before), then steepens via a small quadratic so a tall run gets genuinely tense. Same
    // 600 cap as the old 620, reached around height ~30 — tense but still readable.
    speed = Math.min(600, 210 + stack.length * 6 + stack.length * stack.length * 0.35);
    const height = stack.length - 1;
    onEvent({ t: "hud", height, score: Math.round(score), combo, perfect });
    spawnActive();
  }

  function step(dt: number) {
    const now = performance.now();
    // active slide
    if (running && !over && active) {
      active.x += active.dir * speed * dt;
      const half = active.w / 2;
      if (active.x < half) {
        active.x = half;
        active.dir = 1;
      } else if (active.x > VW - half) {
        active.x = VW - half;
        active.dir = -1;
      }
      activeG.clear();
      activeG.roundRect(-active.w / 2, -BH / 2 + 2, active.w, BH - 4, 7).fill({ color: blockColor(active.row) });
      activeG.position.set(active.x, rowY(active.row));
      activeG.visible = true;
    } else {
      activeG.visible = false;
    }

    // decay the juice accumulators
    punch = lerp(punch, 0, 1 - Math.exp(-dt / 0.09));
    shake = lerp(shake, 0, 1 - Math.exp(-dt / 0.12));
    if (edgeFlash > 0) edgeFlash = Math.max(0, edgeFlash - dt / 0.28);

    // edge snap-flash: brighten the just-placed block's rim for a beat (a satisfying "lock" at the slab edges)
    if (edgeFlashRow >= 0) {
      const b = stack.find((bl) => bl.row === edgeFlashRow);
      if (b) {
        b.g.clear();
        b.g.roundRect(-b.w / 2, -BH / 2 + 2, b.w, BH - 4, 7).fill({ color: blockColor(b.row) });
        if (edgeFlash > 0) b.g.roundRect(-b.w / 2, -BH / 2 + 2, b.w, BH - 4, 7).stroke({ color: 0xfff2cc, width: 2.5, alpha: edgeFlash * 0.9 });
        if (edgeFlash <= 0) edgeFlashRow = -1;
      } else {
        edgeFlashRow = -1;
      }
    }

    // camera follows the top (active row, or last placed on game over)
    const focusRow = active ? active.row : stack.length - 1;
    const targetCam = ACTIVE_Y + focusRow * BH;
    camY = lerp(camY, targetCam, 1 - Math.exp(-dt / 0.14));
    // apply punch (settle down a touch on a perfect) + shake, both gated by !reduced via the accumulators
    let ox = 0;
    let oy = punch;
    if (shake > 0.2 && !reduced) {
      ox = (Math.random() - 0.5) * shake;
      oy += (Math.random() - 0.5) * shake;
    }
    world.position.set(ox, camY + oy);

    // the end-of-run collapse: the whole stack wobbles and slumps so a loss feels like a real topple
    if (toppling && !reduced) {
      toppleT += dt;
      const lean = Math.min(1, toppleT / 1.1);
      for (const b of stack) {
        const d = (stack.length - 1 - b.row) + 1; // higher blocks swing more
        const sway = Math.sin(now / 90 + b.row * 0.6) * lean * Math.min(10, d * 1.4);
        b.g.rotation = lean * 0.04 * d * (b.row % 2 ? 1 : -1);
        b.g.position.set(b.x + sway, rowY(b.row) + lean * lean * d * 2.2);
      }
    }

    // gloam rides the summit
    const topRow = stack.length ? stack[stack.length - 1] : null;
    if (topRow) {
      const gx = active ? active.x : topRow.x;
      const bob = reduced ? 0 : Math.abs(Math.sin(now / 500)) * 3;
      gloamC.position.set(gx, rowY(active ? active.row : topRow.row) - BH / 2 - 16 - bob);
      // the lantern flares brighter with the streak (gold = understanding; here it reads as "on a roll")
      gLant.scale.set(0.7 + Math.min(0.5, combo * 0.035) + edgeFlash * 0.2);
      if (toppling && !reduced) gloamC.y += Math.min(1, toppleT / 1.1) * 6;
    }

    // slivers fall + tumble
    for (let i = slivers.length - 1; i >= 0; i--) {
      const s = slivers[i];
      s.life -= dt;
      s.vy += 1000 * dt;
      s.g.x += s.vx * dt;
      s.g.y += s.vy * dt;
      s.g.rotation += s.spin * dt;
      s.g.alpha = clamp(s.life / s.maxLife, 0, 1);
      if (s.life <= 0) {
        tower.removeChild(s.g);
        s.g.destroy();
        slivers.splice(i, 1);
      }
    }

    // sparks drift + fade
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.life -= dt;
      p.vy += 260 * dt;
      p.vx *= 0.94;
      p.s.x += p.vx * dt;
      p.s.y += p.vy * dt;
      const k = clamp(p.life / p.maxLife, 0, 1);
      p.s.alpha = k;
      p.s.scale.set(p.scale * (0.3 + k * 0.9));
      if (p.life <= 0) {
        fx.removeChild(p.s);
        p.s.destroy();
        sparks.splice(i, 1);
      }
    }

    // shockwave rings expand + fade
    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i];
      w.life -= dt;
      const k = clamp(w.life / w.maxLife, 0, 1);
      w.s.scale.set(lerp(w.grow, 0.1, k) * 0.6 + 0.1);
      w.s.alpha = k * 0.8;
      if (w.life <= 0) {
        fx.removeChild(w.s);
        w.s.destroy();
        waves.splice(i, 1);
      }
    }
  }

  app.ticker.add((tk: PixiNS.Ticker) => step(Math.min(0.05, tk.deltaMS / 1000)));
  app.ticker.stop();

  function onKey(e: KeyboardEvent) {
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      drop();
    }
  }
  function onDown() {
    drop();
  }
  window.addEventListener("keydown", onKey);
  app.canvas.addEventListener("pointerdown", onDown);

  const api: GameApi = {
    async start() {
      if (running) return;
      over = false;
      // clear any previous
      for (const b of stack) {
        tower.removeChild(b.g);
        b.g.destroy();
      }
      stack.length = 0;
      for (const s of slivers) {
        tower.removeChild(s.g);
        s.g.destroy();
      }
      slivers.length = 0;
      for (const p of sparks) {
        fx.removeChild(p.s);
        p.s.destroy();
      }
      sparks.length = 0;
      for (const w of waves) {
        fx.removeChild(w.s);
        w.s.destroy();
      }
      waves.length = 0;
      score = 0;
      combo = 0;
      speed = 210;
      shake = 0;
      punch = 0;
      edgeFlash = 0;
      edgeFlashRow = -1;
      toppling = false;
      toppleT = 0;
      // base block
      const g = makeBlockG(VW / 2, baseW, 0);
      stack.push({ x: VW / 2, w: baseW, row: 0, g });
      camY = ACTIVE_Y;
      spawnActive();
      running = true;
      app.ticker.start();
    },
    drop() {
      drop();
    },
    destroy() {
      running = false;
      window.removeEventListener("keydown", onKey);
      app.canvas.removeEventListener("pointerdown", onDown);
      app.renderer.off("resize", layout);
      app.destroy(true, { children: true });
    },
  };
  return api;
}
