// localStorage meta for Spire: best height (blocks) + best score. Read in a mount useEffect.

const KEY = "spire.meta.v1";

export interface Meta {
  bestHeight: number;
  bestScore: number;
  runs: number;
}

const DEFAULT: Meta = { bestHeight: 0, bestScore: 0, runs: 0 };

export function loadMeta(): Meta {
  if (typeof window === "undefined") return { ...DEFAULT };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT };
    const p = JSON.parse(raw) as Partial<Meta>;
    return { bestHeight: Number(p.bestHeight) || 0, bestScore: Number(p.bestScore) || 0, runs: Number(p.runs) || 0 };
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

export function recordRun(m: Meta, height: number, score: number): { meta: Meta; newBest: boolean } {
  const newBest = height > m.bestHeight;
  const next: Meta = { bestHeight: Math.max(m.bestHeight, height), bestScore: Math.max(m.bestScore, score), runs: m.runs + 1 };
  saveMeta(next);
  return { meta: next, newBest };
}

export function rankFor(height: number): string {
  if (height >= 60) return "Skypiercer";
  if (height >= 25) return "Lighthouse";
  if (height > 0) return "Mason";
  return "—";
}
