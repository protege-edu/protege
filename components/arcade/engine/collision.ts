// Collision: projectile→enemy (with knockback + flash), orbit→enemy, dash-through chain, player contact
// damage, and reaping dead enemies into firefly drops. Broadphase uses a uniform grid over the arena.

import { ARENA, ORBIT, PLAYER_RADIUS, HIT_IFRAMES, HIT_KNOCKBACK } from "./config";
import type { GameState } from "./state";
import { ENEMY_KINDS } from "./state";
import { spawnFireflies } from "./fireflies";
import { dashChainRefund } from "./dash";
import { addSuperCharge } from "./weapons";
import { addShake, hitStop, screenFlash, camPunch } from "./juice";
import { splitInto } from "./enemies";
import * as sfx from "@/components/codex/sound";

const CELL = 120;
const COLS = Math.ceil(ARENA.w / CELL);
const ROWS = Math.ceil(ARENA.h / CELL);
const grid: number[][] = Array.from({ length: COLS * ROWS }, () => []);

function rebuildGrid(g: GameState) {
  for (const cell of grid) cell.length = 0;
  const p = g.pools;
  for (let i = 0; i < p.ecount; i++) {
    if (!p.eactive[i]) continue;
    const cx = Math.max(0, Math.min(COLS - 1, Math.floor(p.ex[i] / CELL)));
    const cy = Math.max(0, Math.min(ROWS - 1, Math.floor(p.ey[i] / CELL)));
    grid[cy * COLS + cx].push(i);
  }
}

function nearbyEnemies(x: number, y: number): number[] {
  const out: number[] = [];
  const cx = Math.max(0, Math.min(COLS - 1, Math.floor(x / CELL)));
  const cy = Math.max(0, Math.min(ROWS - 1, Math.floor(y / CELL)));
  for (let yy = cy - 1; yy <= cy + 1; yy++) {
    for (let xx = cx - 1; xx <= cx + 1; xx++) {
      if (xx < 0 || yy < 0 || xx >= COLS || yy >= ROWS) continue;
      const cell = grid[yy * COLS + xx];
      for (let k = 0; k < cell.length; k++) out.push(cell[k]);
    }
  }
  return out;
}

function damageEnemy(g: GameState, i: number, dmg: number, kx: number, ky: number, knock: number) {
  const p = g.pools;
  p.ehp[i] -= dmg;
  p.eflash[i] = 0.1;
  const km = Math.hypot(kx, ky) || 1;
  p.evx[i] += (kx / km) * knock;
  p.evy[i] += (ky / km) * knock;
}

export function stepCollision(g: GameState, dt: number) {
  const p = g.pools;
  rebuildGrid(g);

  // projectiles → enemies
  for (let pi = 0; pi < p.pcount; pi++) {
    if (!p.pactive[pi]) continue;
    const near = nearbyEnemies(p.px[pi], p.py[pi]);
    for (const ei of near) {
      if (!p.eactive[ei]) continue;
      const dx = p.ex[ei] - p.px[pi];
      const dy = p.ey[ei] - p.py[pi];
      const r = p.eradius[ei] + 10;
      if (dx * dx + dy * dy <= r * r) {
        damageEnemy(g, ei, p.pdmg[pi], p.pvx[pi], p.pvy[pi], p.pknock[pi]);
        if (!p.ppierce[pi]) {
          p.pactive[pi] = 0;
          const s = p.psprite[pi];
          if (s) s.visible = false;
        }
        break;
      }
    }
    // projectile → boss core
    if (g.boss.active && g.boss.open > 0 && p.pactive[pi]) {
      const dx = g.boss.x - p.px[pi];
      const dy = g.boss.y - p.py[pi];
      if (dx * dx + dy * dy < 80 * 80) {
        g.boss.hp -= p.pdmg[pi];
        g.boss.flash = 0.16;
        // the open core is the money shot — every hit should land with weight
        hitStop(g, 26);
        addShake(g, 2.5);
        burstSparks(g, p.px[pi], p.py[pi], 4, 0xffd27a);
        sfx.ding(6);
        if (!p.ppierce[pi]) {
          p.pactive[pi] = 0;
          const s = p.psprite[pi];
          if (s) s.visible = false;
        }
      }
    }
  }

  // orbit lanterns → enemies
  for (let oi = 0; oi < g.orbitSprites.length; oi++) {
    if (g.orbitHitCd[oi] > 0) continue;
    const ox = g.orbitSprites[oi].position.x;
    const oy = g.orbitSprites[oi].position.y;
    const near = nearbyEnemies(ox, oy);
    for (const ei of near) {
      if (!p.eactive[ei]) continue;
      const dx = p.ex[ei] - ox;
      const dy = p.ey[ei] - oy;
      const r = p.eradius[ei] + 24;
      if (dx * dx + dy * dy <= r * r) {
        damageEnemy(g, ei, ORBIT.damage, dx, dy, 40);
        g.orbitHitCd[oi] = ORBIT.hitCooldown;
        break;
      }
    }
  }

  // dash-through chain + player contact
  const near = nearbyEnemies(g.gx, g.gy);
  for (const ei of near) {
    if (!p.eactive[ei]) continue;
    const dx = p.ex[ei] - g.gx;
    const dy = p.ey[ei] - g.gy;
    const r = p.eradius[ei] + PLAYER_RADIUS;
    if (dx * dx + dy * dy <= r * r) {
      if (g.dashTime > 0 || g.invuln > 0) {
        if (g.dashTime > 0) dashChainRefund(g, ei, p.ex[ei], p.ey[ei]);
      } else {
        hurtPlayer(g);
      }
    }
  }

  // reap dead enemies → firefly drops
  for (let i = 0; i < p.ecount; i++) {
    if (!p.eactive[i]) continue;
    if (p.ehp[i] <= 0) {
      const kind = ENEMY_KINDS[p.ekind[i]];
      const ex = p.ex[i];
      const ey = p.ey[i];
      spawnFireflies(g, ex, ey, p.edrop[i] + 3);
      // big kills pop with more light; a tiny gold flash sells the final blow
      const big = kind === "hulk";
      burstSparks(g, ex, ey, big ? 16 : 7, big ? 0xffd27a : 0xd6ee8a);
      addSuperCharge(g, 2);
      g.combo += 1;
      g.comboTimer = 2.5;
      g.emit({ t: "combo", combo: g.combo });
      // hit-stop scales with the kill's weight; a quick freeze makes the pop land
      hitStop(g, big ? 140 : 55);
      // snap the camera a hair toward the kill, then the shake sells the burst
      const kdx = ex - g.gx;
      const kdy = ey - g.gy;
      const kd = Math.hypot(kdx, kdy) || 1;
      camPunch(g, (kdx / kd) * (big ? 7 : 3.5), (kdy / kd) * (big ? 7 : 3.5));
      addShake(g, big ? 6 : 2.5);
      if (big) screenFlash(g, 0.12);
      if (kind === "splitter") splitInto(g, ex, ey);
      killEnemy(g, i);
    }
  }

  // combo decay
  if (g.comboTimer > 0) {
    g.comboTimer -= dt;
    if (g.comboTimer <= 0 && g.combo > 0) {
      g.combo = 0;
      g.emit({ t: "combo", combo: 0 });
    }
  }
}

export function killEnemy(g: GameState, i: number) {
  const p = g.pools;
  p.eactive[i] = 0;
  const s = p.esprite[i];
  if (s) s.visible = false;
  const rim = p.erim[i];
  if (rim) rim.visible = false;
}

function hurtPlayer(g: GameState) {
  if (g.invuln > 0) return;
  g.lives -= 1;
  g.invuln = HIT_IFRAMES;
  g.dim = 0.7;
  screenFlash(g, 0.2);
  addShake(g, 6);
  sfx.miss();
  g.combo = 0;
  g.emit({ t: "combo", combo: 0 });
  // hard shove AWAY from the nearest shadow (never a random angle that could fling you into more)
  const p = g.pools;
  let nx = 0;
  let ny = 0;
  let bestD = Infinity;
  const nearby = nearbyEnemies(g.gx, g.gy);
  for (const ei of nearby) {
    if (!p.eactive[ei]) continue;
    const ddx = g.gx - p.ex[ei];
    const ddy = g.gy - p.ey[ei];
    const dd = ddx * ddx + ddy * ddy;
    if (dd < bestD) {
      bestD = dd;
      nx = ddx;
      ny = ddy;
    }
  }
  const nm = Math.hypot(nx, ny);
  if (nm > 0.001) {
    g.gvx += (nx / nm) * HIT_KNOCKBACK;
    g.gvy += (ny / nm) * HIT_KNOCKBACK;
  } else {
    const a = Math.random() * Math.PI * 2;
    g.gvx += Math.cos(a) * HIT_KNOCKBACK;
    g.gvy += Math.sin(a) * HIT_KNOCKBACK;
  }
  g.emit({ t: "lives", lives: g.lives });

  if (g.lives <= 0) {
    if (g.upg.secondWindOwned && !g.upg.secondWindUsed) {
      g.upg.secondWindUsed = true;
      g.lives = 2;
      g.invuln = 2;
      screenFlash(g, 0.7);
      sfx.resolve();
      g.emit({ t: "lives", lives: g.lives });
      g.emit({ t: "banner", text: "second wind" });
    } else {
      g.running = false;
    }
  }
}

export function burstSparks(g: GameState, x: number, y: number, n: number, tint: number) {
  const p = g.pools;
  const count = Math.max(1, Math.round(n * g.budget.particles));
  for (let k = 0; k < count; k++) {
    let slot = -1;
    for (let i = 0; i < p.scount; i++) {
      if (!p.sactive[i]) {
        slot = i;
        break;
      }
    }
    if (slot === -1) return;
    const a = Math.random() * Math.PI * 2;
    const sp = 120 + Math.random() * 220;
    p.sactive[slot] = 1;
    p.sx[slot] = x;
    p.sy[slot] = y;
    p.svx[slot] = Math.cos(a) * sp;
    p.svy[slot] = Math.sin(a) * sp;
    p.slife[slot] = 0;
    p.smax[slot] = 0.4 + Math.random() * 0.4;
    let s = p.ssprite[slot];
    if (!s) {
      s = new g.PIXI.Sprite(g.tex.spark);
      s.anchor.set(0.5);
      p.ssprite[slot] = s;
      g.layers.lightFx.addChild(s);
    }
    s.tint = tint;
    s.visible = true;
    s.alpha = 1;
    s.position.set(x, y);
  }
}

export function stepSparks(g: GameState, dt: number) {
  const p = g.pools;
  for (let i = 0; i < p.scount; i++) {
    if (!p.sactive[i]) continue;
    p.slife[i] += dt;
    p.sx[i] += p.svx[i] * dt;
    p.sy[i] += p.svy[i] * dt;
    p.svx[i] *= 0.9;
    p.svy[i] *= 0.9;
    const s = p.ssprite[i];
    if (s) {
      s.position.set(p.sx[i], p.sy[i]);
      const e = p.slife[i] / p.smax[i];
      s.alpha = Math.max(0, 1 - e);
      s.scale.set(0.3 + (1 - e) * 0.6);
    }
    if (p.slife[i] >= p.smax[i]) {
      p.sactive[i] = 0;
      if (s) s.visible = false;
    }
  }
}
