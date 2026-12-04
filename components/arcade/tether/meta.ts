// localStorage meta for Tether: best distance (metres) + best swing chain. Read in a mount useEffect.

const KEY = "tether.meta.v1";

export interface Meta {
  bestDistance: number;
  bestChain: number;
  runs: number;
}

const DEFAULT: Meta = { bestDistance: 0, bestChain: 0, runs: 0 };

export function loadMeta(): Meta {
  if (typeof window === "undefined") return { ...DEFAULT };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT };
    const p = JSON.parse(raw) as Partial<Meta>;
    return { bestDistance: Number(p.bestDistance) || 0, bestChain: Number(p.bestChain) || 0, runs: Number(p.runs) || 0 };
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

export function recordRun(m: Meta, distance: number, chain: number): { meta: Meta; newBest: boolean } {
  const newBest = distance > m.bestDistance;
  const next: Meta = { bestDistance: Math.max(m.bestDistance, distance), bestChain: Math.max(m.bestChain, chain), runs: m.runs + 1 };
  saveMeta(next);
  return { meta: next, newBest };
}

export function rankFor(distance: number): string {
  if (distance >= 2500) return "Swifthand";
  if (distance >= 1000) return "Swinger";
  if (distance > 0) return "Dangler";
  return "—";
}
