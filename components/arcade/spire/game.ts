// Spire engine: a one-tap tower stacker. A slab of light slides across the top of your spire; tap to drop it.
// Whatever hangs past the slab below is sliced away and falls; the overlap becomes your new, narrower slab.
// Land it dead-centre (a "perfect") and the slab keeps its width — even grows back — and your streak climbs.
// Miss entirely and the spire tops out. Gloam rides the summit as it pierces the night. GPU via Pixi + bloom.

import type * as PixiNS from "pixi.js";
import { deviceBudget } from "@/lib/perf/device";
import { glowTexture } from "../engine/textures";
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
const blockColor = (row: number) => hslToHex((205 + row * 11) % 360, 58, 64);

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
  life: number;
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
    background: 0x070912,
    antialias: true,
    resolution: Math.min(window.devicePixelRatio || 1, budget.resolution),
    autoDensity: true,
    preference: "webgl",
  });
  host.appendChild(app.canvas);

  const gloamTex = glowTexture(PIXI, 90, "127,168,216", 0.44);
  const lanternTex = glowTexture(PIXI, 90, "255,210,122", 0.3);

  // valley + stars live in the world so they recede as the spire climbs
  const bgUrl = "/art/senior/valley-1-dark.webp";
  await PIXI.Assets.load(bgUrl).catch(() => {});
  const valley = PIXI.Sprite.from(bgUrl);
  valley.anchor.set(0.5, 1);
  valley.alpha = 0.5;

  const world = new PIXI.Container();
  const stars = new PIXI.Container();
  const tower = new PIXI.Container(); // bloom target: blocks, slivers, gloam
  world.addChild(stars, tower);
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
  const gBody = new PIXI.Graphics();
  gBody.circle(0, 0, 13).fill({ color: 0x1b1630 }).circle(0, 0, 13).stroke({ color: 0x6f8fd8, width: 1.6, alpha: 0.7 });
  const gEyes = new PIXI.Graphics();
  gEyes.ellipse(-4.5, -1, 1.7, 2).fill({ color: 0xeaf2ff }).ellipse(4.5, -1, 1.7, 2).fill({ color: 0xeaf2ff });
  gloamC.addChild(gLant, gGlow, gBody, gEyes);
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
  let active: { x: number; w: number; row: number; dir: number } | null = null;
  const activeG = new PIXI.Graphics();
  tower.addChild(activeG);

  let running = false;
  let over = false;
  let speed = 240;
  let score = 0;
  let combo = 0;
  let camY = 0;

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
    g.roundRect(-w / 2, -BH / 2 + 2, w, BH - 4, 6).fill({ color: blockColor(row), alpha: 0.9 });
    g.position.set(x, rowY(row));
    tower.addChildAt(g, 0);
    slivers.push({ g, vx: (x > VW / 2 ? 1 : -1) * (40 + Math.random() * 60), vy: -20, rot: (Math.random() - 0.5) * 4, life: 1.2 });
  }

  function endRun() {
    if (over) return;
    over = true;
    running = false;
    sfx.strike();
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
    const perfect = Math.abs(active.x - below.x) < 5;
    let newX: number;
    let newW: number;
    if (perfect) {
      newX = below.x;
      newW = Math.min(below.w + 8, baseW);
      combo++;
      score += 60 + combo * 12;
      sfx.ding(Math.min(12, combo));
      sfx.lock();
    } else {
      combo = 0;
      newX = (left + right) / 2;
      newW = overlap;
      // the sliced overhang(s) fall away
      if (aL < bL) addSliver((aL + Math.min(aR, bL)) / 2, bL - aL, active.row);
      if (aR > bR) addSliver((Math.max(aL, bR) + aR) / 2, aR - bR, active.row);
      score += 100;
      sfx.strike();
    }
    const g = makeBlockG(newX, newW, active.row);
    stack.push({ x: newX, w: newW, row: active.row, g });
    speed = Math.min(620, 240 + stack.length * 11);
    const height = stack.length - 1;
    onEvent({ t: "hud", height, score: Math.round(score), combo, perfect });
    spawnActive();
  }

  function step(dt: number) {
    if (!running || over) {
      // let slivers keep falling after game over
    }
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

    // camera follows the top (active row, or last placed on game over)
    const focusRow = active ? active.row : stack.length - 1;
    const targetCam = ACTIVE_Y + focusRow * BH;
    camY = lerp(camY, targetCam, 1 - Math.exp(-dt / 0.14));
    world.position.set(0, camY);
    gBody.rotation = 0;

    // gloam rides the summit
    const topRow = stack.length ? stack[stack.length - 1] : null;
    if (topRow) {
      const gx = active ? active.x : topRow.x;
      gloamC.position.set(gx, rowY(active ? active.row : topRow.row) - BH / 2 - 16 - (reduced ? 0 : Math.abs(Math.sin(performance.now() / 500)) * 3));
      gLant.scale.set(0.7 + Math.min(0.4, combo * 0.03));
    }

    // slivers fall
    for (let i = slivers.length - 1; i >= 0; i--) {
      const s = slivers[i];
      s.life -= dt;
      s.vy += 900 * dt;
      s.g.x += s.vx * dt;
      s.g.y += s.vy * dt;
      s.g.rotation += s.rot * dt;
      s.g.alpha = clamp(s.life / 1.2, 0, 1);
      if (s.life <= 0) {
        tower.removeChild(s.g);
        s.g.destroy();
        slivers.splice(i, 1);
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
      score = 0;
      combo = 0;
      speed = 240;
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
