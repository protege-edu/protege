import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { gloams } from "@/lib/db/schema";

/**
 * A signed-in ninja's remembered coding level (coding-centre — see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * The level is a 0-based index into the built-in CODING lessons: each after-level check-in auto-advances it,
 * and a sensei can correct it in one tap. Stored on the student's gloam row (`coding_level`), so it follows
 * the ninja across any dojo laptop once they sign in — not just the one browser. Anonymous practice (no
 * signed-in student) keeps using localStorage in the client; this is only for signed-in ninjas.
 */

/** Read this ninja's remembered level (0 if they've never checked in). `max` clamps to the real lesson count. */
export async function getCodingLevel(studentId: string, max: number): Promise<number> {
  const row = await db.select({ level: gloams.codingLevel }).from(gloams).where(eq(gloams.studentId, studentId)).get();
  const n = row?.level ?? 0;
  return Math.max(0, Math.min(max, n));
}

/** Remember this ninja's level (clamped to [0, max]). Upserts the gloam row if the ninja has no game state yet. */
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
