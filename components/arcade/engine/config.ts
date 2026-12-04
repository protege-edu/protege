// LANTERNFALL — all tuning constants in ONE file, so feel-tuning never means hunting through code.
// Numbers below are the "feel" of the game; the movement block especially is sacred (tune first, lock early).

export const ARENA = { w: 2200, h: 1400 } as const;

export const RUN_SECONDS = 300; // 5-minute run

// ---- MOVEMENT (the heart — tune these before anything else) ----
export const MOVE = {
  maxSpeed: 300, // px/s
  accel: 2800, // px/s^2 — reach max in ~110ms
  friction: 1900, // px/s^2 — coast ~0.18s on release
  bankDeg: 18, // max lean into a turn
  squash: 0.08, // 8% squash/stretch at full speed
  lanternLagMs: 90, // spring lag of the lantern head
  lanternStiff: 150, // spring stiffness (critically-damped feel)
  speedPerLvl: 0.07, // "Lumen: speed" upgrade: +7% max speed per level (was a dead card — wired in movement.ts)
} as const;

// ---- DASH (clutch verb + chain hook) ----
export const DASH = {
  distance: 190, // px covered
  duration: 0.14, // s
  iFrames: 0.2, // whole dash + 60ms
  cooldown: 0.62, // s — a shade snappier so dash feels like a reliable clutch verb (was 0.7)
  minBetween: 0.18, // floor so chain can't infinite-dash
  refundFrac: 0.4, // dash-through a shadow refunds 40% of cooldown
} as const;

// ---- WEAPONS ----
export const BLAZE = { interval: 0.55, speed: 420, damage: 10, knockback: 90, range: 520 } as const;
export const BOLT = { rate: 6, speed: 900, damage: 10, knockback: 140, recoil: 3 } as const;
export const ORBIT = { radius: 92, speed: 2.6, damage: 8, hitCooldown: 0.4 } as const;
export const BLAST = { interval: 3.2, radius: 150, damage: 14 } as const;
export const OVERCHARGE = { every: 8, damage: 26, pierce: true } as const;

export const SUPER = {
  chargePerMote: 1,
  chargePerKill: 2,
  full: 100,
  sweepTime: 0.6,
  eliteDamage: 60,
} as const;

export const LIVES = 3;
export const HIT_IFRAMES = 0.6;
export const HIT_KNOCKBACK = 360;

// ---- FIREFLIES / XP ----
export const XP = {
  vacuumRange: 70,
  base: 5, // motes for level 1→2
  growth: 1.45, // each level +45%
  moteSpeed: 520,
} as const;

// ---- ENEMIES ----
export type EnemyKind = "creeper" | "wisp" | "hulk" | "splitter" | "gloomhound" | "bossAdd";

export const ENEMY: Record<EnemyKind, { hp: number; speed: number; radius: number; drop: number; color: number }> = {
  creeper: { hp: 10, speed: 66, radius: 22, drop: 1, color: 0x2a1836 },
  wisp: { hp: 8, speed: 172, radius: 16, drop: 1, color: 0x1f2240 },
  hulk: { hp: 40, speed: 55, radius: 42, drop: 3, color: 0x241028 },
  splitter: { hp: 24, speed: 90, radius: 26, drop: 2, color: 0x301a3a },
  gloomhound: { hp: 14, speed: 220, radius: 18, drop: 1, color: 0x14233a },
  bossAdd: { hp: 8, speed: 185, radius: 16, drop: 1, color: 0x1f2240 },
};

// unlock times (seconds into the run)
export const UNLOCK = { creeper: 0, wisp: 50, hulk: 95, splitter: 150, gloomhound: 210 } as const;

// spawn interval ramps from easy → frantic over the run
export const SPAWN = { startInterval: 1.6, endInterval: 0.35 } as const;

// elite waves + boss timing
export const ELITE_TIMES = [120, 240] as const;
export const BOSS_TIME = 300;

export const BOSS = {
  hp: 900,
  coreRadius: 70,
  openWindow: 2.0, // s core is vulnerable after a slam
  phase2At: 0.66, // hp fraction
  phase3At: 0.33,
} as const;

// phase-3 sweeping beam: drawn + telegraphed so it's a fair weave, not an invisible hit
export const TENDRIL = { length: 520, width: 54 } as const;

// ---- CAMERA ----
export const CAM = { lerpTau: 0.06, deadzone: 90 } as const;

// ---- PLAYER BODY ----
export const PLAYER_RADIUS = 24;

// ---- COLORS ----
export const PALETTE = {
  bg: 0x0a0812,
  gloamBody: 0x3a4a6b,
  gloamRim: 0x7fa8d8,
  lanternGold: 0xffd27a,
  lanternCore: 0xfff2c8,
  firefly: 0xd6ee8a,
  bolt: 0xfff2c8,
  blaze: 0xffe6a8,
  super: 0xffffff,
} as const;
