// Moonwell engine: a physics merge. Gloam drops motes of light into a stone well; two lights of the SAME kind
// touch and MERGE into the next, brighter kind (spark -> ember -> flame -> wisp -> lantern -> the moon). Two
// moons touching go supernova — a flood of light that clears a crater and a fat score. Let the pile crest the
// danger line and the well overflows: game over. Chase the moon, and don't drown the well.
//
// Custom compact circle physics: gravity + many passes of positional relaxation (O(n^2), but n stays small).
// Radii grow by EXACTLY √2 per rung, so a merge conserves total area — nothing drains, the well fills as you
// play, and that rising tide is the whole tension. Pooled FX, Pixi + bloom, scaled by deviceBudget.

import type * as PixiNS from "pixi.js";
import { deviceBudget } from "@/lib/perf/device";
import { glowTexture, ringTexture } from "../engine/textures";
import * as sfx from "@/components/codex/sound";

export type HudEvent =
  | { t: "hud"; score: number }
  | { t: "next"; current: number; next: number }
  | { t: "merge"; tier: number }
  | { t: "chain"; n: number } // a cascade: N merges off a single drop
  | { t: "danger"; on: boolean }
  | { t: "over"; score: number };

export interface GameInit {
  host: HTMLElement;
  reduced: boolean;
  onEvent: (e: HudEvent) => void;
}
export interface GameApi {
  start(): void;
  destroy(): void;
}

// the ladder of light. radius ×√2 each rung (area-conserving merges). two moons fit the well, so the hard
// two-moon supernova is reachable. colour warms small -> cools -> the pale moon.
const TIERS: { r: number; color: string; name: string }[] = [
  { r: 15, color: "255,196,120", name: "spark" },
  { r: 21, color: "255,158,96", name: "ember" },
  { r: 30, color: "255,120,110", name: "flame" },
  { r: 42, color: "255,150,198", name: "wisp" },
  { r: 60, color: "150,185,255", name: "lantern" },
  { r: 85, color: "246,240,212", name: "moon" },
];
const MAX = TIERS.length - 1;
export const TIER_NAMES = TIERS.map((t) => t.name);
export const TIER_COLORS = TIERS.map((t) => `rgb(${t.color})`);
export const TIER_COUNT = TIERS.length;

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

interface Orb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tier: number;
  merged: boolean; // consumed this frame
  born: number; // elapsed at spawn, for a pop-in
  pop: number; // 0..1 merge-birth squash, decays
  glow: PixiNS.Sprite;
  core: PixiNS.Sprite;
}
interface Spark {
  x: number; y: number; vx: number; vy: number; life: number; max: number; s: PixiNS.Sprite;
}
interface Ring {
  life: number; max: number; from: number; to: number; s: PixiNS.Sprite;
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
    background: 0x05060d,
    antialias: true,
    resolution: Math.min(window.devicePixelRatio || 1, budget.resolution),
    autoDensity: true,
    preference: "webgl",
  });
  host.appendChild(app.canvas);

  const glowTex = glowTexture(PIXI, 128, "255,255,255", 0.26);
  const coreTex = glowTexture(PIXI, 128, "255,255,255", 0.82);
  const ringTex = ringTexture(PIXI, 256, "255,255,255");
  const sparkTex = glowTexture(PIXI, 24, "255,255,255", 0.5);
  const lanternTex = glowTexture(PIXI, 160, "255,222,150", 0.3);

  const bgSprite = makeBgSprite(PIXI);
  const wellG = new PIXI.Graphics();
  const lineG = new PIXI.Graphics();
  const orbLayer = new PIXI.Container();
  const fxLayer = new PIXI.Container();
  const dropLayer = new PIXI.Container();
  const flash = new PIXI.Sprite(glowTex);
  flash.anchor.set(0.5);
  flash.tint = 0xffffff;
  flash.alpha = 0;
  app.stage.addChild(bgSprite, wellG, lineG, orbLayer, fxLayer, dropLayer, flash);
  if (budget.bloom) {
    orbLayer.filters = [new filters.AdvancedBloomFilter({ threshold: 0.3, bloomScale: 0.9, blur: 7, quality: budget.tier === "high" ? 5 : 4 })];
    fxLayer.filters = [new filters.AdvancedBloomFilter({ threshold: 0.2, bloomScale: 1.2, blur: 7, quality: budget.tier === "high" ? 5 : 4 })];
    dropLayer.filters = [new filters.AdvancedBloomFilter({ threshold: 0.3, bloomScale: 1.0, blur: 7, quality: 4 })];
  }
  let bloomPop = 0;

  const dropLantern = new PIXI.Sprite(lanternTex);
  dropLantern.anchor.set(0.5);
  dropLantern.alpha = 0.9;
  const ghostGlow = new PIXI.Sprite(glowTex);
  ghostGlow.anchor.set(0.5);
  const ghostCore = new PIXI.Sprite(coreTex);
  ghostCore.anchor.set(0.5);
  const guide = new PIXI.Graphics();
  dropLayer.addChild(guide, dropLantern, ghostGlow, ghostCore);

  // ---- geometry ----
  let VW = app.screen.width, VH = app.screen.height;
  let left = 0, right = 0, floor = 0, topY = 0, lineY = 0, wellW = 0;
  function layout() {
    VW = app.screen.width;
    VH = app.screen.height;
    wellW = clamp(VW * 0.46, 330, 392); // wide enough for two moons side by side (the supernova setup)
    const wellH = clamp(VH * 0.6, 340, 470);
    left = (VW - wellW) / 2;
    right = left + wellW;
    floor = Math.min(VH * 0.93, VH - 18);
    topY = floor - wellH;
    lineY = topY + 30;

    bgSprite.width = VW;
    bgSprite.height = VH;

    const wall = Math.max(9, wellW * 0.026);
    wellG.clear();
    wellG.roundRect(left - wall, topY, wellW + wall * 2, floor - topY + wall, 18).fill({ color: 0x0a0e1a });
    wellG.roundRect(left, topY, wellW, floor - topY, 12).fill({ color: 0x070a14 });
    wellG.moveTo(left, topY).lineTo(left, floor).lineTo(right, floor).lineTo(right, topY)
      .stroke({ color: 0x27354a, width: wall, cap: "round", join: "round" });
    wellG.moveTo(left + wall * 0.5, topY).lineTo(left + wall * 0.5, floor - wall * 0.5).lineTo(right - wall * 0.5, floor - wall * 0.5).lineTo(right - wall * 0.5, topY)
      .stroke({ color: 0x3f5775, width: Math.max(1.5, wall * 0.22), alpha: 0.6 });
  }

  // ---- state ----
  const orbs: Orb[] = [];
  const orbPool: Orb[] = [];
  const sparks: Spark[] = [];
  const sparkPool: Spark[] = [];
  const rings: Ring[] = [];
  const SPARK_CAP = Math.round(130 * Math.max(0.4, budget.particles));
  let elapsed = 0;
  let running = false;
  let over = false;
  let score = 0;
  let dropX = 0;
  let current = 0, next = 0;
  let cooldown = 0;
  let chain = 0; // merges caused since the last drop — a cascade. resets when you drop again.
  let overPressure = 0;
  let dangerShown = false;
  let shake = 0;
  let slowmo = 1;
  let hudAcc = 0;

  const rng = (() => {
    let a = 0x9e37 >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();

  // the four smallest rungs drop, fairly evenly — the variety means matching pairs DON'T line up for free, so
  // mismatched orbs strand and the well fills (that's the tension). The climb to the moon is still two rungs above.
  function rollDrop(): number {
    const r = rng();
    if (r < 0.3) return 0;
    if (r < 0.58) return 1;
    if (r < 0.82) return 2;
    return 3;
  }

  const colorNum = (rgb: string) => {
    const [r, g, b] = rgb.split(",").map(Number);
    return (r << 16) | (g << 8) | b;
  };

  function makeOrb(x: number, y: number, tier: number, vx: number, vy: number): Orb {
    let o = orbPool.pop();
    if (!o) {
      const glow = new PIXI.Sprite(glowTex);
      glow.anchor.set(0.5);
      const core = new PIXI.Sprite(coreTex);
      core.anchor.set(0.5);
      orbLayer.addChild(glow, core);
      o = { x, y, vx, vy, tier, merged: false, born: elapsed, pop: 0, glow, core };
    } else {
      o.glow.visible = true;
      o.core.visible = true;
    }
    o.x = x; o.y = y; o.vx = vx; o.vy = vy; o.tier = tier; o.merged = false; o.born = elapsed; o.pop = 0;
    const c = colorNum(TIERS[tier].color);
    o.glow.tint = c;
    o.core.tint = c;
    orbs.push(o);
    return o;
  }
  function freeOrb(o: Orb) {
    o.glow.visible = false;
    o.core.visible = false;
    orbPool.push(o);
  }

  function spawnSpark(x: number, y: number, ang: number, speed: number, life: number, scale: number, tint: number) {
    if (sparks.length >= SPARK_CAP) return;
    let sp = sparkPool.pop();
    if (!sp) {
      const s = new PIXI.Sprite(sparkTex);
      s.anchor.set(0.5);
      fxLayer.addChild(s);
      sp = { x, y, vx: 0, vy: 0, life, max: life, s };
    } else {
      sp.s.visible = true;
    }
    sp.x = x; sp.y = y;
    sp.vx = Math.cos(ang) * speed;
    sp.vy = Math.sin(ang) * speed;
    sp.life = life; sp.max = life;
    sp.s.scale.set(scale);
    sp.s.tint = tint;
    sparks.push(sp);
  }

  function spawnRing(x: number, y: number, from: number, to: number, life: number, rgb: string) {
    const s = new PIXI.Sprite(ringTex);
    s.anchor.set(0.5);
    s.position.set(x, y);
    s.tint = colorNum(rgb);
    fxLayer.addChild(s);
    rings.push({ life, max: life, from, to, s });
  }

  function drop() {
    if (!running || over || cooldown > 0) return;
    const tier = current;
    const r = TIERS[tier].r;
    const x = clamp(dropX, left + r + 2, right - r - 2);
    makeOrb(x, topY - 6, tier, 0, 40);
    chain = 0; // a fresh placement — whatever it sets off is this drop's cascade
    current = next;
    next = rollDrop();
    cooldown = 0.42;
    onEvent({ t: "next", current, next });
    if (!reduced) sfx.slam();
  }

  // two tier-t orbs become one tier-(t+1); two moons go supernova (cleared, not promoted)
  function merge(a: Orb, b: Orb) {
    a.merged = true;
    b.merged = true;
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;

    chain++;
    // NOTE: a and b are only marked merged here, never pooled yet — compaction (after the whole merge pass) is
    // what frees them. Pooling mid-pass would let makeOrb reuse an object still sitting in the orbs array.
    if (a.tier >= MAX) {
      supernova(mx, my);
      return;
    }
    const nt = a.tier + 1;
    score += (nt + 1) * (nt + 1) * 6;
    if (chain >= 2) { score += chain * 40; onEvent({ t: "chain", n: chain }); } // cascade bonus
    const vx = (a.vx + b.vx) * 0.3, vy = (a.vy + b.vy) * 0.3 - 30;
    const no = makeOrb(mx, my, nt, vx, vy);
    no.pop = 1;
    const nc = TIERS[nt].color;
    spawnRing(mx, my, 0.15, (TIERS[nt].r * 2) / 256 * 1.7, 0.42, nc);
    const n = Math.round((7 + nt * 3) * Math.max(0.4, budget.particles));
    for (let i = 0; i < n; i++) spawnSpark(mx, my, rng() * Math.PI * 2, 70 + rng() * (90 + nt * 30), 0.3 + rng() * 0.3, 0.4 + rng() * 0.6, colorNum(nc));
    if (!reduced) { bloomPop = Math.max(bloomPop, Math.min(1, 0.25 + nt * 0.14)); shake = Math.max(shake, 1.2 + nt * 1.4); }
    sfx.ding(nt);
    if (nt >= MAX) sfx.resolve(); // a moon is born — the climax chime
    onEvent({ t: "merge", tier: nt });
    onEvent({ t: "hud", score: Math.round(score) });
  }

  // two moons: a flood of light that clears a crater of nearby orbs, a fat score, and a beat of slow-mo
  function supernova(x: number, y: number) {
    score += 3000;
    if (chain >= 2) { score += chain * 90; onEvent({ t: "chain", n: chain }); } // a supernova inside a cascade is enormous
    const crater = 48; // just scours the debris pressed against the two moons — NOT a big well-clearing blast
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      if (o.merged) continue;
      if (Math.hypot(o.x - x, o.y - y) < crater + TIERS[o.tier].r) {
        score += 40;
        spawnSpark(o.x, o.y, rng() * Math.PI * 2, 120 + rng() * 160, 0.4 + rng() * 0.3, 0.5 + rng() * 0.5, colorNum(TIERS[o.tier].color));
        o.merged = true; // compaction frees + removes it
      }
    }
    spawnRing(x, y, 0.2, 5.5, 0.9, "246,240,212");
    spawnRing(x, y, 0.2, 3.4, 0.6, "255,248,224");
    const n = Math.round(70 * Math.max(0.4, budget.particles));
    for (let i = 0; i < n; i++) spawnSpark(x, y, (i / n) * Math.PI * 2 + rng(), 200 + rng() * 300, 0.5 + rng() * 0.5, 0.6 + rng() * 0.9, 0xfff3c8);
    if (!reduced) {
      bloomPop = 1.4;
      shake = Math.max(shake, 16);
      slowmo = 0.4;
      flash.position.set(x, y);
      flash.scale.set(VW / 48);
      flash.alpha = 0.95;
    }
    sfx.resolve();
    onEvent({ t: "hud", score: Math.round(score) });
  }

  function endGame() {
    over = true;
    running = false;
    if (!reduced) shake = Math.max(shake, 10);
    sfx.miss();
    onEvent({ t: "over", score: Math.round(score) });
  }

  function step(dtRaw: number) {
    if (!running || over) return;
    if (!reduced && slowmo < 1) slowmo = Math.min(1, slowmo + dtRaw / 0.45);
    const dt = Math.min(0.03, dtRaw) * (reduced ? 1 : slowmo);
    elapsed += dt;
    if (cooldown > 0) cooldown = Math.max(0, cooldown - Math.min(0.03, dtRaw)); // cooldown on the real clock

    const G = 2100;
    for (const o of orbs) {
      o.vy += G * dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      const r = TIERS[o.tier].r;
      if (o.x < left + r) { o.x = left + r; o.vx = Math.abs(o.vx) * 0.3; }
      else if (o.x > right - r) { o.x = right - r; o.vx = -Math.abs(o.vx) * 0.3; }
      if (o.y > floor - r) { o.y = floor - r; o.vy = -o.vy * 0.18; o.vx *= 0.86; }
      o.vx *= 0.995;
    }

    // merge FIRST, on contact (before separation pushes touching orbs apart)
    for (let i = 0; i < orbs.length; i++) {
      const a = orbs[i];
      if (a.merged) continue;
      const ra = TIERS[a.tier].r;
      for (let j = i + 1; j < orbs.length; j++) {
        const b = orbs[j];
        if (b.merged || b.tier !== a.tier) continue;
        const rb = TIERS[b.tier].r;
        if (Math.hypot(b.x - a.x, b.y - a.y) < ra + rb + 1.5) {
          merge(a, b);
          break;
        }
      }
    }
    for (let i = orbs.length - 1; i >= 0; i--) {
      if (orbs[i].merged) { freeOrb(orbs[i]); orbs.splice(i, 1); } // free ONLY now, after all merges this frame
    }

    // relaxation: many passes of positional separation so a tall pile of big orbs stacks, not interpenetrates
    const ITER = 10;
    for (let it = 0; it < ITER; it++) {
      for (let i = 0; i < orbs.length; i++) {
        const a = orbs[i];
        const ra = TIERS[a.tier].r;
        for (let j = i + 1; j < orbs.length; j++) {
          const b = orbs[j];
          const rb = TIERS[b.tier].r;
          let dx = b.x - a.x, dy = b.y - a.y;
          let d = Math.hypot(dx, dy);
          const min = ra + rb;
          if (d < min) {
            if (d < 0.001) { dx = (rng() - 0.5) * 0.1; dy = -1; d = 1; }
            const nx = dx / d, ny = dy / d;
            const push = (min - d) * 0.5;
            a.x -= nx * push; a.y -= ny * push;
            b.x += nx * push; b.y += ny * push;
            if (it === ITER - 1) {
              const rvn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
              if (rvn < 0) {
                const imp = rvn * 0.5;
                a.vx += nx * imp; a.vy += ny * imp;
                b.vx -= nx * imp; b.vy -= ny * imp;
              }
            }
          }
        }
        if (a.x < left + ra) a.x = left + ra;
        else if (a.x > right - ra) a.x = right - ra;
        if (a.y > floor - ra) a.y = floor - ra;
      }
    }

    // overflow pressure: a settled orb cresting the line builds pressure; clear it and the pressure eases
    // an orb whose top has pushed above the line — judged by AGE, not velocity: a still-falling fresh drop is
    // young and will clear the line within a few tenths; anything OLDER than that still above the line is a
    // genuinely stuck, overfull pile. (A velocity gate wrongly spares a jittering, hammered column.)
    let crest = false;
    for (const o of orbs) {
      const r = TIERS[o.tier].r;
      if (o.y - r < lineY && elapsed - o.born > 0.7) { crest = true; break; }
    }
    if (crest) overPressure += dt; else overPressure = Math.max(0, overPressure - dt * 1.7);
    const nowDanger = overPressure > 0.35;
    if (nowDanger !== dangerShown) { dangerShown = nowDanger; onEvent({ t: "danger", on: nowDanger }); }
    if (overPressure >= 1.5) { endGame(); return; }

    draw(Math.min(0.03, dtRaw));

    hudAcc += dtRaw;
    if (hudAcc >= 0.1) { hudAcc = 0; onEvent({ t: "hud", score: Math.round(score) }); }
  }

  function draw(dt: number) {
    for (const o of orbs) {
      const r = TIERS[o.tier].r;
      o.pop = Math.max(0, o.pop - dt * 3);
      const age = elapsed - o.born;
      const grow = age < 0.18 ? age / 0.18 : 1;
      const squash = o.pop * 0.3;
      o.core.position.set(o.x, o.y - o.pop * r * 0.12);
      o.core.scale.set(((r * 2) / 128) * grow * (1 + squash) * 0.92, ((r * 2) / 128) * grow * (1 - squash * 0.9));
      o.glow.position.set(o.x, o.y);
      o.glow.scale.set(((r * 2) / 128) * 1.9 * grow);
      o.glow.alpha = 0.55 + o.pop * 0.4;
      o.core.alpha = 0.95;
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.life -= dt;
      sp.vy += 240 * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.94;
      sp.s.position.set(sp.x, sp.y);
      sp.s.alpha = clamp(sp.life / sp.max, 0, 1);
      if (sp.life <= 0) { sp.s.visible = false; sparks.splice(i, 1); sparkPool.push(sp); }
    }

    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i];
      rg.life -= dt;
      const t = 1 - clamp(rg.life / rg.max, 0, 1);
      rg.s.scale.set(rg.from + (rg.to - rg.from) * t);
      rg.s.alpha = (1 - t) * 0.9;
      if (rg.life <= 0) { rg.s.destroy(); rings.splice(i, 1); }
    }

    if (flash.alpha > 0.001) flash.alpha = Math.max(0, flash.alpha - dt * 1.9);

    const p = clamp(overPressure / 2.2, 0, 1);
    lineG.clear();
    const lcol = p > 0.02 ? (0xff << 16) | (Math.round(120 - p * 90) << 8) | Math.round(90 - p * 60) : 0x3f5775;
    const la = 0.18 + p * 0.6 + (p > 0.02 && !reduced ? Math.sin(elapsed * 9) * 0.12 * p : 0);
    lineG.moveTo(left, lineY).lineTo(right, lineY).stroke({ color: lcol, width: 2, alpha: clamp(la, 0, 1) });

    const r = TIERS[current].r;
    const gx = clamp(dropX, left + r + 2, right - r - 2);
    const gy = topY - 6;
    const ready = cooldown <= 0 && !over;
    dropLantern.position.set(gx, topY - 40);
    dropLantern.scale.set(0.8 + Math.sin(elapsed * 3) * 0.04);
    const c = colorNum(TIERS[current].color);
    ghostGlow.tint = c; ghostCore.tint = c;
    ghostGlow.position.set(gx, gy);
    ghostCore.position.set(gx, gy);
    const gs = ready ? 1 : 0.55;
    ghostGlow.scale.set(((r * 2) / 128) * 1.8 * gs);
    ghostCore.scale.set(((r * 2) / 128) * 0.92 * gs);
    ghostGlow.alpha = ready ? 0.5 : 0.2;
    ghostCore.alpha = ready ? 0.9 : 0.35;
    guide.clear();
    if (ready && !reduced) guide.moveTo(gx, gy + r).lineTo(gx, floor).stroke({ color: c, width: 1, alpha: 0.12 });

    if (budget.bloom && bloomPop > 0.001) {
      bloomPop = Math.max(0, bloomPop - dt * 1.5);
      const f = fxLayer.filters as PixiNS.Filter[] | undefined;
      const bf = f?.[0] as unknown as { bloomScale?: number } | undefined;
      if (bf) bf.bloomScale = 1.2 + bloomPop * 1.3;
    }

    if (shake > 0.1 && !reduced) {
      shake *= Math.exp(-dt / 0.1);
      app.stage.position.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    } else if (!reduced) {
      app.stage.position.set(0, 0);
    }
  }

  layout();
  app.renderer.on("resize", layout);
  app.ticker.add((tk: PixiNS.Ticker) => step(tk.deltaMS / 1000));
  app.ticker.stop();

  // ---- input ----
  function aimFromClient(clientX: number) {
    const rect = app.canvas.getBoundingClientRect();
    dropX = clientX - rect.left;
  }
  function pm(e: PointerEvent) { aimFromClient(e.clientX); }
  function pd(e: PointerEvent) { aimFromClient(e.clientX); drop(); }
  const keys = { l: false, r: false };
  function kd(e: KeyboardEvent) {
    const k = e.key.toLowerCase();
    if (k === "a" || k === "arrowleft") keys.l = true;
    else if (k === "d" || k === "arrowright") keys.r = true;
    else if (k === " " || k === "enter") { drop(); e.preventDefault(); }
  }
  function ku(e: KeyboardEvent) {
    const k = e.key.toLowerCase();
    if (k === "a" || k === "arrowleft") keys.l = false;
    else if (k === "d" || k === "arrowright") keys.r = false;
  }
  app.ticker.add((tk: PixiNS.Ticker) => {
    if (!running || over) return;
    const d = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
    if (d !== 0) dropX = clamp(dropX + d * 520 * (tk.deltaMS / 1000), left, right);
  });
  app.canvas.addEventListener("pointermove", pm);
  app.canvas.addEventListener("pointerdown", pd);
  window.addEventListener("keydown", kd);
  window.addEventListener("keyup", ku);

  const api: GameApi = {
    start() {
      for (const o of orbs) freeOrb(o);
      orbs.length = 0;
      for (const sp of sparks) { sp.s.visible = false; sparkPool.push(sp); }
      sparks.length = 0;
      for (const rg of rings) rg.s.destroy();
      rings.length = 0;
      over = false;
      score = 0;
      elapsed = 0;
      cooldown = 0;
      overPressure = 0;
      dangerShown = false;
      shake = 0;
      slowmo = 1;
      flash.alpha = 0;
      dropX = VW / 2;
      current = rollDrop();
      next = rollDrop();
      running = true;
      onEvent({ t: "next", current, next });
      onEvent({ t: "hud", score: 0 });
      app.ticker.start();
    },
    destroy() {
      running = false;
      app.canvas.removeEventListener("pointermove", pm);
      app.canvas.removeEventListener("pointerdown", pd);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      app.renderer.off("resize", layout);
      app.destroy(true, { children: true });
    },
  };
  return api;
}

// a dim vertical gradient so the well sits in a pool of night, not a flat void
function makeBgSprite(PIXI: typeof PixiNS): PixiNS.Sprite {
  const c = document.createElement("canvas");
  c.width = 16; c.height = 256;
  const g = c.getContext("2d")!;
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, "#0a0c18");
  grd.addColorStop(0.55, "#06080f");
  grd.addColorStop(1, "#04050b");
  g.fillStyle = grd;
  g.fillRect(0, 0, 16, 256);
  const s = new PIXI.Sprite(PIXI.Texture.from(c));
  s.anchor.set(0);
  return s;
}
