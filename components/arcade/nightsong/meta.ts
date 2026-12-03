// localStorage meta for Nightsong: best score, best combo, rank, calibration offset, mode, keymap.
// No backend. Read in a mount useEffect (never during render) to avoid a hydration mismatch.

const KEY = "nightsong.meta.v1";

export type Mode = "chill" | "normal" | "night";

export interface Keymap {
  // one key char per lane (lowercased). Arrows are always aliased on top of these.
  lanes: [string, string, string, string];
}

export interface Meta {
  bestScore: number;
  bestCombo: number;
  nightUnlocked: boolean; // unlocked after one full clear
  userOffsetMs: number; // calibration + live slider, applied to judgment only
  calibrated: boolean; // has the player run calibration at least once
  mode: Mode;
  oneButton: boolean; // "hit nearest" easy toggle
  keymap: Keymap;
}

const DEFAULT: Meta = {
  bestScore: 0,
  bestCombo: 0,
  nightUnlocked: false,
  userOffsetMs: 0,
  calibrated: false,
  mode: "chill",
  oneButton: false,
  keymap: { lanes: ["d", "f", "j", "k"] },
};

function clampOffset(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(-150, Math.min(150, Math.round(n / 5) * 5));
}

export function loadMeta(): Meta {
  if (typeof window === "undefined") return { ...DEFAULT, keymap: { lanes: [...DEFAULT.keymap.lanes] } };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT, keymap: { lanes: [...DEFAULT.keymap.lanes] } };
    const p = JSON.parse(raw) as Partial<Meta> & { keymap?: Partial<Keymap> };
    const lanes = Array.isArray(p.keymap?.lanes) && p.keymap!.lanes.length === 4
      ? (p.keymap!.lanes.map((k) => String(k).toLowerCase()) as [string, string, string, string])
      : ([...DEFAULT.keymap.lanes] as [string, string, string, string]);
    const mode: Mode = p.mode === "normal" || p.mode === "night" ? p.mode : "chill";
    return {
      bestScore: Number(p.bestScore) || 0,
      bestCombo: Number(p.bestCombo) || 0,
      nightUnlocked: !!p.nightUnlocked,
      userOffsetMs: clampOffset(Number(p.userOffsetMs) || 0),
      calibrated: !!p.calibrated,
      // never start locked out: if night isn't unlocked, fall back to the chosen non-night mode
      mode: mode === "night" && !p.nightUnlocked ? "normal" : mode,
      oneButton: !!p.oneButton,
      keymap: { lanes },
    };
  } catch {
    return { ...DEFAULT, keymap: { lanes: [...DEFAULT.keymap.lanes] } };
  }
}

export function saveMeta(m: Meta) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify(m));
  } catch {
    /* no storage */
  }
}

export function setOffset(m: Meta, offsetMs: number): Meta {
  const next: Meta = { ...m, userOffsetMs: clampOffset(offsetMs), calibrated: true };
  saveMeta(next);
  return next;
}

export function setMode(m: Meta, mode: Mode): Meta {
  if (mode === "night" && !m.nightUnlocked) return m;
  const next: Meta = { ...m, mode };
  saveMeta(next);
  return next;
}

export function setOneButton(m: Meta, on: boolean): Meta {
  const next: Meta = { ...m, oneButton: on };
  saveMeta(next);
  return next;
}

/** Rank for the whole run, by the valley brightness the player earned (accuracy) + combo. */
export function rankFor(score: number, combo: number): string {
  if (score >= 90000 && combo >= 80) return "Nightsong";
  if (score >= 55000) return "Beacon";
  if (score >= 20000) return "Glow";
  if (score > 0) return "Spark";
  return "—";
}

/** Record a finished run; returns updated meta + which records were beaten. A full clear unlocks Night. */
export function recordRun(
  m: Meta,
  score: number,
  maxCombo: number,
  fullClear: boolean,
): { meta: Meta; newBestScore: boolean; newBestCombo: boolean } {
  const newBestScore = score > m.bestScore;
  const newBestCombo = maxCombo > m.bestCombo;
  const next: Meta = {
    ...m,
    bestScore: Math.max(m.bestScore, score),
    bestCombo: Math.max(m.bestCombo, maxCombo),
    nightUnlocked: m.nightUnlocked || fullClear,
  };
  saveMeta(next);
  return { meta: next, newBestScore, newBestCombo };
}

/** A date-seeded RNG seed (mulberry32-ready) so a given day's chart is repeatable but runs feel fresh. */
export function dailySeed(date = new Date()): number {
  const s = `nightsong-${date.getUTCFullYear()}-${date.getUTCMonth()}-${date.getUTCDate()}`;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
