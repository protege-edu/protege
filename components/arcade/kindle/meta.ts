// localStorage meta for Kindle: best % of the valley lit + best in one run. Read in a mount useEffect.

const KEY = "kindle.meta.v1";

export interface Meta {
  bestPercent: number; // 0..100, best ever reached
  runs: number;
}

const DEFAULT: Meta = { bestPercent: 0, runs: 0 };

export function loadMeta(): Meta {
  if (typeof window === "undefined") return { ...DEFAULT };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT };
    const p = JSON.parse(raw) as Partial<Meta>;
    return { bestPercent: Number(p.bestPercent) || 0, runs: Number(p.runs) || 0 };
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

export function recordRun(m: Meta, percent: number): { meta: Meta; newBest: boolean } {
  const newBest = percent > m.bestPercent;
  const next: Meta = { bestPercent: Math.max(m.bestPercent, percent), runs: m.runs + 1 };
  saveMeta(next);
  return { meta: next, newBest };
}

export function rankFor(percent: number): string {
  if (percent >= 80) return "Daybringer";
  if (percent >= 50) return "Kindler";
  if (percent > 0) return "Spark";
  return "—";
}
