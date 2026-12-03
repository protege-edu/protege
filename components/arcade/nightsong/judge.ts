// Judgment windows (spec §1.5). Given an input time already mapped onto the audio timeline (clock.ts
// inputToAudioMs), find the nearest unjudged note in the struck lane and classify it. The guiding law:
// you cannot sound bad — anything within OFF_WINDOW still plays (muffled), and nothing ever punishes.

import type { Mode } from "./meta";
import type { Judgment } from "./state";

export interface Windows {
  perfect: number; // +/- ms
  good: number;
  off: number; // still plays muffled, no penalty
}

export function windowsFor(mode: Mode): Windows {
  // Chill is the most forgiving.
  if (mode === "chill") return { perfect: 60, good: 120, off: 180 };
  return { perfect: 45, good: 90, off: 160 };
}

/** A runtime note the judge can see. Only the fields it needs. */
export interface JudgeNote {
  lane: 0 | 1 | 2 | 3;
  audioMs: number;
  judged: boolean;
}

/**
 * Find the nearest unjudged note in `lane` (or any lane if lane < 0, for one-button easy) within the OFF
 * window of inputAudioMs. Returns the note index + the signed delta, or null for a ghost (no note near).
 */
export function nearestNote(
  notes: JudgeNote[],
  lane: number,
  inputAudioMs: number,
  w: Windows,
): { index: number; delta: number } | null {
  let best: { index: number; delta: number } | null = null;
  let bestAbs = w.off + 0.001;
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    if (n.judged) continue;
    if (lane >= 0 && n.lane !== lane) continue;
    const delta = inputAudioMs - n.audioMs;
    const abs = Math.abs(delta);
    if (abs <= bestAbs) {
      bestAbs = abs;
      best = { index: i, delta };
    }
  }
  return best;
}

/** Classify a hit by |delta|. Caller already knows a note exists within the off window. */
export function classify(delta: number, w: Windows): Judgment {
  const abs = Math.abs(delta);
  if (abs <= w.perfect) return "perfect";
  if (abs <= w.good) return "good";
  return "off"; // within off window: plays muffled, no groove, no penalty
}
