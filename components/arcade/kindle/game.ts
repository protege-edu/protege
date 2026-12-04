// Kindle engine: a territory-claim game (Qix / paper.io in the night valley). You start on a lit border and
// cut a trail of light into the dark interior; close the loop back onto lit ground and the area you enclosed
// is KINDLED — claimed as light, revealing the painted valley underneath. But while your trail is open you're
// exposed: a shadow that touches your trail cuts it and ends the run, and you can't cross your own line. Claim
// enemy-free regions to light up the valley. The bigger the cut, the bigger the risk. GPU via Pixi + bloom.

import type * as PixiNS from "pixi.js";
import { deviceBudget } from "@/lib/perf/device";
import { glowTexture, ringTexture } from "../engine/textures";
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
// Move speed: seconds per cell. 0.075 (~13 cells/s) felt a touch sluggish for a chase game where you want to
// commit to a cut and dart back to safety. 0.066 (~15 cells/s) is snappier and reads as "Gloam leading the line"
// without making loops trivial — the extra responsiveness mostly helps you *escape*, which is the fun part.
const STEP = 0.066;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

interface Enemy {
  px: number;
  py: number;
  vx: number;
  vy: number;
  s: PixiNS.Sprite;
  rim: PixiNS.Sprite;
  menace: number; // 0..1, how close/alert to the open trail — drives the rim flare
}

// A short-lived light particle (ripple ring or spark) for the kindle celebration and the death burst.
interface Mote {
  s: PixiNS.Sprite;
  vx: number;
  vy: number;
  life: number;
  max: number;
  grow: number; // scale growth per second
  kind: "ring" | "spark";
}

export async function makeGame(init: GameInit): Promise<GameApi> {
  const { host, onEvent, reduced } = init;
  const budget = deviceBudget();
  const particleScale = reduced ? 0 : budget.particles;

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
  const gloamCoreTex = glowTexture(PIXI, 40, "255,248,214", 0.55); // bright inner spark so Gloam reads as a lit head
  const enemyRim = glowTexture(PIXI, 96, "150,70,180", 0.6);
  await PIXI.Assets.load("/art/arcade/shadow-wisp.webp").catch(() => {});
  const enemyPaintTex = PIXI.Texture.from("/art/arcade/shadow-wisp.webp");
  const ringTex = ringTexture(PIXI, 256, "255,224,150"); // warm kindle ripple
  const sparkTex = glowTexture(PIXI, 28, "255,246,216", 0.5);
  const ashTex = glowTexture(PIXI, 34, "120,90,160", 0.5); // cold motes for the death burst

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
  const claimGlow = new PIXI.Graphics(); // warm pulse over freshly-claimed cells (fades out)
  const trailGlow = new PIXI.Graphics(); // soft wide under-layer so the cutting line reads as living light
  const trailG = new PIXI.Graphics();
  const enemyLayer = new PIXI.Container();
  const lightFx = new PIXI.Container();
  const moteLayer = new PIXI.Container();
  field.addChild(lit, claimMask, edge, claimGlow, enemyLayer, trailGlow, trailG, lightFx, moteLayer);
  app.stage.addChild(field);
  if (budget.bloom) lightFx.filters = [new filters.AdvancedBloomFilter({ threshold: 0.3, bloomScale: 1.1, blur: 7, quality: budget.tier === "high" ? 5 : 4 })];

  const gloamS = new PIXI.Sprite(gloamTex);
  gloamS.anchor.set(0.5);
  gloamS.scale.set(0.6);
  const gloamCore = new PIXI.Sprite(gloamCoreTex);
  gloamCore.anchor.set(0.5);
  gloamCore.scale.set(0.6);
  lightFx.addChild(gloamS, gloamCore);

  // ---- state ----
  const own = new Uint8Array(N); // 0 dark, 1 lit, 2 trail
  const trail: { x: number; y: number }[] = [];
  const enemies: Enemy[] = [];
  const motes: Mote[] = [];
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
  // transient juice (all additive; shake/flash honour reduced motion by never being set when reduced)
  let claimPulse = 0; // 0..1, decays — brightens the whole newly-lit area
  let shake = 0;
  let flash = 0; // white/gold screen flash for death (via a stage-level overlay)
  const rng = (() => {
    let a = 0x2f1b >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();

  // full-screen flash overlay (death). Lives on the stage, not the shaken field.
  const overlay = new PIXI.Graphics();
  overlay.rect(0, 0, VW, VH).fill(0xffffff);
  overlay.alpha = 0;
  app.stage.addChild(overlay);

  function addMaskCell(x: number, y: number) {
    claimMask.rect(x * CELL, y * CELL, CELL, CELL).fill(0xffffff);
  }

  function percent() {
    return Math.round((ownedCount / N) * 100);
  }

  function spawnMote(x: number, y: number, kind: "ring" | "spark") {
    if (particleScale <= 0) return;
    const s = new PIXI.Sprite(kind === "ring" ? ringTex : sparkTex);
    s.anchor.set(0.5);
    s.position.set(x, y);
    s.blendMode = "add";
    if (kind === "ring") {
      s.scale.set(0.1);
      motes.push({ s, vx: 0, vy: 0, life: 0, max: 0.6, grow: 2.2, kind });
    } else {
      const a = rng() * Math.PI * 2;
      const sp = 40 + rng() * 120;
      s.scale.set(0.5 + rng() * 0.6);
      motes.push({ s, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 0.5 + rng() * 0.4, grow: -0.4, kind });
    }
    moteLayer.addChild(s);
  }

  function spawnAsh(x: number, y: number) {
    if (particleScale <= 0) return;
    const s = new PIXI.Sprite(ashTex);
    s.anchor.set(0.5);
    s.position.set(x, y);
    s.blendMode = "add";
    const a = rng() * Math.PI * 2;
    const sp = 60 + rng() * 160;
    s.scale.set(0.6 + rng() * 0.7);
    motes.push({ s, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 0.55 + rng() * 0.4, grow: -0.6, kind: "spark" });
    moteLayer.addChild(s);
  }

  function spawnEnemy() {
    const s = new PIXI.Sprite(enemyPaintTex);
    s.anchor.set(0.5);
    const rim = new PIXI.Sprite(enemyRim);
    rim.anchor.set(0.5);
    rim.alpha = 0.4;
    enemyLayer.addChildAt(rim, 0); // the rim glow sits BEHIND the painted creature now (sibling, not child)
    enemyLayer.addChild(s);
    // spawn somewhere dark near the middle
    const ex = (COLS * 0.3 + rng() * COLS * 0.4) * CELL;
    const ey = (ROWS * 0.3 + rng() * ROWS * 0.4) * CELL;
    const a = rng() * Math.PI * 2;
    // Base shadow speed. Was 90–150; nudged down to 78–128 so the opening is survivable while a new player
    // learns the loop. Each enemy still escalates over time (see step()), so the ceiling stays high.
    const sp = 78 + rng() * 50;
    enemies.push({ px: ex, py: ey, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, s, rim, menace: 0 });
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
    const before = ownedCount;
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
    // centroid of newly-claimed cells → where the celebration ripple originates
    let sumX = 0, sumY = 0, sumN = 0;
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
          const px = p % COLS;
          const py = (p / COLS) | 0;
          addMaskCell(px, py);
          sumX += px; sumY += py; sumN++;
        }
      }
    }

    // --- celebration juice, scaled by how much just kindled ---
    const gainedPct = (ownedCount - before) / N; // 0..1 of the whole board lit this claim
    claimPulse = Math.min(1, 0.45 + gainedPct * 4); // warm swell over the new light
    // a chime that grows with the claim: the base warm chord, plus an ascending ding whose step scales with size
    sfx.resolve();
    const dingStep = Math.min(10, Math.round(gainedPct * 60));
    if (dingStep > 0) sfx.ding(dingStep);
    // a ripple ring + sparks bursting from the heart of the new territory
    if (sumN > 0 && particleScale > 0) {
      const ox = (sumX / sumN + 0.5) * CELL;
      const oy = (sumY / sumN + 0.5) * CELL;
      spawnMote(ox, oy, "ring");
      const sparks = Math.round((4 + gainedPct * 60) * particleScale);
      for (let i = 0; i < sparks; i++) spawnMote(ox, oy, "spark");
    }

    onEvent({ t: "claim", percent: percent(), gained: Math.round((gained / N) * 100) });
  }

  function die(dxpt?: number, dypt?: number) {
    if (over) return;
    over = true;
    running = false;
    sfx.strike();
    sfx.miss();
    // land it hard: a gold flash, a sharp shake, and the trail shattering into cold ash where it was cut
    flash = 0.85;
    shake = 14;
    if (particleScale > 0) {
      const px = dxpt ?? (cx + 0.5) * CELL;
      const py = dypt ?? (cy + 0.5) * CELL;
      const n = Math.round(22 * particleScale);
      for (let i = 0; i < n; i++) spawnAsh(px, py);
      // scatter a few ash motes along the dying trail so the whole cut visibly breaks apart
      const stepT = Math.max(1, Math.floor(trail.length / Math.max(1, Math.round(10 * particleScale))));
      for (let i = 0; i < trail.length; i += stepT) spawnAsh((trail[i].x + 0.5) * CELL, (trail[i].y + 0.5) * CELL);
    }
    onEvent({ t: "over", percent: percent() });
  }

  function arrive(nx: number, ny: number) {
    const i = idx(nx, ny);
    if (own[i] === 2) {
      die((nx + 0.5) * CELL, (ny + 0.5) * CELL);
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

    // escalate enemies: a new shadow joins the dark on a quickening cadence, and the ones already out there
    // speed up slowly the longer you survive. Was a flat 22s up to 7. Now the first reinforcement comes a little
    // sooner but the hard cap is the same, and the ramp is smooth rather than a wall.
    enemyTimer += dt;
    const spawnGap = Math.max(14, 20 - elapsed / 18); // 20s early → ~14s late, smooth
    if (enemyTimer > spawnGap && enemies.length < 7) {
      enemyTimer = 0;
      spawnEnemy();
    }
    // gentle global speed-up: +~18% over ~2 minutes, capped, so late game is tense but not unfair
    const speedMul = 1 + Math.min(0.18, elapsed / 660);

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
    const grx = (cx - dx * (1 - prog) + 0.5) * CELL;
    const gry = (cy - dy * (1 - prog) + 0.5) * CELL;

    // enemies
    for (const e of enemies) {
      e.px += e.vx * speedMul * dt;
      e.py += e.vy * speedMul * dt;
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
        die(e.px, e.py);
        return;
      }

      // --- menace: how close this shadow is to the open trail ---
      // nearest distance to the live line (sampled against the moving head + a few trail points, cheap).
      let target = 0;
      if (exposed) {
        let near = Math.hypot(e.px - grx, e.py - gry);
        const stepS = Math.max(1, Math.floor(trail.length / 8));
        for (let i = 0; i < trail.length; i += stepS) {
          const d = Math.hypot(e.px - (trail[i].x + 0.5) * CELL, e.py - (trail[i].y + 0.5) * CELL);
          if (d < near) near = d;
        }
        target = clamp(1 - near / (CELL * 6), 0, 1); // within ~6 cells it starts to loom
      }
      e.menace += (target - e.menace) * Math.min(1, dt * 8);

      e.s.position.set(e.px, e.py);
      const pulse = Math.sin(elapsed * 3 + e.px) * 0.05;
      // menacing shadows swell and their cold rim flares hot as they close on your line
      e.s.scale.set((0.9 + pulse + e.menace * 0.22) * 0.3);
      e.rim.position.set(e.px, e.py);
      e.rim.alpha = 0.4 + e.menace * 0.55 + Math.sin(elapsed * 9 + e.py) * e.menace * 0.15;
      e.rim.scale.set(1 + e.menace * 0.3);
      e.rim.tint = e.menace > 0.02 ? mixTint(0x9646b4, 0xff5a6e, e.menace) : 0xffffff;

      // touch Gloam while exposed
      if (exposed && Math.hypot(e.px - grx, e.py - gry) < CELL * 0.8) {
        die(grx, gry);
        return;
      }
    }

    // ---- draw ----
    // Gloam, clearly leading the line: a steady breathing glow + a bright inner core, both pulsing harder while
    // exposed so cutting feels alive and a little dangerous.
    const breathe = 1 + Math.sin(elapsed * 3.4) * 0.06;
    const alert = exposed ? 1 : 0;
    gloamS.position.set(grx, gry);
    gloamS.scale.set((0.62 + alert * 0.08) * breathe);
    gloamS.alpha = 0.92 + Math.sin(elapsed * 6) * 0.06 * (0.4 + alert);
    gloamCore.position.set(grx, gry);
    gloamCore.scale.set((0.5 + alert * 0.12) * (1 + Math.sin(elapsed * 7) * 0.12));
    gloamCore.alpha = 0.85 + alert * 0.15;

    // trail line — a living, pulsing cord of light. A soft wide under-glow breathes; the bright core shimmers.
    trailG.clear();
    trailGlow.clear();
    if (trail.length) {
      const pts: number[] = [];
      pts.push((trail[0].x + 0.5) * CELL, (trail[0].y + 0.5) * CELL);
      for (let i = 1; i < trail.length; i++) pts.push((trail[i].x + 0.5) * CELL, (trail[i].y + 0.5) * CELL);
      pts.push(grx, gry);
      const drawLine = (g: PixiNS.Graphics) => {
        g.moveTo(pts[0], pts[1]);
        for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
      };
      const wob = Math.sin(elapsed * 6) * 0.5;
      drawLine(trailGlow);
      trailGlow.stroke({ width: 13 + wob * 2, color: 0xffcf78, alpha: 0.22 + Math.sin(elapsed * 5) * 0.06, cap: "round", join: "round" });
      drawLine(trailG);
      trailG.stroke({ width: 5 + wob, color: 0xfff0c4, alpha: 0.95, cap: "round", join: "round" });
    }

    // claim pulse: a warm wash that swells over the whole board right after a kindle, then settles
    claimGlow.clear();
    if (claimPulse > 0.001) {
      claimPulse = Math.max(0, claimPulse - dt * 1.6);
      // ride the mask so only owned ground glows: draw over the lit sprite area, masked by the same claim mask feel.
      // cheap approximation: a soft full-field overlay whose alpha is the pulse (bloom picks it up).
      claimGlow.rect(0, 0, GW, GH).fill({ color: 0xffdf9a, alpha: claimPulse * 0.14 });
    }

    // faint edge glow of the lit region (cheap: just a border rect)
    edge.clear();
    edge.rect(0.5, 0.5, GW - 1, GH - 1).stroke({ color: 0x2a3350, width: 1, alpha: 0.4 });

    // motes (kindle ripples/sparks + death ash)
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i];
      m.life += dt;
      m.s.x += m.vx * dt;
      m.s.y += m.vy * dt;
      m.vx *= 0.92;
      m.vy *= 0.92;
      const k = m.life / m.max;
      if (m.kind === "ring") {
        m.s.scale.set(0.1 + k * m.grow);
        m.s.alpha = (1 - k) * 0.8;
      } else {
        m.s.scale.set(Math.max(0.05, m.s.scale.x + m.grow * dt));
        m.s.alpha = (1 - k);
      }
      if (m.life >= m.max) {
        moteLayer.removeChild(m.s);
        m.s.destroy();
        motes.splice(i, 1);
      }
    }

    // screen shake + death flash (field-level shake, stage-level flash)
    if (shake > 0.01) {
      shake = Math.max(0, shake - dt * 48);
      const a = shake;
      field.position.set(OX + (rng() - 0.5) * a, OY + (rng() - 0.5) * a);
    } else if (field.position.x !== OX || field.position.y !== OY) {
      field.position.set(OX, OY);
    }
    if (flash > 0.001) {
      flash = Math.max(0, flash - dt * 2.2);
      overlay.alpha = flash;
      overlay.tint = 0xffd27a;
    } else if (overlay.alpha !== 0) {
      overlay.alpha = 0;
    }

    hudAcc += dt;
    if (hudAcc >= 0.1) {
      hudAcc = 0;
      onEvent({ t: "hud", percent: percent(), enemies: enemies.length });
    }
  }

  // blend two 0xRRGGBB colors by t (0..1) — for the shadow rim flaring from cold violet to hot red near your line.
  function mixTint(a: number, b: number, t: number): number {
    const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
    const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
    const r = Math.round(ar + (br - ar) * t);
    const g = Math.round(ag + (bg - ag) * t);
    const bl = Math.round(ab + (bb - ab) * t);
    return (r << 16) | (g << 8) | bl;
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
      claimPulse = 0;
      shake = 0;
      flash = 0;
      overlay.alpha = 0;
      field.position.set(OX, OY);
      for (const m of motes) { moteLayer.removeChild(m.s); m.s.destroy(); }
      motes.length = 0;
      for (const e of enemies) {
        enemyLayer.removeChild(e.s);
        enemyLayer.removeChild(e.rim);
      }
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
      // Start with TWO shadows, not three: a new player gets a calmer window to make a first claim and learn the
      // loop. The spawn cadence + per-enemy ramp above still build the pressure quickly.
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
