// The shared mutable GameState — one object every system reads and writes. Entities live in typed-array
// pools (no per-frame allocation, no GC churn). Pixi display objects are kept in parallel arrays indexed
// the same way as the pools, so the sim never touches the scene graph structure on the hot path.

import type * as PixiNS from "pixi.js";
import type { EnemyKind } from "./config";
import type { Textures } from "./textures";
import type { InputState } from "./input";
import type { Budget } from "@/lib/perf/device";

type PIXI = typeof PixiNS;

export type HudEvent =
  | { t: "lives"; lives: number }
  | { t: "fireflies"; count: number }
  | { t: "timer"; seconds: number; frac: number } // run time + xp sliver fraction
  | { t: "super"; frac: number }
  | { t: "combo"; combo: number }
  | { t: "levelup"; cards: UpgradeCard[]; canReroll: boolean }
  | { t: "levelup-done" }
  | { t: "banner"; text: string }
  | { t: "gameover"; won: boolean; time: number; fireflies: number; level: number; newBest: boolean; beatBoss: boolean };

export interface UpgradeCard {
  id: string;
  name: string;
  desc: string;
  level: number; // the level you'd be taking it to
}

export interface Pools {
  // enemies
  ex: Float32Array;
  ey: Float32Array;
  evx: Float32Array;
  evy: Float32Array;
  ehp: Float32Array;
  emaxhp: Float32Array;
  ekind: Uint8Array; // index into EnemyKind list
  eflash: Float32Array; // white-flash timer
  etimer: Float32Array; // per-AI timer (wind-up, strafe phase)
  eactive: Uint8Array;
  eradius: Float32Array;
  espeed: Float32Array;
  edrop: Uint8Array;
  esprite: (PixiNS.Sprite | null)[];
  erim: (PixiNS.Sprite | null)[];
  ecount: number;

  // projectiles (bolts + blaze motes + overcharge lances)
  px: Float32Array;
  py: Float32Array;
  pvx: Float32Array;
  pvy: Float32Array;
  plife: Float32Array;
  pdmg: Float32Array;
  pknock: Float32Array;
  ppierce: Uint8Array;
  pactive: Uint8Array;
  psprite: (PixiNS.Sprite | null)[];
  pcount: number;

  // fireflies / xp motes
  fx: Float32Array;
  fy: Float32Array;
  fvx: Float32Array;
  fvy: Float32Array;
  fvac: Uint8Array; // 1 once vacuuming
  factive: Uint8Array;
  fsprite: (PixiNS.Sprite | null)[];
  fcount: number;

  // sparks (pure visual)
  sx: Float32Array;
  sy: Float32Array;
  svx: Float32Array;
  svy: Float32Array;
  slife: Float32Array;
  smax: Float32Array;
  sactive: Uint8Array;
  ssprite: (PixiNS.Sprite | null)[];
  scount: number;
}

export const ENEMY_KINDS: EnemyKind[] = ["creeper", "wisp", "hulk", "splitter", "gloomhound", "bossAdd"];

export interface Upgrades {
  blaze: number; // extra blaze motes
  orbit: number; // orbit lantern count
  blast: number; // light blast level
  dash: number; // dash mastery level
  vacuum: number; // vacuum range level
  splitBolt: number; // extra aimed bolts
  speed: number; // lumen core speed
  extraLife: number; // lumen core life (applied once at pick)
  fireRate: number; // lumen core fire rate
  overcharge: number;
  greed: number; // firefly super-charge bonus
  secondWindUsed: boolean;
  secondWindOwned: boolean;
}

export interface Boss {
  active: boolean;
  x: number;
  y: number;
  hp: number;
  maxhp: number;
  phase: 1 | 2 | 3;
  open: number; // >0 = core vulnerable window
  slamTimer: number;
  spitTimer: number;
  tendrilAngle: number;
  flash: number;
  sprite: PixiNS.Container | null;
  eyes: PixiNS.Sprite[];
  core: PixiNS.Sprite | null;
  tendril: PixiNS.Graphics | null; // phase-3 sweep hazard, drawn so it's readable (not an invisible hit)
}

export interface GameState {
  PIXI: PIXI;
  app: PixiNS.Application;
  tex: Textures;
  budget: Budget;
  reduced: boolean;
  input: InputState;
  emit: (e: HudEvent) => void;

  // containers
  layers: {
    worldBg: PixiNS.Container;
    shadows: PixiNS.Container;
    motes: PixiNS.Container;
    lightFx: PixiNS.Container;
    gloam: PixiNS.Container;
    overlay: PixiNS.Container;
  };
  bgDark: PixiNS.Sprite[];
  bgLit: PixiNS.Sprite[];

  // player
  gx: number;
  gy: number;
  gvx: number;
  gvy: number;
  facing: number; // radians
  bank: number;
  lives: number;
  invuln: number;
  gloamSprite: PixiNS.Container | null;
  gloamBody: PixiNS.Sprite | null;
  lantern: PixiNS.Sprite | null;
  lanternX: number; // spring-lagged lantern head world pos
  lanternY: number;
  lvx: number;
  lvy: number;
  dashRing: PixiNS.Graphics | null;

  // dash
  dashTime: number; // remaining dash duration
  dashCd: number; // remaining cooldown
  dashDirX: number;
  dashDirY: number;
  dashHitThisDash: Set<number>;

  // weapons timers
  blazeCd: number;
  boltCd: number;
  blastCd: number;
  moteCount: number; // for overcharge every-N
  orbitAngle: number;
  orbitHitCd: number[];
  orbitSprites: PixiNS.Sprite[];

  // super
  superCharge: number; // 0..SUPER.full
  superReady: boolean;
  superSweep: number; // >0 active sweep
  lastHumThreshold: number;

  // xp
  level: number;
  xp: number;
  xpNeed: number;
  fireflies: number; // this run
  combo: number;
  comboTimer: number;

  // light power 0..1 drives bloom + valley crossfade
  lightPower: number;
  bloomFilter: { bloomScale: number; threshold: number } | null;

  // camera
  camX: number;
  camY: number;
  shake: number;
  shakeDX: number;
  shakeDY: number;
  flash: number; // white screen flash 0..1
  dim: number; // world-gutter dim 0..1
  vignette: number; // elite-wave vignette 0..1
  lastStand: number; // 0..1 eases in on your final lantern — a red heartbeat at the screen edges
  hitStop: number; // sim-pause timer
  slowmo: number; // slow-mo timer

  // director
  time: number; // seconds elapsed
  spawnTimer: number;
  running: boolean;
  paused: boolean;
  over: boolean;
  won: boolean;
  eliteDone: boolean[];
  bossSpawned: boolean;
  rng: () => number;

  // level-up state
  levelingUp: boolean;
  pendingCards: UpgradeCard[];
  rerollsLeft: number;

  boss: Boss;
  upg: Upgrades;

  pools: Pools;

  // overlay graphics
  gVignette: PixiNS.Graphics | null;
  gFlash: PixiNS.Graphics | null;
  letterTop: PixiNS.Graphics | null;
  letterBot: PixiNS.Graphics | null;
}

export function makePools(cap: number, moteCap: number, sparkCap: number): Pools {
  const f32 = (n: number) => new Float32Array(n);
  const u8 = (n: number) => new Uint8Array(n);
  return {
    ex: f32(cap), ey: f32(cap), evx: f32(cap), evy: f32(cap), ehp: f32(cap), emaxhp: f32(cap),
    ekind: u8(cap), eflash: f32(cap), etimer: f32(cap), eactive: u8(cap), eradius: f32(cap),
    espeed: f32(cap), edrop: u8(cap), esprite: new Array(cap).fill(null), erim: new Array(cap).fill(null), ecount: cap,

    px: f32(256), py: f32(256), pvx: f32(256), pvy: f32(256), plife: f32(256), pdmg: f32(256),
    pknock: f32(256), ppierce: u8(256), pactive: u8(256), psprite: new Array(256).fill(null), pcount: 256,

    fx: f32(moteCap), fy: f32(moteCap), fvx: f32(moteCap), fvy: f32(moteCap), fvac: u8(moteCap),
    factive: u8(moteCap), fsprite: new Array(moteCap).fill(null), fcount: moteCap,

    sx: f32(sparkCap), sy: f32(sparkCap), svx: f32(sparkCap), svy: f32(sparkCap), slife: f32(sparkCap),
    smax: f32(sparkCap), sactive: u8(sparkCap), ssprite: new Array(sparkCap).fill(null), scount: sparkCap,
  };
}
