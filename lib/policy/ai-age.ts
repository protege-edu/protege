import { AGE_STYLES, type AgeStyleId } from "@/lib/age-styles";

/**
 * WHO MAY REACH A LIVE AI — the compliance line, in ONE place (like hosting config lives in one place).
 *
 * Generative AI in schools is AGE-GATED. Live, student-facing AI is limited to roughly 13+ (a grade-7 start):
 *  - Our pilot board, Halton DSB: AI tools approved for grades 7–12; NONE approved for K–6.
 *  - Ontario generally: K–6 AI must be teacher-led; student-facing generative AI is limited to 13+.
 *  - Anthropic's own policy lets a product serve minors only with COPPA-grade safeguards + AI disclosure.
 *
 * So: under-13 students must never be TAUGHT by a live model. Younger age styles run on the TEACHER-PRE-GENERATED
 * engine (lib/companion/local-turn.ts) — the teacher generates + approves Gloam's content offline, and in class the
 * teaching (judging + replying) is plain code. The ONE live call for an under-13 message is a PROTECTIVE safety-only
 * scan (moderate() in lib/ai/companion.ts), never teaching. `liveAIAllowedForStyle` below gates the TEACHING model;
 * the safety scan runs regardless. Senior (grades 9–12) is the only style whose whole range clears the floor today. Middle (6–8) straddles the line (grade 6 is under-13); it stays blocked until we gate by EXACT
 * grade AND the pre-generated engine ships for its under-13 grades. See memory: protege-age-compliance.
 */

/** Generative AI is limited to 13+ in schools; grade 7 is the conventional start. */
export const AI_FLOOR_GRADE = 7;

/** May a student in THIS exact grade reach a live AI? (0 = kindergarten.) The real enforcement line. */
export function liveAIAllowedForGrade(grade: number): boolean {
  return Number.isFinite(grade) && grade >= AI_FLOOR_GRADE;
}

/**
 * May a whole age style use live AI? Only if its LOWEST grade clears the floor — so no under-13 child in that
 * style could ever reach the model. (senior [9–12] → yes; middle [6–8], junior [3–5], little [K–2] → no.)
 */
export function liveAIAllowedForStyle(id: AgeStyleId | string | undefined): boolean {
  const s = id ? AGE_STYLES[id as AgeStyleId] : undefined;
  return !!s && liveAIAllowedForGrade(s.grades[0]);
}
