// Weapons: passive auto-blaze (fires at nearest shadow), the active aimed Light Bolt (hold to fire),
// orbit lanterns (contact damage), periodic Light Blast, Overcharge piercing lance, and the SUPERNOVA.

import { BLAZE, BOLT, ORBIT, BLAST, OVERCHARGE, SUPER, ARENA } from "./config";
import type { GameState } from "./state";
import { addShake, hitStop, screenFlash, slowmo, camPunch } from "./juice";
import { burstSparks } from "./collision";
import * as sfx from "@/components/codex/sound";

/** find the nearest active enemy within range of (x,y); returns index or -1. */
function nearestEnemy(g: GameState, x: number, y: number, range: number): number {
  const p = g.pools;
  let best = -1;
  let bestD = range * range;
  for (let i = 0; i < p.ecount; i++) {
    if (!p.eactive[i]) continue;
    const dx = p.ex[i] - x;
    const dy = p.ey[i] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  // boss counts as a target too
  if (g.boss.active && best === -1) {
    const dx = g.boss.x - x;
    const dy = g.boss.y - y;
    if (dx * dx + dy * dy < range * range) return -2; // sentinel: boss
  }
  return best;
}

function spawnProjectile(g: GameState, x: number, y: number, vx: number, vy: number, dmg: number, knock: number, pierce: boolean, tex = g.tex.bolt, scale = 0.9, tint = 0xffffff) {
  const p = g.pools;
  for (let i = 0; i < p.pcount; i++) {
    if (p.pactive[i]) continue;
    p.pactive[i] = 1;
    p.px[i] = x;
    p.py[i] = y;
    p.pvx[i] = vx;
    p.pvy[i] = vy;
    p.pdmg[i] = dmg;
    p.pknock[i] = knock;
    p.ppierce[i] = pierce ? 1 : 0;
    p.plife[i] = 2.2;
    let s = p.psprite[i];
    if (!s) {
      s = new g.PIXI.Sprite(tex);
      s.anchor.set(0.5);
      p.psprite[i] = s;
      g.layers.lightFx.addChild(s);
    } else {
      s.texture = tex;
    }
    s.visible = true;
    s.scale.set(scale);
    s.tint = tint;
    s.position.set(x, y);
    return;
  }
}

export function stepWeapons(g: GameState, dt: number) {
  const lx = g.lanternX;
  const ly = g.lanternY;

  // --- auto-blaze ---
  g.blazeCd -= dt;
  const interval = BLAZE.interval / (1 + g.upg.fireRate * 0.12);
  if (g.blazeCd <= 0) {
    const tgt = nearestEnemy(g, lx, ly, BLAZE.range);
    if (tgt !== -1) {
      g.blazeCd = interval;
      const shots = 1 + g.upg.blaze;
      const tx = tgt === -2 ? g.boss.x : g.pools.ex[tgt];
      const ty = tgt === -2 ? g.boss.y : g.pools.ey[tgt];
      const base = Math.atan2(ty - ly, tx - lx);
      for (let s = 0; s < shots; s++) {
        const spread = shots > 1 ? (s - (shots - 1) / 2) * 0.22 : 0;
        const a = base + spread;
        const overcharged = g.upg.overcharge > 0 && ++g.moteCount % OVERCHARGE.every === 0;
        spawnProjectile(
          g, lx, ly,
          Math.cos(a) * BLAZE.speed, Math.sin(a) * BLAZE.speed,
          overcharged ? OVERCHARGE.damage : BLAZE.damage,
          BLAZE.knockback, overcharged,
          g.tex.blaze, overcharged ? 1.3 : 0.85, overcharged ? 0xfff2c8 : 0xffe6a8,
        );
      }
    }
  }

  // --- aimed Light Bolt (hold to fire) ---
  g.boltCd -= dt;
  const wantFire = g.input.firing;
  if (wantFire && g.boltCd <= 0) {
    g.boltCd = 1 / (BOLT.rate * (1 + g.upg.fireRate * 0.1));
    let ax = g.input.aimX;
    let ay = g.input.aimY;
    if (!g.input.aiming) {
      // keyboard "hold F": fire at nearest
      const tgt = nearestEnemy(g, lx, ly, BLAZE.range * 1.4);
      if (tgt === -1) {
        ax = Math.cos(g.facing);
        ay = Math.sin(g.facing);
      } else {
        const tx = tgt === -2 ? g.boss.x : g.pools.ex[tgt];
        const ty = tgt === -2 ? g.boss.y : g.pools.ey[tgt];
        const a = Math.atan2(ty - ly, tx - lx);
        ax = Math.cos(a);
        ay = Math.sin(a);
      }
    }
    const bolts = 1 + g.upg.splitBolt;
    const baseA = Math.atan2(ay, ax);
    for (let b = 0; b < bolts; b++) {
      const spread = bolts > 1 ? (b - (bolts - 1) / 2) * 0.14 : 0;
      const a = baseA + spread;
      spawnProjectile(g, lx, ly, Math.cos(a) * BOLT.speed, Math.sin(a) * BOLT.speed, BOLT.damage, BOLT.knockback, false, g.tex.bolt, 1, 0xfff2c8);
    }
    // recoil
    g.gvx -= Math.cos(baseA) * BOLT.recoil * 10 * dt;
    g.gvy -= Math.sin(baseA) * BOLT.recoil * 10 * dt;
    sfx.strike();
  }

  // --- orbit lanterns ---
  const orbitN = g.upg.orbit;
  while (g.orbitSprites.length < orbitN) {
    const s = new g.PIXI.Sprite(g.tex.lantern);
    s.anchor.set(0.5);
    s.scale.set(0.45);
    s.tint = 0xffe6a8;
    g.layers.lightFx.addChild(s);
    g.orbitSprites.push(s);
    g.orbitHitCd.push(0);
  }
  while (g.orbitSprites.length > orbitN) {
    g.orbitSprites.pop()?.destroy();
    g.orbitHitCd.pop();
  }
  if (orbitN > 0) {
    g.orbitAngle += dt * ORBIT.speed;
    for (let i = 0; i < orbitN; i++) {
      const a = g.orbitAngle + (i / orbitN) * Math.PI * 2;
      const ox = g.gx + Math.cos(a) * ORBIT.radius;
      const oy = g.gy + Math.sin(a) * ORBIT.radius;
      g.orbitSprites[i].position.set(ox, oy);
      if (g.orbitHitCd[i] > 0) g.orbitHitCd[i] -= dt;
    }
  }

  // --- light blast ---
  if (g.upg.blast > 0) {
    g.blastCd -= dt;
    if (g.blastCd <= 0) {
      g.blastCd = BLAST.interval;
      doBlast(g);
    }
  }

  // --- projectiles integrate ---
  const p = g.pools;
  for (let i = 0; i < p.pcount; i++) {
    if (!p.pactive[i]) continue;
    p.px[i] += p.pvx[i] * dt;
    p.py[i] += p.pvy[i] * dt;
    p.plife[i] -= dt;
    const s = p.psprite[i];
    if (s) {
      s.position.set(p.px[i], p.py[i]);
      s.rotation = Math.atan2(p.pvy[i], p.pvx[i]);
    }
    if (p.plife[i] <= 0 || p.px[i] < -40 || p.px[i] > ARENA.w + 40 || p.py[i] < -40 || p.py[i] > ARENA.h + 40) {
      p.pactive[i] = 0;
      if (s) s.visible = false;
    }
  }

  // --- super meter / fire ---
  stepSuper(g, dt);
}

function doBlast(g: GameState) {
  const radius = BLAST.radius + g.upg.blast * 30;
  const dmg = BLAST.damage + g.upg.blast * 4;
  const p = g.pools;
  for (let i = 0; i < p.ecount; i++) {
    if (!p.eactive[i]) continue;
    const dx = p.ex[i] - g.gx;
    const dy = p.ey[i] - g.gy;
    if (dx * dx + dy * dy < radius * radius) {
      p.ehp[i] -= dmg;
      p.eflash[i] = 0.1;
    }
  }
  ringFx(g, g.gx, g.gy, radius, 0xffe6a8);
  addShake(g, 2);
}

/** a quick expanding ring visual */
export function ringFx(g: GameState, x: number, y: number, radius: number, tint: number) {
  const s = new g.PIXI.Sprite(g.tex.ring);
  s.anchor.set(0.5);
  s.position.set(x, y);
  s.tint = tint;
  s.scale.set(0.1);
  g.layers.lightFx.addChild(s);
  const start = performance.now();
  const tick = () => {
    const e = (performance.now() - start) / 400;
    if (e >= 1) {
      s.destroy();
      g.app.ticker.remove(tick);
      return;
    }
    s.scale.set((radius / 128) * e);
    s.alpha = 1 - e;
    s.rotation += 0.02;
  };
  g.app.ticker.add(tick);
}

export function addSuperCharge(g: GameState, amount: number) {
  if (g.superReady) return;
  g.superCharge = Math.min(SUPER.full, g.superCharge + amount);
  const frac = g.superCharge / SUPER.full;
  // hum louder as it nears full
  const th = Math.floor(frac * 5);
  if (th > g.lastHumThreshold) {
    g.lastHumThreshold = th;
    sfx.hum(frac);
  }
  if (g.superCharge >= SUPER.full) {
    g.superReady = true;
    sfx.flare();
  }
  g.emit({ t: "super", frac: g.superCharge / SUPER.full });
}

function stepSuper(g: GameState, dt: number) {
  if (g.superReady && g.input.superQueued) {
    g.input.superQueued = false;
    fireSupernova(g);
  }
  g.input.superQueued = false;

  if (g.superSweep > 0) {
    g.superSweep -= dt;
  }
}

function fireSupernova(g: GameState) {
  g.superReady = false;
  g.superCharge = 0;
  g.lastHumThreshold = 0;
  g.superSweep = SUPER.sweepTime;
  // THE moment: a held flash, a deep freeze, a camera punch, and the valley floods with light
  screenFlash(g, 1);
  hitStop(g, g.reduced ? 0 : 200);
  addShake(g, 16);
  camPunch(g, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
  // the supernova is literally you burning everything you've built — slam the valley to full light
  g.lightPower = Math.min(1, g.lightPower + 0.35);
  sfx.resolve();
  sfx.flare();
  g.emit({ t: "super", frac: 0 });

  // expanding ring-beam kills normal shadows, big damage to elites/boss
  const maxR = Math.hypot(g.app.screen.width, g.app.screen.height) / (g.layers.worldBg.scale.x || 1) + 400;
  const p = g.pools;
  const start = performance.now();
  const killed = new Set<number>();
  // a triple gold-and-white ring for depth, plus a shockwave of sparks at the core
  ringFx(g, g.gx, g.gy, maxR, 0xffffff);
  if (!g.reduced) {
    ringFx(g, g.gx, g.gy, maxR * 0.8, 0xffd27a);
    ringFx(g, g.gx, g.gy, maxR * 0.55, 0xfff2c8);
    burstSparks(g, g.gx, g.gy, 28, 0xfff2c8);
  }
  const tick = () => {
    const e = (performance.now() - start) / (SUPER.sweepTime * 1000);
    const r = maxR * e;
    for (let i = 0; i < p.ecount; i++) {
      if (!p.eactive[i] || killed.has(i)) continue;
      const dx = p.ex[i] - g.gx;
      const dy = p.ey[i] - g.gy;
      const d = Math.hypot(dx, dy);
      if (d <= r) {
        killed.add(i);
        p.ehp[i] = -999; // collision.ts will reap + drop
      }
    }
    if (g.boss.active) {
      const d = Math.hypot(g.boss.x - g.gx, g.boss.y - g.gy);
      if (d <= r && !killed.has(-1 as unknown as number)) {
        killed.add(-1 as unknown as number);
        g.boss.hp -= SUPER.eliteDamage;
        g.boss.flash = 0.3;
        hitStop(g, g.reduced ? 0 : 120);
        addShake(g, 10);
      }
    }
    if (e >= 1) g.app.ticker.remove(tick);
  };
  g.app.ticker.add(tick);
  // let the sweep breathe — a touch of slow-mo so the valley re-light reads
  if (!g.reduced) slowmo(g, 0.25);
}
