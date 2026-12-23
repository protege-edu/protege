import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { classes, students, teachers } from "@/lib/db/schema";
import { liveAIAllowedForGrade } from "./ai-age";

/**
 * COMPLIANCE GATE for a CODING-CENTRE ninja — default-safe (coding-centre — see CODING-CENTRE.md "BUILD 1",
 * POLICY.md, lib/policy/ai-age.ts). The normal school gate (`liveAIAllowedForStyle`) keys off the LESSON's age
 * style, so a coding lesson (senior style) would otherwise hand a centre ninja live AI no matter their real age.
 * That's wrong for a centre. This gate keys off the NINJA instead:
 *
 *  - A centre ninja (their dojo is owned by a `teachers.kind === 'centre'` director) reaches LIVE Gloam ONLY with
 *    an explicit RECORDED CONSENT (`students.access.aiConsent === true`) — set by a sensei, or an on-device parent
 *    opt-in. WITHOUT it (the default) the ninja gets the scripted `localTurn` engine and nothing breaks.
 *  - A SCHOOL student or a guest/practice user (no centre class) → returns `null`, so the caller uses the normal
 *    age-style gate, UNCHANGED. The school flow is untouched.
 *
 * Default-safe by construction: anything unresolved → no live AI. (Phase 1: a single consent flag covers every
 * centre ninja — even 13+ ninjas stay scripted until consent is recorded. The age-band nuance + the sensei toggle
 * UI + on-device capture + two-way output safety + PII stripping + the chat-read view are the remaining BUILD 1
 * work; this closes the critical gap first.)
 */
export async function ninjaLiveAIAllowed(studentId: string, classId: string | null): Promise<boolean | null> {
  if (!classId) return null; // practice/guest with no class → normal gate
  const row = await db
    .select({ kind: teachers.kind, access: students.access, grade: classes.grade })
    .from(students)
    .innerJoin(classes, eq(students.classId, classes.id))
    .innerJoin(teachers, eq(classes.teacherId, teachers.id))
    .where(eq(students.id, studentId))
    .get();
  if (!row || row.kind !== "centre") return null; // not a centre ninja → use the normal age-style gate, unchanged
  // the AGE FLOOR beats consent: a ninja under the 13+ line NEVER reaches a live model, even if a sensei toggles
  // consent — this makes the code match the family-note promise ("the littlest ninjas are always the prepared Gloam").
  if (!liveAIAllowedForGrade(row.grade)) return false;
  const access = row.access as { aiConsent?: boolean } | null;
  return access?.aiConsent === true; // default-safe: scripted Gloam unless consent is explicitly recorded
}
