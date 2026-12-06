// localStorage meta for Moonwell: best score + highest rung ever reached + runs. Read in a mount useEffect.

const KEY = "moonwell.meta.v1";

export interface Meta {
  bestScore: number;
  bestTier: number; // highest rung index ever merged into
  runs: number;
}

const DEFAULT: Meta = { bestScore: 0, bestTier: 0, runs: 0 };

export function loadMeta(): Meta {
  if (typeof window === "undefined") return { ...DEFAULT };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT };
    const p = JSON.parse(raw) as Partial<Meta>;
    return { bestScore: Number(p.bestScore) || 0, bestTier: Number(p.bestTier) || 0, runs: Number(p.runs) || 0 };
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

export function recordRun(m: Meta, score: number, tier: number): { meta: Meta; newBest: boolean } {
  const newBest = score > m.bestScore;
  const next: Meta = { bestScore: Math.max(m.bestScore, score), bestTier: Math.max(m.bestTier, tier), runs: m.runs + 1 };
  saveMeta(next);
  return { meta: next, newBest };
}

export function rankFor(score: number): string {
  if (score >= 9000) return "Moonkeeper";
  if (score >= 4000) return "Lamplighter";
  if (score >= 1200) return "Tender";
  if (score > 0) return "Spark";
  return "—";
}
