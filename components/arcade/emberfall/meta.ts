export interface Meta {
  best: number;
  runs: number;
}

const KEY = "emberfall.meta.v1";

export function loadMeta(): Meta {
  if (typeof window === "undefined") return { best: 0, runs: 0 };
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const m = JSON.parse(raw) as Meta;
      if (typeof m.best === "number") return { best: m.best, runs: m.runs ?? 0 };
    }
  } catch {
    /* ignore */
  }
  return { best: 0, runs: 0 };
}

export function recordRun(meta: Meta, score: number): { meta: Meta; newBest: boolean } {
  const newBest = score > meta.best;
  const next: Meta = { best: Math.max(meta.best, score), runs: meta.runs + 1 };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage blocked */
  }
  return { meta: next, newBest };
}
