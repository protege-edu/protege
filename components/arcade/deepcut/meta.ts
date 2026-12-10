// localStorage meta for Deep Cut: the deepest tier you've ever reached, and runs. Read in a mount useEffect.
// (Streaks and the 30-day depth trend land with the real daily; the slice tracks your personal best depth.)

const KEY = "deepcut.meta.v1";

export interface Meta {
  bestTier: number; // 0..6, deepest ever reached
  runs: number;
}

const DEFAULT: Meta = { bestTier: 0, runs: 0 };

export function loadMeta(): Meta {
  if (typeof window === "undefined") return { ...DEFAULT };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT };
    const p = JSON.parse(raw) as Partial<Meta>;
    return { bestTier: Number(p.bestTier) || 0, runs: Number(p.runs) || 0 };
  } catch {
    return { ...DEFAULT };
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

export function recordRun(m: Meta, tier: number): { meta: Meta; newBest: boolean } {
  const newBest = tier > m.bestTier;
  const next: Meta = { bestTier: Math.max(m.bestTier, tier), runs: m.runs + 1 };
  saveMeta(next);
  return { meta: next, newBest };
}
