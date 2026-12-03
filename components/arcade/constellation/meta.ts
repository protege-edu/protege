// localStorage meta for Constellation: lifetime lit + best single session. Read in a mount useEffect.

const KEY = "constellation.meta.v1";

export interface Meta {
  lit: number; // lifetime constellations completed
  bestSession: number; // most lit in one sitting
}

const DEFAULT: Meta = { lit: 0, bestSession: 0 };

export function loadMeta(): Meta {
  if (typeof window === "undefined") return { ...DEFAULT };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT };
    const p = JSON.parse(raw) as Partial<Meta>;
    return { lit: Number(p.lit) || 0, bestSession: Number(p.bestSession) || 0 };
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

/** Record one more completed constellation; updates lifetime + best session. */
export function recordLit(m: Meta, sessionCount: number): Meta {
  const next: Meta = { lit: m.lit + 1, bestSession: Math.max(m.bestSession, sessionCount) };
  saveMeta(next);
  return next;
}
