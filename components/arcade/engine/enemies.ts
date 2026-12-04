// Enemies: the spawn director (a designed 5-minute curve), per-kind AI, the splitter, elite waves,
// and THE DROWN boss state machine. Enemies live in the pools; sprites are reused per slot.

import { ARENA, ENEMY, UNLOCK, SPAWN, RUN_SECONDS, ELITE_TIMES, BOSS_TIME, BOSS, TENDRIL, type EnemyKind } from "./config";
import type { GameState } from "./state";
import { ENEMY_KINDS } from "./state";
import { addShake, screenFlash } from "./juice";
import { burstSparks, killEnemy } from "./collision";
import * as sfx from "@/components/codex/sound";

function kindIndex(k: EnemyKind): number {
  return ENEMY_KINDS.indexOf(k);
}

function liveEnemyCap(g: GameState): number {
  return Math.floor(180 * g.budget.particles);
}

function countActive(g: GameState): number {
  const p = g.pools;
  let n = 0;
  for (let i = 0; i < p.ecount; i++) if (p.eactive[i]) n++;
  return n;
}

export function spawnEnemy(g: GameState, kind: EnemyKind, x: number, y: number): number {
  const p = g.pools;
  if (countActive(g) >= liveEnemyCap(g)) return -1;
  let slot = -1;
  for (let i = 0; i < p.ecount; i++) {
    if (!p.eactive[i]) {
      slot = i;
      break;
    }
  }
  if (slot === -1) return -1;
  const def = ENEMY[kind];
  p.eactive[slot] = 1;
  p.ekind[slot] = kindIndex(kind);
  p.ex[slot] = x;
  p.ey[slot] = y;
  p.evx[slot] = 0;
  p.evy[slot] = 0;
  p.ehp[slot] = def.hp;
  p.emaxhp[slot] = def.hp;
  p.eradius[slot] = def.radius;
  p.espeed[slot] = def.speed;
  p.edrop[slot] = def.drop;
  p.eflash[slot] = 0;
  p.etimer[slot] = 0;

  let s = p.esprite[slot];
  let rim = p.erim[slot];
  if (!s) {
    s = new g.PIXI.Sprite(g.tex.shadow);
    s.anchor.set(0.5);
    p.esprite[slot] = s;
    g.layers.shadows.addChild(s);
  }
  if (!rim) {
    rim = new g.PIXI.Sprite(g.tex.shadowRim);
    rim.anchor.set(0.5);
    rim.blendMode = "add";
    p.erim[slot] = rim;
    g.layers.shadows.addChildAt(rim, 0);
  }
  // bind the painted creature for this kind (hulk-ish = the big beast, the rest = the small wisp)
  const spawnPaint = def.radius >= 34 ? g.tex.shadowBig : g.tex.shadowSmall;
  if (spawnPaint) s.texture = spawnPaint;
  const sc = def.radius / 40;
  s.scale.set(sc);
  s.tint = def.color;
  s.alpha = 0.95;
  s.visible = true;
  s.position.set(x, y);
  rim.scale.set(sc * 1.1);
  rim.alpha = 0.25;
  rim.visible = true;
  rim.position.set(x, y);
  return slot;
}

function edgeSpawnPos(g: GameState): { x: number; y: number } {
  const edge = Math.floor(g.rng() * 4);
  const m = 60;
  if (edge === 0) return { x: -m, y: g.rng() * ARENA.h };
  if (edge === 1) return { x: ARENA.w + m, y: g.rng() * ARENA.h };
  if (edge === 2) return { x: g.rng() * ARENA.w, y: -m };
  return { x: g.rng() * ARENA.w, y: ARENA.h + m };
}

/** which kinds are unlocked at time t, with weights shifting toward harder ones over time. */
function pickKind(g: GameState): EnemyKind {
  const t = g.time;
  const choices: { k: EnemyKind; w: number }[] = [];
  const prog = t / RUN_SECONDS;
  if (t >= UNLOCK.creeper) choices.push({ k: "creeper", w: Math.max(0.3, 1.4 - prog) });
  if (t >= UNLOCK.wisp) choices.push({ k: "wisp", w: 0.6 + prog });
  if (t >= UNLOCK.hulk) choices.push({ k: "hulk", w: 0.3 + prog * 0.6 });
  if (t >= UNLOCK.splitter) choices.push({ k: "splitter", w: 0.3 + prog * 0.5 });
  const total = choices.reduce((s, c) => s + c.w, 0);
  let r = g.rng() * total;
  for (const c of choices) {
    r -= c.w;
    if (r <= 0) return c.k;
  }
  return "creeper";
}

export function splitInto(g: GameState, x: number, y: number) {
  for (let i = 0; i < 2; i++) {
    const a = g.rng() * Math.PI * 2;
    spawnEnemy(g, "creeper", x + Math.cos(a) * 20, y + Math.sin(a) * 20);
  }
}

export function stepDirector(g: GameState, dt: number) {
  g.time += dt;

  // elite waves
  for (let i = 0; i < ELITE_TIMES.length; i++) {
    if (!g.eliteDone[i] && g.time >= ELITE_TIMES[i]) {
      g.eliteDone[i] = true;
      runEliteWave(g);
    }
  }

  // boss
  if (!g.bossSpawned && g.time >= BOSS_TIME) {
    g.bossSpawned = true;
    spawnBoss(g);
  }

  // normal spawns (paused during boss)
  if (!g.boss.active) {
    g.spawnTimer -= dt;
    if (g.spawnTimer <= 0) {
      const prog = Math.min(1, g.time / RUN_SECONDS);
      const interval = SPAWN.startInterval + (SPAWN.endInterval - SPAWN.startInterval) * prog;
      g.spawnTimer = interval;
      const batch = 1 + (g.rng() < prog ? 1 : 0);
      for (let b = 0; b < batch; b++) {
        const k = pickKind(g);
        const pos = edgeSpawnPos(g);
        if (k === "gloomhound") continue;
        spawnEnemy(g, k, pos.x, pos.y);
      }
      // gloomhound packs after unlock
      if (g.time >= UNLOCK.gloomhound && g.rng() < 0.12) {
        const pos = edgeSpawnPos(g);
        for (let h = 0; h < 5; h++) spawnEnemy(g, "gloomhound", pos.x + (g.rng() - 0.5) * 80, pos.y + (g.rng() - 0.5) * 80);
      }
    }
  }
}

function runEliteWave(g: GameState) {
  g.vignette = 1;
  screenFlash(g, 0.15);
  addShake(g, 8);
  sfx.miss();
  g.emit({ t: "banner", text: "the dark closes in" });
  // ring of shadows closing inward — count is independent of the GPU budget (a weak device shouldn't be EASIER),
  // and it's a touch smaller + spawns farther out so a mid-level player gets a beat to react (was 16*budget+6 ≈ 22)
  const n = 16;
  const r = Math.min(ARENA.w, ARENA.h) * 0.58;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + g.rng() * 0.2;
    spawnEnemy(g, g.rng() < 0.45 ? "wisp" : "creeper", g.gx + Math.cos(a) * r, g.gy + Math.sin(a) * r);
  }
}

export function stepEnemies(g: GameState, dt: number) {
  const p = g.pools;
  for (let i = 0; i < p.ecount; i++) {
    if (!p.eactive[i]) continue;
    const kind = ENEMY_KINDS[p.ekind[i]];
    const dx = g.gx - p.ex[i];
    const dy = g.gy - p.ey[i];
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d;
    const uy = dy / d;
    const sp = p.espeed[i];

    // knockback decay (applied velocity beyond steering)
    p.evx[i] *= 0.86;
    p.evy[i] *= 0.86;

    let mvx = ux * sp;
    let mvy = uy * sp;

    if (kind === "wisp" || kind === "bossAdd") {
      // zig-zag: perpendicular wobble
      p.etimer[i] += dt;
      const perp = Math.sin(p.etimer[i] * 6) * 0.8;
      mvx += -uy * sp * perp;
      mvy += ux * sp * perp;
    } else if (kind === "hulk") {
      // telegraph a lunge when close
      p.etimer[i] -= dt;
      if (d < 260 && p.etimer[i] <= 0) {
        p.etimer[i] = 2.2; // wind-up + charge cycle marker
      }
      if (p.etimer[i] > 1.7) {
        // 0.5s wind-up: stop
        mvx = 0;
        mvy = 0;
        p.eflash[i] = Math.max(p.eflash[i], 0.05);
      } else if (p.etimer[i] > 1.2) {
        // charge
        mvx = ux * sp * 4;
        mvy = uy * sp * 4;
      }
    } else if (kind === "gloomhound") {
      // circle-strafe
      p.etimer[i] += dt;
      const tangential = d > 180 ? 1 : -0.4;
      mvx = (ux + -uy * tangential) * sp * 0.8;
      mvy = (uy + ux * tangential) * sp * 0.8;
    }

    p.ex[i] += (mvx + p.evx[i]) * dt;
    p.ey[i] += (mvy + p.evy[i]) * dt;

    if (p.eflash[i] > 0) p.eflash[i] -= dt;

    const s = p.esprite[i];
    const rim = p.erim[i];
    if (s) {
      s.position.set(p.ex[i], p.ey[i]);
      const pulse = 1 + Math.sin(performance.now() / 300 + i) * 0.04;
      const paint = p.eradius[i] >= 34 ? g.tex.shadowBig : g.tex.shadowSmall;
      if (paint) {
        // painted creature: keep it upright (gentle sway, not a spin), its own colours, white on hit
        s.rotation = Math.sin(performance.now() / 600 + i) * 0.1;
        s.tint = 0xffffff;
        s.scale.set(((p.eradius[i] * 2 * 1.5) / (paint.height || 300)) * pulse * (p.eflash[i] > 0 ? 1.08 : 1));
      } else {
        s.rotation += dt * 0.4;
        s.tint = p.eflash[i] > 0 ? 0xffffff : ENEMY[kind].color;
        s.scale.set((p.eradius[i] / 40) * pulse);
      }
    }
    if (rim) rim.position.set(p.ex[i], p.ey[i]);
  }

  if (g.boss.active) stepBoss(g, dt);
}

// ---------- THE DROWN ----------
function spawnBoss(g: GameState) {
  const b = g.boss;
  b.active = true;
  b.x = ARENA.w / 2;
  b.y = ARENA.h / 2 - 300;
  b.hp = BOSS.hp;
  b.maxhp = BOSS.hp;
  b.phase = 1;
  b.open = 0;
  b.slamTimer = 3;
  b.spitTimer = 1.5;
  b.tendrilAngle = 0;
  b.flash = 0;

  const cont = new g.PIXI.Container();
  const maw = new g.PIXI.Sprite(g.tex.bossMaw ?? g.tex.shadow);
  maw.anchor.set(0.5);
  if (g.tex.bossMaw) {
    maw.scale.set(560 / (g.tex.bossMaw.height || 1020)); // the painted shadow-maw as THE DROWN
  } else {
    maw.scale.set(5);
    maw.tint = 0x15081e;
  }
  cont.addChild(maw);
  // phase-3 tendril, drawn as a glowing swept line so the player can read and weave through it
  const tendril = new g.PIXI.Graphics();
  tendril.blendMode = "add";
  tendril.visible = false;
  cont.addChild(tendril);
  b.tendril = tendril;

  const core = new g.PIXI.Sprite(g.tex.bossEye);
  core.anchor.set(0.5);
  core.scale.set(1.4);
  core.visible = false;
  cont.addChild(core);
  b.core = core;
  b.eyes = [];
  for (let i = 0; i < 4; i++) {
    const e = new g.PIXI.Sprite(g.tex.bossEye);
    e.anchor.set(0.5);
    e.scale.set(0.6);
    cont.addChild(e);
    b.eyes.push(e);
  }
  g.layers.shadows.addChild(cont);
  b.sprite = cont;

  // boss intro: letterbox + rumble (letterbox drawn by game.ts overlay toggle via banner)
  screenFlash(g, 0.2);
  addShake(g, 10);
  sfx.flare();
  g.emit({ t: "banner", text: "THE DROWN rises" });
}

function stepBoss(g: GameState, dt: number) {
  const b = g.boss;
  if (!b.sprite) return;

  // phase transitions
  const frac = b.hp / b.maxhp;
  if (frac <= BOSS.phase3At) b.phase = 3;
  else if (frac <= BOSS.phase2At) b.phase = 2;

  // slow approach
  const dx = g.gx - b.x;
  const dy = g.gy - b.y;
  const d = Math.hypot(dx, dy) || 1;
  const approach = 24;
  b.x += (dx / d) * approach * dt;
  b.y += (dy / d) * approach * dt;

  // spit wisps
  b.spitTimer -= dt;
  if (b.spitTimer <= 0) {
    b.spitTimer = b.phase >= 2 ? 1.1 : 1.8;
    spawnEnemy(g, "bossAdd", b.x + (g.rng() - 0.5) * 120, b.y + 80);
  }

  // slam (phase 2+): telegraphed shockwave ring you dash over; opens the core
  if (b.phase >= 2) {
    b.slamTimer -= dt;
    if (b.slamTimer <= 0) {
      b.slamTimer = 4.5;
      doSlam(g);
    }
  }
  if (b.open > 0) b.open -= dt;

  // tendril sweep (phase 3): a slow rotating beam of dark light you WEAVE THROUGH. The key fix:
  // it's now DRAWN as a glowing swept line (it used to be an invisible point that ate a life for no
  // reason). It pulses — dim while winding up, bright + lethal on the beat — so it's fair and readable.
  if (b.phase >= 3 && b.tendril) {
    b.tendrilAngle += dt * 0.9; // ~7s/rev — slow enough to step around
    const cycle = (Math.sin(performance.now() / 650) + 1) / 2; // 0..1 telegraph pulse
    const hot = cycle > 0.72; // only lethal on the bright beat
    const len = TENDRIL.length;
    const cos = Math.cos(b.tendrilAngle);
    const sin = Math.sin(b.tendrilAngle);

    // draw in the boss's LOCAL space (the tendril Graphics is a child of b.sprite at b.x,b.y)
    const tnd = b.tendril;
    tnd.visible = true;
    tnd.clear();
    const glow = 0.18 + cycle * 0.5;
    const col = hot ? 0xff5f8a : 0x8a3fb0;
    // a soft wide underlay + a crisp core line so it reads as a beam, not a hairline
    tnd.moveTo(0, 0).lineTo(cos * len, sin * len).stroke({ color: col, width: TENDRIL.width * 2.4, alpha: glow * 0.4 });
    tnd.moveTo(0, 0).lineTo(cos * len, sin * len).stroke({ color: hot ? 0xffd0e0 : 0xc79af0, width: TENDRIL.width, alpha: 0.35 + cycle * 0.5 });

    // damage: distance from the player to the beam SEGMENT, matching what's drawn
    if (hot && g.invuln <= 0 && g.dashTime <= 0) {
      const px = g.gx - b.x;
      const py = g.gy - b.y;
      const proj = Math.max(0, Math.min(len, px * cos + py * sin)); // clamp onto the segment
      const dd = Math.hypot(px - cos * proj, py - sin * proj);
      // hitbox sits INSIDE the drawn beam (half the stroke) so a dodge that looks clear is clear
      if (dd < TENDRIL.width * 0.5) tendrilHit(g);
    }
  } else if (b.tendril && b.tendril.visible) {
    b.tendril.visible = false;
  }

  if (b.flash > 0) b.flash -= dt;

  // visuals
  b.sprite.position.set(b.x, b.y);
  for (let i = 0; i < b.eyes.length; i++) {
    const a = performance.now() / 1000 + (i / b.eyes.length) * Math.PI * 2;
    b.eyes[i].position.set(Math.cos(a) * 120, Math.sin(a) * 90 - 30);
    b.eyes[i].alpha = 0.6 + Math.sin(a * 3) * 0.3;
  }
  if (b.core) {
    b.core.visible = b.open > 0;
    b.core.tint = b.flash > 0 ? 0xffffff : 0xffd27a;
    b.core.scale.set(1.4 + Math.sin(performance.now() / 120) * 0.2);
  }

  // death
  if (b.hp <= 0) {
    defeatBoss(g);
  }
}

/** the phase-3 beam clipped you — costs a life, shoves you off the line, never chains into a second hit. */
function tendrilHit(g: GameState) {
  const b = g.boss;
  g.invuln = 0.9; // generous i-frames so one sweep can't double-dip
  g.lives -= 1;
  g.dim = 0.7;
  screenFlash(g, 0.2);
  addShake(g, 7);
  sfx.miss();
  // kick the player off the beam, perpendicular to it, so you're not left standing in the line
  const perpX = -Math.sin(b.tendrilAngle);
  const perpY = Math.cos(b.tendrilAngle);
  const side = (g.gx - b.x) * perpX + (g.gy - b.y) * perpY >= 0 ? 1 : -1;
  g.gvx += perpX * side * 320;
  g.gvy += perpY * side * 320;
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

function doSlam(g: GameState) {
  const b = g.boss;
  addShake(g, 12);
  screenFlash(g, 0.15);
  sfx.slam();
  burstSparks(g, b.x, b.y, 12, 0x6a4a9a);
  b.open = BOSS.openWindow; // core opens after the slam
  g.emit({ t: "banner", text: "the core is open" });
}

function defeatBoss(g: GameState) {
  const b = g.boss;
  b.active = false;
  // clear all adds
  const p = g.pools;
  for (let i = 0; i < p.ecount; i++) if (p.eactive[i]) killEnemy(g, i);
  if (b.sprite) {
    b.sprite.destroy({ children: true });
    b.sprite = null;
  }
  b.tendril = null;
  b.core = null;
  b.eyes = [];
  g.won = true;
  g.running = false;
}
