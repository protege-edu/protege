// Tether engine: a grapple-swing. Hold to catch a beam of light on the nearest anchor and swing on it like a
// rigid pendulum; release to fly off on your momentum and catch the next anchor. Chain swings across the night
// valley for distance. Fall into the dark below and the run ends. Momentum is the whole game. Pixi + bloom.

import type * as PixiNS from "pixi.js";
import { deviceBudget } from "@/lib/perf/device";
import { glowTexture } from "../engine/textures";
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
const G = 1500; // gravity px/s^2
const ATTACH_RANGE = 460;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

interface Anchor {
  x: number;
  y: number;
  g: PixiNS.Sprite;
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
  lightFx.addChild(trail, rope);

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
    const rng = mulberry(7);
    for (let i = 0; i < Math.round(130 * Math.max(0.4, budget.particles)); i++) {
      starG.circle(rng() * VW, rng() * VH * 0.7, 0.5 + rng() * 1.3).fill({ color: 0xcbd8ff, alpha: 0.2 + rng() * 0.5 });
    }
  }
  layout();
  app.renderer.on("resize", layout);

  // ---- state ----
  const anchors: Anchor[] = [];
  const trailPts: { x: number; y: number }[] = [];
  let gx = 0, gy = 0, vx = 0, vy = 0;
  let attached: Anchor | null = null;
  let ropeLen = 0;
  let hold = false;
  let running = false;
  let over = false;
  let camX = 0;
  let chain = 0;
  let maxReach = 0; // furthest x reached (distance)
  let lastAnchorX = 0;
  const rng = mulberry(12345);

  function addAnchor(x: number, y: number) {
    const g = new PIXI.Sprite(anchorTex);
    g.anchor.set(0.5);
    g.position.set(x, y);
    g.scale.set(0.8);
    anchorsC.addChild(g);
    anchors.push({ x, y, g });
    lastAnchorX = x;
  }

  function ensureAnchors() {
    // keep anchors populated up to camX + 2 screens ahead
    while (lastAnchorX < camX + VW * 2) {
      const gap = 220 + rng() * 160;
      const y = (0.14 + rng() * 0.34) * VH;
      addAnchor(lastAnchorX + gap, y);
    }
    // cull far behind
    while (anchors.length && anchors[0].x < camX - VW) {
      const a = anchors.shift()!;
      if (a === attached) attached = null;
      anchorsC.removeChild(a.g);
      a.g.destroy();
    }
  }

  function grab() {
    // nearest anchor within range (prefer ahead)
    let best: Anchor | null = null;
    let bestD = ATTACH_RANGE;
    for (const a of anchors) {
      const d = Math.hypot(a.x - gx, a.y - gy);
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
    if (best) {
      attached = best;
      ropeLen = Math.max(60, Math.hypot(best.x - gx, best.y - gy));
      chain++;
      onEvent({ t: "grab", chain });
      sfx.flare();
    }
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
    vx = clamp(vx, -1700, 1700);
    vy = clamp(vy, -1700, 1700);

    maxReach = Math.max(maxReach, gx);
    camX = gx - VW * 0.34;
    ensureAnchors();

    // fell into the dark
    if (gy > VH + 80) {
      endRun();
      return;
    }

    // ---- draw ----
    world.position.set(-camX, 0);
    far.position.set(VW / 2 - camX * 0.04 % VW, VH + 6);
    near.position.set(VW / 2 - camX * 0.08 % VW, VH + 6);
    starG.position.set(-camX * 0.15 % VW, 0);

    gloamC.position.set(gx, gy);
    gloamC.rotation = Math.atan2(vy, vx) * 0.25;
    gLant.scale.set(1 + Math.min(0.4, chain * 0.02));

    for (const a of anchors) {
      a.g.scale.set(a === attached ? 1.15 : 0.8);
      a.g.alpha = a === attached ? 1 : 0.6;
    }

    rope.clear();
    if (attached) {
      rope.moveTo(attached.x, attached.y).lineTo(gx, gy).stroke({ width: 3, color: 0xbfe3ff, alpha: 0.9 });
    }

    // light trail (motion — off under reduced motion)
    trail.clear();
    if (!reduced) {
      trailPts.unshift({ x: gx, y: gy });
      if (trailPts.length > 26) trailPts.length = 26;
      for (let i = 0; i < trailPts.length - 1; i++) {
        const a = trailPts[i], b = trailPts[i + 1];
        const f = 1 - i / trailPts.length;
        trail.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: 10 * f + 1, color: 0xffe6a8, alpha: f * 0.5, cap: "round" });
      }
    }

    onEvent({ t: "hud", distance: Math.round(maxReach / PPM), chain, attached: !!attached });
  }

  app.ticker.add((tk: PixiNS.Ticker) => step(Math.min(0.04, tk.deltaMS / 1000)));
  app.ticker.stop();

  const api: GameApi = {
    async start() {
      if (running) return;
      over = false;
      for (const a of anchors) {
        anchorsC.removeChild(a.g);
        a.g.destroy();
      }
      anchors.length = 0;
      trailPts.length = 0;
      chain = 0;
      maxReach = 0;
      camX = 0;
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
        attached = null; // release: fly off on momentum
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
