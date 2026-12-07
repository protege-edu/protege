// The shared class valley: ONE world the whole class lights together, chapter by chapter. As the class's
// combined teaching-light grows (the total ideas everyone has taught Gloam), the valley wakes in stages — a
// persistent, year-long team quest, distinct from the punctual class boss (a teacher-run raid). Thresholds
// live here; each chapter's NAME comes from the age style, so every age and language gets its own, keyed by
// index. Ethical by design: it only ever climbs, there are no timers, and no one student can hold it back —
// every idea anyone teaches lights it a little more.

/** ideas the whole class must teach Gloam to light each chapter — quick at first, a semester-long goal by the end */
export const CLASS_CHAPTER_THRESHOLDS = [3, 15, 40, 90, 170, 300] as const;

export interface ClassQuest {
  /** one per chapter, in order, with whether the class has lit it yet */
  chapters: { threshold: number; lit: boolean }[];
  /** index of the latest lit chapter, or -1 if the valley is still dark */
  current: number;
  /** index of the next chapter to light, or null when the whole valley is awake */
  next: number | null;
  /** ideas still to teach, together, to light the next chapter (0 when all are lit) */
  toNext: number;
  /** 0..1 progress from the current chapter toward the next (1 when all are lit) */
  frac: number;
  /** the class's combined ideas so far */
  ideas: number;
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** Work out which chapters of the shared valley the class has lit, and how close the next one is. */
export function classQuest(ideas: number): ClassQuest {
  const T = CLASS_CHAPTER_THRESHOLDS;
  const chapters = T.map((threshold) => ({ threshold, lit: ideas >= threshold }));
  let current = -1;
  for (let i = 0; i < T.length; i++) if (ideas >= T[i]) current = i;
  const next = current + 1 < T.length ? current + 1 : null;
  const base = current >= 0 ? T[current] : 0;
  const toNext = next !== null ? Math.max(0, T[next] - ideas) : 0;
  const frac = next !== null ? clamp((ideas - base) / (T[next] - base), 0, 1) : 1;
  return { chapters, current, next, toNext, frac, ideas };
}
