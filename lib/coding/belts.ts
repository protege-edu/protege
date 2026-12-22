/**
 * THE BELTS (coding-centre — see CLAUDE.md "CODING-CENTRE PROTÉGÉ"). One source of truth for how the built-in
 * coding lessons group into belts, shared by the belt path (`/coding/belts`) and the ninja check-in (so a ninja
 * sees "Yellow belt" — the identity of a coding centre — not just a level number). Belt groupings are by lesson
 * id so they're robust to ordering. Each belt has a GPU-PAINTED ninja-head icon wearing its belt colour
 * (public/art/coding/belt-<name>.webp, FLUX pipeline) + a swatch colour as a fallback/accent. Client-safe.
 */
export type Belt = {
  name: string;
  theme: string;
  /** belt colour swatch (accent + fallback behind the painted icon) */
  swatch: string;
  /** the GPU-painted ninja-head icon wearing this belt's colour */
  icon: string;
  /** readable ink colour on that swatch */
  ink: string;
  /** the built-in CODING lesson ids in this belt, in order */
  lessonIds: string[];
  /** the higher belts we build with the centre as ninjas reach them (no lessons yet) */
  soon?: boolean;
};

// NOTE: painted ninja-head icons exist only for white/yellow/orange/blue. Green/Purple/Brown/Red/Black reuse the
// blue head as a PLACEHOLDER until their own heads are painted (queued art task — see TODO.md). The swatch colour
// + belt name still convey the belt.
export const BELTS: Belt[] = [
  { name: "White belt", theme: "First blocks", swatch: "#eef1ec", icon: "/art/coding/belt-white.webp", ink: "#2a1e08", lessonIds: ["loops", "variables"] },
  { name: "Yellow belt", theme: "Making it react", swatch: "#f4c430", icon: "/art/coding/belt-yellow.webp", ink: "#2a1e08", lessonIds: ["events", "conditionals"] },
  { name: "Orange belt", theme: "Your own blocks", swatch: "#e8822b", icon: "/art/coding/belt-orange.webp", ink: "#2a1e08", lessonIds: ["functions"] },
  { name: "Green belt", theme: "Numbers and true-or-false", swatch: "#5aa54a", icon: "/art/coding/belt-blue.webp", ink: "#eef1ec", lessonIds: ["operators", "comparisons"] },
  { name: "Blue belt", theme: "Into JavaScript", swatch: "#3f7cc4", icon: "/art/coding/belt-blue.webp", ink: "#eef1ec", lessonIds: ["js-variables", "js-functions", "strings"] },
  { name: "Purple belt", theme: "Many things at once", swatch: "#7a5cc0", icon: "/art/coding/belt-blue.webp", ink: "#eef1ec", lessonIds: ["lists", "arrays", "for-each"] },
  { name: "Brown belt", theme: "Grouping data", swatch: "#7a5230", icon: "/art/coding/belt-blue.webp", ink: "#eef1ec", lessonIds: ["objects"] },
  { name: "Red belt", theme: "On the screen", swatch: "#c0392b", icon: "/art/coding/belt-blue.webp", ink: "#eef1ec", lessonIds: ["coordinates", "animation"] },
  { name: "Black belt and up", theme: "Build your own game", swatch: "#2a2a2a", icon: "/art/coding/belt-blue.webp", ink: "#eef1ec", lessonIds: [], soon: true },
];

/** The belt a given built-in coding lesson belongs to (null if it isn't in any belt). */
export function beltForLesson(lessonId: string): Belt | null {
  return BELTS.find((b) => b.lessonIds.includes(lessonId)) ?? null;
}
