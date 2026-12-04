// localStorage meta for Plunge: best banked score + deepest dive. Read in a mount useEffect.

const KEY = "plunge.meta.v1";

export interface Meta {
  bestScore: number;
  bestDepth: number;
  runs: number;
}

const DEFAULT: Meta = { bestScore: 0, bestDepth: 0, runs: 0 };

export function loadMeta(): Meta {
  if (typeof window === "undefined") return { ...DEFAULT };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT };
    const p = JSON.parse(raw) as Partial<Meta>;
    return { bestScore: Number(p.bestScore) || 0, bestDepth: Number(p.bestDepth) || 0, runs: Number(p.runs) || 0 };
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

export function recordRun(m: Meta, score: number, depth: number): { meta: Meta; newBest: boolean } {
  const newBest = score > m.bestScore;
  const next: Meta = { bestScore: Math.max(m.bestScore, score), bestDepth: Math.max(m.bestDepth, depth), runs: m.runs + 1 };
  saveMeta(next);
  return { meta: next, newBest };
}

export function rankFor(score: number): string {
  if (score >= 20000) return "Deeplight";
  if (score >= 6000) return "Diver";
  if (score > 0) return "Minnow";
  return "—";
}
