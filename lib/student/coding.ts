import "server-only";
import { and, eq, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { gloams, teachSessions } from "@/lib/db/schema";
import { CODING_LESSONS } from "@/lib/lesson";

/**
 * A signed-in ninja's coding level (coding-centre — see CODING-CENTRE.md). 0-based index into the CODING lessons.
 *
 * 🚨 PROOF-SAFE / COMPLETION-BASED (fixed 2026-12-21): the level is NOT advanced by tapping "I finished a level" —
 * a kid could tap, skip the lesson, and fake progress. Instead the level is derived from coding lessons the ninja
 * has ACTUALLY FINISHED (a `teachSessions` row with `finishedAt` set, written by the teach loop only when the
 * lesson is taught to the end — `lib/companion/session.ts`). A sensei can still set an explicit floor
 * (`gloams.coding_level`) via the one-tap fix, so the level = max(sensei floor, lessons actually finished).
 * Anonymous practice (no account) uses localStorage in the client and can't be verified — it's demo only.
 */

const CODING_IDS = new Set(CODING_LESSONS.map((l) => l.id));

/** This ninja's level: the greater of (a) lessons actually FINISHED and (b) the sensei's manual floor. Clamped. */
export async function getCodingLevel(studentId: string, max: number): Promise<number> {
  const row = await db.select({ level: gloams.codingLevel }).from(gloams).where(eq(gloams.studentId, studentId)).get();
  const floor = row?.level ?? 0; // sensei's one-tap override, if any
  const finished = await db
    .select({ lessonId: teachSessions.lessonId })
    .from(teachSessions)
    .where(and(eq(teachSessions.studentId, studentId), isNotNull(teachSessions.finishedAt)))
    .all();
  const done = new Set(finished.map((f) => f.lessonId).filter((id) => CODING_IDS.has(id))).size;
  return Math.max(0, Math.min(max, Math.max(floor, done)));
}

/** A sensei correcting the level in one tap — stores an explicit floor on the gloam row (clamped to [0, max]). */
export async function setCodingLevel(studentId: string, level: number, max: number): Promise<number> {
  const clamped = Math.max(0, Math.min(max, Math.floor(level)));
  const now = new Date();
  await db
    .insert(gloams)
    .values({ studentId, codingLevel: clamped, updatedAt: now })
    .onConflictDoUpdate({ target: gloams.studentId, set: { codingLevel: clamped, updatedAt: now } })
    .run();
  return clamped;
}
