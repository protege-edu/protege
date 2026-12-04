// Vigil engine: a bullet-hell dodge-survival. You are a tiny light; the dark hurls escalating storms of
// shadow-fire. Weave through them. Skim a bolt without touching it (a GRAZE) for score and to charge your
// FLARE — a screen-clearing burst of light. Hold focus to move slow and precise (and see your true hitbox).
// Three lives, then the dark wins. Survive as long as you can. GPU via Pixi + bloom, pooled bolts, scaled by
// deviceBudget. The hitbox is tiny and the sprite is big — that gap is the whole art of dodging.

import type * as PixiNS from "pixi.js";
import { deviceBudget } from "@/lib/perf/device";
import { glowTexture, ringTexture } from "../engine/textures";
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

interface Bolt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  grazed: boolean;
  active: boolean;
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

  const boltTex = glowTexture(PIXI, 40, "198,96,255", 0.4);
  const gloamTex = glowTexture(PIXI, 90, "127,200,255", 0.44);
  const lanternTex = glowTexture(PIXI, 96, "255,210,122", 0.3);
  const bossTex = glowTexture(PIXI, 320, "40,16,60", 0.5);
  const flareTex = ringTexture(PIXI, 320, "190,230,255");

  const back = new PIXI.Graphics();
  const bossC = new PIXI.Container();
  const boltLayer = new PIXI.Container();
  const lightFx = new PIXI.Container();
  app.stage.addChild(back, bossC, boltLayer, lightFx);
  if (budget.bloom) {
    boltLayer.filters = [new filters.AdvancedBloomFilter({ threshold: 0.2, bloomScale: 1.15, blur: 7, quality: budget.tier === "high" ? 5 : 4 })];
    lightFx.filters = [new filters.AdvancedBloomFilter({ threshold: 0.2, bloomScale: 1.2, blur: 8, quality: budget.tier === "high" ? 5 : 4 })];
  }

  // the dark presence at the top
  const boss = new PIXI.Sprite(bossTex);
  boss.anchor.set(0.5);
  const bossEyes = new PIXI.Graphics();
  bossC.addChild(boss, bossEyes);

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
  const hitDot = new PIXI.Graphics();
  hitDot.circle(0, 0, CORE_R).fill({ color: 0xffffff });
  hitDot.alpha = 0;
  const grazeRing = new PIXI.Graphics();
  grazeRing.circle(0, 0, GRAZE_R).stroke({ color: 0x9fd8ff, width: 1.5, alpha: 0.5 });
  grazeRing.alpha = 0;
  gloamC.addChild(gGlow, gLant, gBody, gEyes, grazeRing, hitDot);
  lightFx.addChild(gloamC);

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
    boss.position.set(bx, by);
    boss.scale.set(Math.max(1, VW / 700));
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
  let patternTimer = 0.8;
  let spiralAngle = 0;
  let spiralTick = 0;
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

  const phase = () => Math.floor(elapsed / 16);

  function emit(x: number, y: number, ang: number, speed: number, r = 7) {
    if (bolts.length >= BOLT_CAP) return;
    let b = pool.pop();
    if (!b) {
      const s = new PIXI.Sprite(boltTex);
      s.anchor.set(0.5);
      boltLayer.addChild(s);
      b = { x, y, vx: 0, vy: 0, r, grazed: false, active: true, s };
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
    b.s.scale.set((r * 2) / 40 * 1.3);
    bolts.push(b);
  }

  function firePattern() {
    const ph = phase();
    const sp = 150 + ph * 16;
    const pick = rng();
    if (pick < 0.4) {
      // radial burst
      const n = 10 + ph * 3;
      const off = rng() * Math.PI * 2;
      for (let i = 0; i < n; i++) emit(bx, by, off + (i / n) * Math.PI * 2, sp, 7);
      sfx.flare();
    } else if (pick < 0.72) {
      // aimed spread at Gloam
      const base = Math.atan2(gy - by, gx - bx);
      const n = 3 + Math.floor(ph / 2);
      for (let i = 0; i < n; i++) emit(bx, by, base + (i - (n - 1) / 2) * 0.16, sp + 50, 7);
      sfx.strike();
    } else {
      // a wall from a random edge with a gap
      const fromTop = rng() < 0.5;
      const gap = MARGIN + rng() * (VW - 2 * MARGIN);
      const count = 14 + ph * 2;
      for (let i = 0; i < count; i++) {
        const x = MARGIN + (i / count) * (VW - 2 * MARGIN);
        if (Math.abs(x - gap) < 70) continue;
        emit(x, fromTop ? -10 : VH + 10, fromTop ? Math.PI / 2 : -Math.PI / 2, sp * 0.8, 7);
      }
    }
  }

  function clearBolts(cx: number, cy: number, radius: number) {
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      if (Math.hypot(b.x - cx, b.y - cy) < radius) {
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
    clearBolts(gx, gy, Math.hypot(VW, VH));
    invuln = Math.max(invuln, 0.9);
    flareRing.visible = true;
    flareRing.position.set(gx, gy);
    flares.push({ life: 0.5 });
    shake = Math.max(shake, 10);
    sfx.resolve();
    onEvent({ t: "flare" });
  }

  function hit() {
    if (invuln > 0) return;
    lives--;
    invuln = 1.5;
    shake = 18;
    grazeCombo = 0;
    clearBolts(gx, gy, 170);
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

  function step(dt: number) {
    if (!running || over) return;
    elapsed += dt;
    if (invuln > 0) invuln -= dt;
    if (grazeCd > 0) grazeCd -= dt;
    score += dt * 100;

    // movement
    const speed = focus ? 185 : 440;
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
      patternTimer = clamp(1.5 - phase() * 0.11, 0.55, 1.5);
    }
    if (phase() >= 2) {
      spiralTick -= dt;
      if (spiralTick <= 0) {
        spiralTick = 0.07;
        spiralAngle += 0.4;
        const arms = 2 + Math.min(3, Math.floor(phase() / 3));
        for (let a = 0; a < arms; a++) emit(bx, by, spiralAngle + (a / arms) * Math.PI * 2, 150 + phase() * 10, 6);
      }
    }

    // bolts
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.s.position.set(b.x, b.y);
      const d = Math.hypot(b.x - gx, b.y - gy);
      if (d < CORE_R + b.r) {
        hit();
        if (over) return;
      } else if (!b.grazed && d < (focus ? GRAZE_R + 8 : GRAZE_R) + b.r) {
        b.grazed = true;
        if (grazeCd <= 0) {
          grazeCombo++;
          grazeCd = 0.04;
        }
        focusMeter = clamp(focusMeter + 0.05, 0, 1);
        score += 20;
        onEvent({ t: "graze", combo: grazeCombo });
      }
      if (b.x < -40 || b.x > VW + 40 || b.y < -40 || b.y > VH + 40) {
        b.active = false;
        b.s.visible = false;
        bolts.splice(i, 1);
        pool.push(b);
      }
    }

    // ---- draw ----
    back.clear();
    const dang = clamp(elapsed / 120, 0, 1);
    back.rect(0, 0, VW, VH).fill({ color: 0x070611 });
    back.rect(0, 0, VW, VH * 0.3).fill({ color: (Math.round(30 + dang * 40) << 16) | (10 << 8) | 40, alpha: 0.4 });

    bossEyes.clear();
    const bp = 1 + Math.sin(elapsed * 2) * 0.04;
    boss.scale.set(Math.max(1, VW / 700) * bp);
    boss.alpha = 0.6 + Math.sin(elapsed * 2) * 0.08;
    for (let i = 0; i < 2; i++) {
      bossEyes.ellipse(bx - 26 + i * 52, by, 7, 9).fill({ color: 0xc060ff, alpha: 0.8 });
    }

    gloamC.position.set(gx, gy);
    gloamC.alpha = invuln > 0 ? 0.45 + Math.sin(invuln * 42) * 0.35 : 1;
    gLant.scale.set(1 + focusMeter * 0.3);
    hitDot.alpha = focus ? 0.9 : 0;
    grazeRing.alpha = focus ? 0.5 : 0;

    for (let i = flares.length - 1; i >= 0; i--) {
      const f = flares[i];
      f.life -= dt;
      const t = 1 - f.life / 0.5;
      flareRing.scale.set(0.2 + t * 2.2);
      flareRing.alpha = 1 - t;
      if (f.life <= 0) {
        flareRing.visible = false;
        flares.splice(i, 1);
      }
    }

    if (shake > 0.1 && !reduced) {
      shake *= Math.exp(-dt / 0.12);
      app.stage.position.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    } else app.stage.position.set(0, 0);

    hudAcc += dt;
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

  const api: GameApi = {
    async start() {
      if (running) return;
      over = false;
      for (const b of bolts) {
        b.s.visible = false;
        pool.push(b);
      }
      bolts.length = 0;
      gx = VW / 2;
      gy = VH * 0.72;
      focus = false;
      focusMeter = 0;
      lives = 3;
      invuln = 1;
      elapsed = 0;
      score = 0;
      grazeCombo = 0;
      patternTimer = 1;
      spiralAngle = 0;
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
