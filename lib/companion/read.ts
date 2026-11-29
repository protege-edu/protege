import type { Quality } from "@/lib/ai/schemas";

/**
 * The silent learner read (R6, the adaptive engine). Plain code, no AI, never shown to the student. It senses,
 * from how the turns are going, whether to make Gloam meet a struggling kid gently (SCAFFOLD: more lost, smaller
 * questions, the kid is always the smart one) or a flying kid sharply (SPAR: demand the why, an edge case) — all
 * without a difficulty label, a meter change, or an extra token. It folds a gentle year-long prior (gloams.light)
 * with a live read of the current lesson. Pure + deterministic so it's unit-tested and two equal kids get the
 * same ladder. Lives in the existing teach_sessions.play JSON (no migration).
 */
export interface Read {
  /** consecutive on-topic turns on the CURRENT idea that didn't land (reset when it lands or the idea changes) */
  missStreak: number;
  /** first-try clears WITH a real why, across the session: evidence the kid already knows the material */
  clearStreak: number;
  /** the idea missStreak is counted against, so moving to a new idea resets it */
  on: string | null;
}

export const freshRead = (): Read => ({ missStreak: 0, clearStreak: 0, on: null });

/** What one finished turn tells us, built from data the turn already has (no extra model call). */
export interface TurnOutcome {
  /** the idea Gloam's question was about this turn (its `about`), or null */
  about: string | null;
  /** did the student make an on-topic teaching attempt this turn (explaining, or something was judged) */
  tried: boolean;
  /** the best judged quality this turn (null if nothing was judged) */
  quality: Quality | null;
  /** ideas whose candle went up this turn */
  improved: string[];
  /** was this the idea's FIRST scored turn (level 0 before) — so a clear here is a "first-try" clear */
  firstTouch: boolean;
}

/** Pure reducer: same (prev, outcome) always gives the same read. */
export function readAfter(prev: Read, o: TurnOutcome): Read {
  const sameIdea = o.about !== null && prev.on === o.about;
  const landed = o.about !== null && o.improved.includes(o.about);
  // reset the count when the idea CHANGES, then count THIS turn — so the very first miss on an idea still counts
  const base = sameIdea ? prev.missStreak : 0;
  const missStreak = landed ? 0 : o.tried ? base + 1 : base;
  const clearStreak = o.firstTouch && o.quality === "clear" ? prev.clearStreak + 1 : o.quality === "wrong" ? 0 : prev.clearStreak;
  return { missStreak, clearStreak, on: o.about ?? prev.on };
}

/** -1 = scaffold (gentler), 0 = natural, +1 = spar (sharper). The live read decides; the year-long light nudges. */
export function tiltOf(read: Read, priorLight: number): -1 | 0 | 1 {
  // a kid whose Gloam is already bright (taught a lot across the year) leans spar; a brand-new one leans gentle
  const prior = priorLight >= 25 ? 1 : priorLight <= 2 ? -1 : 0;
  // the live read dominates: two misses in a row on one idea => scaffold now; two first-try whys => spar now
  if (read.missStreak >= 2) return -1;
  if (read.clearStreak >= 2) return 1;
  return prior === 1 && read.clearStreak >= 1 ? 1 : prior === -1 && read.missStreak >= 1 ? -1 : 0;
}

/**
 * A deterministic 0..1 from the session and turn number — replaces the nondeterministic default in the director
 * and the challenge planner, so two equal-ability kids get the SAME ladder and a turn always plays out the same.
 */
export function seedFrom(sessionId: string, turnIndex: number): number {
  let h = (2166136261 ^ turnIndex) >>> 0;
  for (let i = 0; i < sessionId.length; i++) {
    h ^= sessionId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 100000 / 100000;
}
