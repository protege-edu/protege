// Kindle engine: a territory-claim game (Qix / paper.io in the night valley). You start on a lit border and
// cut a trail of light into the dark interior; close the loop back onto lit ground and the area you enclosed
// is KINDLED — claimed as light, revealing the painted valley underneath. But while your trail is open you're
// exposed: a shadow that touches your trail cuts it and ends the run, and you can't cross your own line. Claim
// enemy-free regions to light up the valley. The bigger the cut, the bigger the risk. GPU via Pixi + bloom.

import type * as PixiNS from "pixi.js";
import { deviceBudget } from "@/lib/perf/device";
import { glowTexture } from "../engine/textures";
import * as sfx from "@/components/codex/sound";

export type HudEvent =
  | { t: "hud"; percent: number; enemies: number }
  | { t: "claim"; percent: number; gained: number }
  | { t: "over"; percent: number };

export interface GameInit {
  host: HTMLElement;
  reduced: boolean;
  onEvent: (e: HudEvent) => void;
}
export interface GameApi {
  start(): Promise<void>;
  setDir(dx: number, dy: number): void;
  destroy(): void;
}

const CELL = 24;
const STEP = 0.075; // seconds per cell (~13 cells/s)
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

interface Enemy {
  px: number;
  py: number;
  vx: number;
  vy: number;
  s: PixiNS.Sprite;
}

export async function makeGame(init: GameInit): Promise<GameApi> {
  const { host, onEvent } = init;
  const budget = deviceBudget();

  const PIXI = (await import("pixi.js")) as typeof PixiNS;
  await import("pixi.js/unsafe-eval");
  const filters = (await import("pixi-filters")) as unknown as { AdvancedBloomFilter: new (o: Record<string, unknown>) => PixiNS.Filter };

  const app = new PIXI.Application();
  await app.init({
    resizeTo: host,
    background: 0x06060f,
    antialias: false,
    resolution: Math.min(window.devicePixelRatio || 1, budget.resolution),
    autoDensity: true,
    preference: "webgl",
  });
  host.appendChild(app.canvas);

  const VW = app.screen.width;
  const VH = app.screen.height;
  const COLS = Math.floor(VW / CELL);
  const ROWS = Math.floor(VH / CELL);
  const N = COLS * ROWS;
  const GW = COLS * CELL;
  const GH = ROWS * CELL;
  const OX = Math.floor((VW - GW) / 2);
  const OY = Math.floor((VH - GH) / 2);
  const idx = (x: number, y: number) => y * COLS + x;
  const inb = (x: number, y: number) => x >= 0 && x < COLS && y >= 0 && y < ROWS;

  const gloamTex = glowTexture(PIXI, 70, "255,226,140", 0.4);
  const enemyTex = glowTexture(PIXI, 80, "20,12,30", 0.5);
  const enemyRim = glowTexture(PIXI, 96, "150,70,180", 0.6);

  // the painted valley, revealed where you've kindled light (via a mask of owned cells)
  const litUrl = "/art/senior/valley-0-lit.webp";
  await PIXI.Assets.load(litUrl).catch(() => {});
  const field = new PIXI.Container();
  field.position.set(OX, OY);
  const lit = PIXI.Sprite.from(litUrl);
  lit.width = GW;
  lit.height = GH;
  const claimMask = new PIXI.Graphics();
  lit.mask = claimMask;
  const edge = new PIXI.Graphics(); // faint outline of lit area
  const trailG = new PIXI.Graphics();
  const enemyLayer = new PIXI.Container();
  const lightFx = new PIXI.Container();
  field.addChild(lit, claimMask, edge, enemyLayer, trailG, lightFx);
  app.stage.addChild(field);
  if (budget.bloom) lightFx.filters = [new filters.AdvancedBloomFilter({ threshold: 0.3, bloomScale: 1.1, blur: 7, quality: budget.tier === "high" ? 5 : 4 })];

  const gloamS = new PIXI.Sprite(gloamTex);
  gloamS.anchor.set(0.5);
  gloamS.scale.set(0.6);
  lightFx.addChild(gloamS);

  // ---- state ----
  const own = new Uint8Array(N); // 0 dark, 1 lit, 2 trail
  const trail: { x: number; y: number }[] = [];
  const enemies: Enemy[] = [];
  let cx = 0, cy = 0;
  let dx = 0, dy = 0;
  let ndx = 0, ndy = 0;
  let prog = 0;
  let ownedCount = 0;
  let running = false;
  let over = false;
  let elapsed = 0;
  let enemyTimer = 0;
  let hudAcc = 0;
  const rng = (() => {
    let a = 0x2f1b >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();

  function addMaskCell(x: number, y: number) {
    claimMask.rect(x * CELL, y * CELL, CELL, CELL).fill(0xffffff);
  }

  function percent() {
    return Math.round((ownedCount / N) * 100);
  }

  function spawnEnemy() {
    const s = new PIXI.Sprite(enemyTex);
    s.anchor.set(0.5);
    const rim = new PIXI.Sprite(enemyRim);
    rim.anchor.set(0.5);
    rim.alpha = 0.4;
    s.addChild(rim);
    enemyLayer.addChild(s);
    // spawn somewhere dark near the middle
    const ex = (COLS * 0.3 + rng() * COLS * 0.4) * CELL;
    const ey = (ROWS * 0.3 + rng() * ROWS * 0.4) * CELL;
    const a = rng() * Math.PI * 2;
    const sp = 90 + rng() * 60;
    enemies.push({ px: ex, py: ey, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, s });
  }

  function enemyCellSet(): Set<number> {
    const set = new Set<number>();
    for (const e of enemies) {
      const ex = clamp(Math.floor(e.px / CELL), 0, COLS - 1);
      const ey = clamp(Math.floor(e.py / CELL), 0, ROWS - 1);
      set.add(idx(ex, ey));
    }
    return set;
  }

  function claim() {
    // trail -> owned
    for (const t of trail) {
      const i = idx(t.x, t.y);
      if (own[i] !== 1) {
        own[i] = 1;
        ownedCount++;
        addMaskCell(t.x, t.y);
      }
    }
    trail.length = 0;

    // flood-fill dark regions; claim any that contain no enemy
    const eset = enemyCellSet();
    const vis = new Uint8Array(N);
    let gained = 0;
    const stack: number[] = [];
    for (let s = 0; s < N; s++) {
      if (own[s] !== 0 || vis[s]) continue;
      // BFS this region
      const region: number[] = [];
      let hasEnemy = false;
      stack.length = 0;
      stack.push(s);
      vis[s] = 1;
      while (stack.length) {
        const p = stack.pop()!;
        region.push(p);
        if (eset.has(p)) hasEnemy = true;
        const px = p % COLS;
        const py = (p / COLS) | 0;
        if (px > 0 && own[p - 1] === 0 && !vis[p - 1]) { vis[p - 1] = 1; stack.push(p - 1); }
        if (px < COLS - 1 && own[p + 1] === 0 && !vis[p + 1]) { vis[p + 1] = 1; stack.push(p + 1); }
        if (py > 0 && own[p - COLS] === 0 && !vis[p - COLS]) { vis[p - COLS] = 1; stack.push(p - COLS); }
        if (py < ROWS - 1 && own[p + COLS] === 0 && !vis[p + COLS]) { vis[p + COLS] = 1; stack.push(p + COLS); }
      }
      if (!hasEnemy) {
        for (const p of region) {
          own[p] = 1;
          ownedCount++;
          gained++;
          addMaskCell(p % COLS, (p / COLS) | 0);
        }
      }
    }
    sfx.resolve();
    onEvent({ t: "claim", percent: percent(), gained: Math.round((gained / N) * 100) });
  }

  function die() {
    if (over) return;
    over = true;
    running = false;
    sfx.strike();
    sfx.miss();
    onEvent({ t: "over", percent: percent() });
  }

  function arrive(nx: number, ny: number) {
    const i = idx(nx, ny);
    if (own[i] === 2) {
      die();
      return;
    }
    if (own[i] === 1) {
      if (trail.length > 0) claim();
    } else {
      own[i] = 2;
      trail.push({ x: nx, y: ny });
    }
  }

  function step(dt: number) {
    if (!running || over) return;
    elapsed += dt;

    // escalate enemies
    enemyTimer += dt;
    if (enemyTimer > 22 && enemies.length < 7) {
      enemyTimer = 0;
      spawnEnemy();
    }

    // movement (cell stepping)
    if (dx !== 0 || dy !== 0) {
      prog += dt / STEP;
      let guard = 0;
      while (prog >= 1 && !over && guard++ < 8) {
        prog -= 1;
        const nx = cx + dx;
        const ny = cy + dy;
        if (!inb(nx, ny)) {
          dx = 0; dy = 0; prog = 0;
          break;
        }
        cx = nx;
        cy = ny;
        arrive(nx, ny);
        if (over) return;
        // apply queued turn (not a reversal into our own trail)
        if ((ndx !== 0 || ndy !== 0) && !(ndx === -dx && ndy === -dy)) {
          dx = ndx;
          dy = ndy;
        }
      }
    }

    const exposed = trail.length > 0;

    // enemies
    for (const e of enemies) {
      e.px += e.vx * dt;
      e.py += e.vy * dt;
      // bounce off screen bounds
      if (e.px < CELL) { e.px = CELL; e.vx = Math.abs(e.vx); }
      if (e.px > GW - CELL) { e.px = GW - CELL; e.vx = -Math.abs(e.vx); }
      if (e.py < CELL) { e.py = CELL; e.vy = Math.abs(e.vy); }
      if (e.py > GH - CELL) { e.py = GH - CELL; e.vy = -Math.abs(e.vy); }
      const ecx = clamp(Math.floor(e.px / CELL), 0, COLS - 1);
      const ecy = clamp(Math.floor(e.py / CELL), 0, ROWS - 1);
      const ei = idx(ecx, ecy);
      if (own[ei] === 1) {
        // bounce out of the light
        e.px -= e.vx * dt * 2.2;
        e.py -= e.vy * dt * 2.2;
        e.vx = -e.vx + (rng() - 0.5) * 20;
        e.vy = -e.vy + (rng() - 0.5) * 20;
      } else if (own[ei] === 2) {
        die();
        return;
      }
      e.s.position.set(e.px, e.py);
      e.s.scale.set(0.9 + Math.sin(elapsed * 3 + e.px) * 0.05);
      // touch Gloam while exposed
      if (exposed) {
        const grx = (cx - dx * (1 - prog) + 0.5) * CELL;
        const gry = (cy - dy * (1 - prog) + 0.5) * CELL;
        if (Math.hypot(e.px - grx, e.py - gry) < CELL * 0.8) {
          die();
          return;
        }
      }
    }

    // ---- draw ----
    const grx = (cx - dx * (1 - prog) + 0.5) * CELL;
    const gry = (cy - dy * (1 - prog) + 0.5) * CELL;
    gloamS.position.set(grx, gry);

    // trail line
    trailG.clear();
    if (trail.length) {
      trailG.moveTo((trail[0].x + 0.5) * CELL, (trail[0].y + 0.5) * CELL);
      for (let i = 1; i < trail.length; i++) trailG.lineTo((trail[i].x + 0.5) * CELL, (trail[i].y + 0.5) * CELL);
      trailG.lineTo(grx, gry);
      trailG.stroke({ width: 5, color: 0xffe6a8, alpha: 0.95, cap: "round", join: "round" });
    }

    // faint edge glow of the lit region (cheap: just a border rect)
    edge.clear();
    edge.rect(0.5, 0.5, GW - 1, GH - 1).stroke({ color: 0x2a3350, width: 1, alpha: 0.4 });

    hudAcc += dt;
    if (hudAcc >= 0.1) {
      hudAcc = 0;
      onEvent({ t: "hud", percent: percent(), enemies: enemies.length });
    }
  }

  app.ticker.add((tk: PixiNS.Ticker) => step(Math.min(0.05, tk.deltaMS / 1000)));
  app.ticker.stop();

  const api: GameApi = {
    async start() {
      if (running) return;
      over = false;
      own.fill(0);
      trail.length = 0;
      claimMask.clear();
      ownedCount = 0;
      for (const e of enemies) enemyLayer.removeChild(e.s);
      enemies.length = 0;
      // lit border frame
      for (let x = 0; x < COLS; x++) {
        for (const y of [0, ROWS - 1]) {
          own[idx(x, y)] = 1;
          ownedCount++;
          addMaskCell(x, y);
        }
      }
      for (let y = 1; y < ROWS - 1; y++) {
        for (const x of [0, COLS - 1]) {
          own[idx(x, y)] = 1;
          ownedCount++;
          addMaskCell(x, y);
        }
      }
      cx = Math.floor(COLS / 2);
      cy = ROWS - 1;
      dx = 0; dy = 0; ndx = 0; ndy = 0; prog = 0;
      elapsed = 0;
      enemyTimer = 0;
      spawnEnemy();
      spawnEnemy();
      spawnEnemy();
      running = true;
      app.ticker.start();
    },
    setDir(ddx: number, ddy: number) {
      if (!running || over) return;
      ndx = ddx;
      ndy = ddy;
      // if idle, start immediately (unless it would leave the grid)
      if (dx === 0 && dy === 0 && inb(cx + ddx, cy + ddy)) {
        dx = ddx;
        dy = ddy;
      }
    },
    destroy() {
      running = false;
      app.destroy(true, { children: true });
    },
  };
  return api;
}
