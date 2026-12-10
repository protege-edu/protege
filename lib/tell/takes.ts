// THE TELL — the hand-written, board-reviewed pool of daily TAKES. Each is a delightful, non-curricular,
// NO-RIGHT-ANSWER opinion Gloam defends with total conviction. NOT a fact, NOT a misconception — so the game is
// pure persuasion and wit, never a quiz. The claim/angles live server-side so the public endpoint can only ever
// make Gloam argue a vetted, safe opinion (never a user-supplied one). Localizable later via the age-style profile.

// the kind of mind you argued with — client-safe (kept out of lib/ai so the browser never pulls in the AI chain)
export const STYLE_TAGS = ["ruthless", "poetic", "chaotic", "deadsimple"] as const;
export type StyleTag = (typeof STYLE_TAGS)[number];
export const TAG_LABEL: Record<StyleTag, string> = { ruthless: "Ruthless", poetic: "Poetic", chaotic: "Chaotic", deadsimple: "Dead-simple" };

export interface Angle {
  id: string;
  label: string; // shown on the angle card
  glyph: string; // the spoiler-free glyph that goes on the share card
}

export interface Take {
  id: string;
  claim: string; // the opinion Gloam holds, e.g. "cereal is a soup"
  intro: string; // how Gloam states it, with full smug conviction
  angles: [Angle, Angle, Angle]; // three hidden ways in
}

export const TAKES: Take[] = [
  {
    id: "cereal-soup",
    claim: "cereal is a soup",
    intro: "cereal? it's a soup. a cold cereal soup you eat with a spoon, out of a bowl. this is simply not up for debate.",
    angles: [
      { id: "bowl", label: "it's about the bowl", glyph: "◗" },
      { id: "spoon", label: "it's about the spoon", glyph: "✦" },
      { id: "temperature", label: "it's about the cold", glyph: "❄" },
    ],
  },
  {
    id: "hotdog-sandwich",
    claim: "a hot dog is a sandwich",
    intro: "a hot dog is a sandwich. meat, bread, done. i don't know why everyone pretends this is hard.",
    angles: [
      { id: "bread", label: "it's about the bun", glyph: "◗" },
      { id: "structure", label: "it's about the shape", glyph: "▰" },
      { id: "vibes", label: "it's just a vibe thing", glyph: "✧" },
    ],
  },
  {
    id: "number-eight",
    claim: "8 is the best number",
    intro: "8 is the best number. it's round, it's even, it's infinity standing up. every other number is coping.",
    angles: [
      { id: "shape", label: "it's about the shape", glyph: "◆" },
      { id: "math", label: "it's about the math", glyph: "✦" },
      { id: "feeling", label: "it's about the feeling", glyph: "✧" },
    ],
  },
  {
    id: "silence-sound",
    claim: "silence is the best sound",
    intro: "silence is the best sound there is. nothing has ever topped it. i rest my case before i've even started.",
    angles: [
      { id: "music", label: "bring up music", glyph: "♪" },
      { id: "nature", label: "bring up a real sound", glyph: "❧" },
      { id: "paradox", label: "go for the paradox", glyph: "✺" },
    ],
  },
  {
    id: "blue-cold",
    claim: "the colour blue tastes cold",
    intro: "blue tastes cold. not looks cold — TASTES cold. i can't explain it and i refuse to be wrong about it.",
    angles: [
      { id: "senses", label: "it's about the senses", glyph: "◉" },
      { id: "counter", label: "name a warm blue", glyph: "☀" },
      { id: "chaos", label: "out-weird it", glyph: "✺" },
    ],
  },
];

/** Today's take — same for everyone on a given day. (Date-seeding is wired at the call site so it stays
 *  deterministic-at-mount, avoiding the hydration trap.) */
export function takeForDay(dayIndex: number): Take {
  return TAKES[((dayIndex % TAKES.length) + TAKES.length) % TAKES.length];
}

export function takeById(id: string): Take | undefined {
  return TAKES.find((t) => t.id === id);
}
