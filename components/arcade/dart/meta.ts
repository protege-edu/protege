// localStorage meta for Dart: furthest distance ever, and runs. Read in a mount useEffect.

const KEY = "dart.meta.v1";

export interface Meta {
  best: number; // furthest distance ever
  runs: number;
}

const DEFAULT: Meta = { best: 0, runs: 0 };

export function loadMeta(): Meta {
  if (typeof window === "undefined") return { ...DEFAULT };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT };
    const p = JSON.parse(raw) as Partial<Meta>;
    return { best: Number(p.best) || 0, runs: Number(p.runs) || 0 };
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

export function recordRun(m: Meta, distance: number): { meta: Meta; newBest: boolean } {
  const newBest = distance > m.best;
  const next: Meta = { best: Math.max(m.best, distance), runs: m.runs + 1 };
  saveMeta(next);
  return { meta: next, newBest };
}
