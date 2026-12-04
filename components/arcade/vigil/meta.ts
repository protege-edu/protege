// localStorage meta for Vigil: best survival time (s) + best score. Read in a mount useEffect.

const KEY = "vigil.meta.v1";

export interface Meta {
  bestTime: number; // seconds survived
  bestScore: number;
  runs: number;
}

const DEFAULT: Meta = { bestTime: 0, bestScore: 0, runs: 0 };

export function loadMeta(): Meta {
  if (typeof window === "undefined") return { ...DEFAULT };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT };
    const p = JSON.parse(raw) as Partial<Meta>;
    return { bestTime: Number(p.bestTime) || 0, bestScore: Number(p.bestScore) || 0, runs: Number(p.runs) || 0 };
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

export function recordRun(m: Meta, timeSec: number, score: number): { meta: Meta; newBest: boolean } {
  const newBest = timeSec > m.bestTime;
  const next: Meta = { bestTime: Math.max(m.bestTime, timeSec), bestScore: Math.max(m.bestScore, score), runs: m.runs + 1 };
  saveMeta(next);
  return { meta: next, newBest };
}

export function fmtTime(s: number): string {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return m > 0 ? `${m}:${r.toString().padStart(2, "0")}` : `${s.toFixed(1)}s`;
}

export function rankFor(timeSec: number): string {
  if (timeSec >= 120) return "Unbroken";
  if (timeSec >= 50) return "Steadfast";
  if (timeSec > 0) return "Flicker";
  return "—";
}
