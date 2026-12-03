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
  const shadowTex = glowTexture(PIXI, 128, "18,12,28", 0.5);
  const rimTex = glowTexture(PIXI, 150, "92,78,140", 0.62);
  const sparkTex = glowTexture(PIXI, 26, "255,246,216", 0.5);

  // ---- valley backdrop (static, dim, far below the light) ----
  const bgUrl = "/art/senior/valley-1-dark.webp";
  await PIXI.Assets.load(bgUrl).catch(() => {});
  const bg = PIXI.Sprite.from(bgUrl);
  bg.anchor.set(0.5);
  bg.alpha = 0.5;

  // ---- layers ----
  const world = new PIXI.Container();
  const obstacleLayer = new PIXI.Container();
  const lightFx = new PIXI.Container(); // bloom: trail, motes, gloam, sparks
  world.addChild(bg, obstacleLayer, lightFx);
  app.stage.addChild(world);
  if (budget.bloom) lightFx.filters = [new filters.AdvancedBloomFilter({ threshold: 0.22, bloomScale: 1.3, blur: 9, quality: budget.tier === "high" ? 5 : 4 })];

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
  }
  layout();
  app.renderer.on("resize", layout);

  // ---- state ----
  const obstacles: Obstacle[] = [];
  const motes: Mote[] = [];
  const sparks: Spark[] = [];
  const trail: { x: number; y: number }[] = [];
  let gloamX = VW / 2;
  let gloamVX = 0;
  let steerKey = 0; // from keyboard
  let steerTouch = 0; // from touch
  let running = false;
  let over = false;

  let speed = 420; // px/s downward scroll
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

  const obPool: Obstacle[] = [];
  const motePool: Mote[] = [];

  function spawnObstacle() {
    const r = 24 + Math.random() * 40;
    const x = MARGIN + r + Math.random() * (VW - 2 * MARGIN - 2 * r);
    let o = obPool.pop();
    if (!o) {
      const s = new PIXI.Sprite(shadowTex);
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
    const sc = (r * 2) / 128;
    o.s.scale.set(sc * 1.3);
    o.rim.scale.set((r * 2) / 150 * 1.5);
    obstacles.push(o);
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

  function addSpark(x: number, y: number, tint: number) {
    const n = Math.round(6 * budget.particles);
    for (let i = 0; i < n; i++) {
      const s = new PIXI.Sprite(sparkTex);
      s.anchor.set(0.5);
      s.tint = tint;
      lightFx.addChild(s);
      const a = Math.random() * Math.PI * 2;
      const sp = 80 + Math.random() * 160;
      sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5, s });
    }
  }

  function endRun() {
    if (over) return;
    over = true;
    running = false;
    sfx.strike();
    sfx.miss();
    onEvent({ t: "over", distance: Math.round(distance), score: Math.round(score) });
  }

  function step(dt: number) {
    if (!running || over) return;

    // difficulty ramp with distance
    const ramp = 1 + Math.min(1.4, distance / 2200);
    const targetSpeed = 420 * ramp * (1 + flow * 0.5);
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

    // flow decays; glow slowly regenerates
    flow = clamp(flow - dt * 0.14, 0, 1);
    glow = clamp(glow + dt * 0.012, 0, 1);
    if (invuln > 0) invuln -= dt;

    // distance + score
    distance += (speed * dt) / PPM;
    score += dt * (10 + flow * 40);

    // spawn obstacles + motes (rate scales with speed)
    spawnAcc += dt;
    const obEvery = clamp(0.62 - distance / 6000, 0.26, 0.62);
    if (spawnAcc >= obEvery) {
      spawnAcc = 0;
      spawnObstacle();
      if (Math.random() < 0.35) spawnObstacle();
    }
    moteAcc += dt;
    if (moteAcc >= 0.5) {
      moteAcc = 0;
      if (Math.random() < 0.8) spawnMote();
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
      if (!o.passed) {
        if (dist < hitR) {
          // crash
          if (invuln <= 0) {
            glow = clamp(glow - 0.34, 0, 1);
            flow = 0;
            combo = 0;
            invuln = 0.75;
            shake = 16;
            gloamVX = -Math.sign(dx || 1) * 460;
            addSpark(gloamX, GLOAM_Y, 0x8a6bd0);
            o.passed = true;
            if (glow <= 0) {
              endRun();
              return;
            }
          }
        } else if (Math.abs(dy) < o.r && dist < hitR + 34) {
          // near-miss: skimmed its edge as it passed Gloam's line
          o.passed = true;
          combo++;
          flow = clamp(flow + 0.09, 0, 1);
          glow = clamp(glow + 0.012, 0, 1);
          score += 15 + combo * 2;
          shake = Math.max(shake, 3);
          addSpark(o.x - Math.sign(dx) * o.r, GLOAM_Y, 0xffe6a8);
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
      sp.s.alpha = clamp(sp.life / 0.5, 0, 1);
      if (sp.life <= 0) {
        lightFx.removeChild(sp.s);
        sp.s.destroy();
        sparks.splice(i, 1);
      }
    }

    // ---- draw ----
    // Gloam bank + glow with flow
    gloamC.position.set(gloamX, GLOAM_Y);
    gloamC.rotation = clamp(gloamVX / 2600, -0.3, 0.3);
    gloamC.alpha = invuln > 0 ? 0.5 + Math.sin(invuln * 40) * 0.3 : 1;
    const lanternScale = 1 + flow * 0.5 + glow * 0.1;
    lantern.scale.set(lanternScale);

    // ribbon of light through the trail, tapering + warming with flow
    ribbon.clear();
    const warm = Math.round(flow * 255);
    const col = (255 << 16) | ((210 + Math.round(flow * 40)) << 8) | (122 + Math.round((1 - flow) * 80));
    for (let i = 0; i < trail.length - 1; i++) {
      const a = trail[i];
      const b = trail[i + 1];
      const f = 1 - i / trail.length;
      ribbon.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: 16 * f + 2, color: col, alpha: f * (0.5 + flow * 0.4), cap: "round" });
    }
    void warm;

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
      trail.length = 0;
      obstacleLayer.removeChildren();
      gloamX = VW / 2;
      gloamVX = 0;
      speed = 420;
      distance = 0;
      score = 0;
      glow = 1;
      flow = 0;
      combo = 0;
      invuln = 0;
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
