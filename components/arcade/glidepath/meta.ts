// localStorage meta for Glidepath: best distance + score. Read in a mount useEffect (never during render).

const KEY = "glidepath.meta.v1";

export interface Meta {
  bestDistance: number; // metres
  bestScore: number;
  runs: number;
}

const DEFAULT: Meta = { bestDistance: 0, bestScore: 0, runs: 0 };

export function loadMeta(): Meta {
  if (typeof window === "undefined") return { ...DEFAULT };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT };
    const p = JSON.parse(raw) as Partial<Meta>;
    return {
      bestDistance: Number(p.bestDistance) || 0,
      bestScore: Number(p.bestScore) || 0,
      runs: Number(p.runs) || 0,
    };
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

export function recordRun(m: Meta, distance: number, score: number): { meta: Meta; newBest: boolean } {
  const newBest = distance > m.bestDistance;
  const next: Meta = {
    bestDistance: Math.max(m.bestDistance, distance),
    bestScore: Math.max(m.bestScore, score),
    runs: m.runs + 1,
  };
  saveMeta(next);
  return { meta: next, newBest };
}

/** three-tier rank by best distance (metres) */
export function rankFor(distance: number): string {
  if (distance >= 3000) return "Comet";
  if (distance >= 1200) return "Streak";
  if (distance > 0) return "Glider";
  return "—";
}
