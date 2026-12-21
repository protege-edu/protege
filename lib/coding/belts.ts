/**
 * THE BELTS (coding-centre — see CLAUDE.md "CODING-CENTRE PROTÉGÉ"). One source of truth for how the built-in
 * coding lessons group into belts, shared by the belt path (`/coding/belts`) and the ninja check-in (so a ninja
 * sees "Yellow belt" — the identity of a coding centre — not just a level number). Belt groupings are by lesson
 * id so they're robust to ordering. Swatch colours are real martial-arts belt colours (functional UI chips, not
 * art). Client-safe: pure data, no server imports.
 */
export type Belt = {
  name: string;
  theme: string;
  /** belt colour swatch (a UI chip, not art) */
  swatch: string;
  /** readable ink colour on that swatch */
  ink: string;
  /** the built-in CODING lesson ids in this belt, in order */
  lessonIds: string[];
  /** the higher belts we build with the centre as ninjas reach them (no lessons yet) */
  soon?: boolean;
};

export const BELTS: Belt[] = [
  { name: "White belt", theme: "First blocks", swatch: "#eef1ec", ink: "#2a1e08", lessonIds: ["loops", "variables"] },
  { name: "Yellow belt", theme: "Making it react", swatch: "#f4c430", ink: "#2a1e08", lessonIds: ["events", "conditionals"] },
  { name: "Orange belt", theme: "Your own blocks", swatch: "#e8822b", ink: "#2a1e08", lessonIds: ["functions"] },
  { name: "Blue belt and up", theme: "Into JavaScript, then Unity", swatch: "#3f7cc4", ink: "#eef1ec", lessonIds: [], soon: true },
];

/** The belt a given built-in coding lesson belongs to (null if it isn't in any belt). */
export function beltForLesson(lessonId: string): Belt | null {
  return BELTS.find((b) => b.lessonIds.includes(lessonId)) ?? null;
}
