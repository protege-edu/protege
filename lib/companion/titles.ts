// Your MARK on Gloam: the title it comes to call you by. This is NOT Gloam's level (that's its lantern, its
// own growth) — this is YOUR standing in its eyes, earned only by teaching it. The "I made that" status marker,
// the flex. It climbs as the ideas you've taught it add up, and each new title is a moment Gloam lets slip.
// Thresholds live here; the names come from the age style (its voice, its language), keyed by index.

/** ideas you must have fully taught Gloam to earn each title, in order — the first comes fast, the last is a year */
export const TITLE_THRESHOLDS = [1, 3, 6, 11, 18, 28, 42, 60] as const;

export interface EarnedTitle {
  /** index into the age style's `titles` array; -1 before the first idea is taught (no title yet) */
  index: number;
  /** ideas still to teach to earn the next title (0 once the top title is earned) */
  toNext: number;
  /** the threshold of the next title, or null at the top */
  nextAt: number | null;
  /** the top title has been earned */
  maxed: boolean;
}

/** Work out which title the student has earned from how many ideas they've fully taught Gloam. */
export function titleFor(taught: number): EarnedTitle {
  const T = TITLE_THRESHOLDS;
  let index = -1;
  for (let i = 0; i < T.length; i++) if (taught >= T[i]) index = i;
  const nextI = index + 1 < T.length ? index + 1 : null;
  return {
    index,
    toNext: nextI !== null ? Math.max(0, T[nextI] - taught) : 0,
    nextAt: nextI !== null ? T[nextI] : null,
    maxed: index === T.length - 1,
  };
}
