// Deep Cut — the day's idea and its tiered facts.
// SLICE: one hand-authored idea. Later these come per-concept from the teacher-approved lesson blueprint
// (a ranked bank of facts, each with an explanationTier). The scoring spine is the fixed, fair tier — never
// classmate crowd-counts (noise at class scale, and a privacy risk). "Deeper" = explained the MECHANISM and
// the WHY better, NOT "named something more obscure" — so the correct core answer is always a good answer.

export interface Fact {
  text: string;
  tier: number; // 1 surface fact .. 6 full mechanism + why
}

export interface Dive {
  /** the day's question */
  idea: string;
  /** short label for the share row */
  topic: string;
  /** the two obvious answers, already sunk to the shallows (shown, not pickable) — kills the cold start */
  shallows: [string, string];
  /** tappable candidate facts, mixed shallow..deep */
  facts: Fact[];
  /** Gloam's hand-written reaction when you reach each tier (dry, senior voice) */
  reactions: Record<number, string>;
}

// ledges down the trench wall, shallow -> deep. Lit up to your deepest dive.
export const DEPTH_NAMES: Record<number, string> = {
  0: "the surface",
  1: "the shallows",
  2: "the shelf",
  3: "the drop",
  4: "the deep",
  5: "the dark",
  6: "the TRENCH",
};
export const MAX_TIER = 6;

export const TODAY: Dive = {
  idea: "why is the sky blue?",
  topic: "why the sky is blue",
  shallows: ["the sky is blue", "because of the sun"],
  facts: [
    { text: "the sky is just blue, that's its colour", tier: 1 },
    { text: "the air scatters the sun's light", tier: 2 },
    { text: "sunlight is really all the colours mixed together", tier: 3 },
    { text: "blue light gets scattered more than red light", tier: 4 },
    { text: "blue has a shorter wavelength, and shorter wavelengths scatter more", tier: 5 },
    { text: "tiny air molecules scatter short blue waves far more than long red ones, so blue bounces all over the sky into your eyes", tier: 6 },
  ],
  reactions: {
    1: "yeah... that's the part literally everyone knows. go deeper — WHY is it blue?",
    2: "ok, the air does something to the light. warmer. but what, exactly?",
    3: "all the colours mixed, nice. but why does BLUE win and not red?",
    4: "blue scatters more. good. now the real question: WHY does blue scatter more?",
    5: "shorter wavelength. now you're in the actual mechanism. one more — what's doing the scattering?",
    6: "oh. OH. the molecules, the wavelength, the bouncing — you found the bottom. i'm keeping this one.",
  },
};

/** Match a typed clue to the best tier it earns (offline, slice version). 0 = it didn't land, nudge them.
 *  The real version matches against the blueprint bank and only sends a genuinely NOVEL clue to the AI judge. */
export function tierForTyped(clue: string): number {
  const c = clue.toLowerCase();
  if (/molecule|rayleigh/.test(c) && /scatter|bounce|blue/.test(c)) return 6;
  if (/short(er)?\s*wave|wavelength/.test(c)) return 5;
  if (/blue.*(scatter|bounce).*more|more.*blue.*(scatter|bounce)|scatter.*blue.*more/.test(c)) return 4;
  if (/all (the )?colou?rs|mixed|spectrum|rainbow/.test(c)) return 3;
  if (/scatter|bounce|spread|reflect/.test(c) && /air|atmosphere|sky|molecule|gas/.test(c)) return 2;
  if (/scatter|air|atmosphere/.test(c)) return 2;
  if (/blue|sky|sun|light/.test(c)) return 1;
  return 0;
}

/** The spoiler-free candle-glyph row. Shows HOW deep you reached, never the answers — safe to paste anywhere. */
export function buildShareRow(tier: number, dives: number): string {
  const candles = "\u{1F56F}\u{FE0F}".repeat(tier) + "◦".repeat(MAX_TIER - tier);
  return `DEEP CUT · ${TODAY.topic} · ${candles} · reached ${DEPTH_NAMES[tier]} in ${dives} ${dives === 1 ? "dive" : "dives"}`;
}

/** A title Gloam calls you — ONLY on a genuinely deep day. A shallow day gets a warm forward line, never a label. */
export function titleFor(tier: number): string | null {
  if (tier >= 6) return "Trench-Walker";
  if (tier === 5) return "Deep-Diver";
  if (tier === 4) return "Diver";
  return null;
}

/** When the day was shallow: a warm forward hook, never a diminishing noun. */
export function forwardLine(tier: number): string {
  if (tier >= 3) return "good dive. the mechanism's still a little deeper down — come back for it.";
  return "we warmed the surface today. the real deep stuff is still down there in the dark. come back for it.";
}
