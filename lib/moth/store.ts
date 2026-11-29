import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { gloams } from "@/lib/db/schema";
import { newlyDrawn, type Catch, type Moment } from "./discover";

/** Every moth a student has drawn in (private — never read onto any shared surface). */
export async function mothsOf(studentId: string): Promise<Catch[]> {
  const g = await db.select({ moths: gloams.moths }).from(gloams).where(eq(gloams.studentId, studentId)).get();
  return g?.moths ?? [];
}

/** The part of a Moment that comes from THIS turn; the year-long counts are read from the student's Gloam. */
export type MothSignals = Omit<Moment, "ideasTaughtTotal" | "lessonsTaught">;

/**
 * Draw in whatever moths this moment earns, save them, and return just the new catches (for the reveal).
 * Reads the year counts (light, lessons) itself, AFTER the turn's teaching has been recorded, so milestones are
 * up to date. The morph seeds come from the running catch count, so every catch is a fresh colourway.
 */
export async function catchMoths(studentId: string, signals: MothSignals): Promise<Catch[]> {
  const g = await db.select({ moths: gloams.moths, light: gloams.light, lessons: gloams.lessons }).from(gloams).where(eq(gloams.studentId, studentId)).get();
  const have = g?.moths ?? [];
  const moment: Moment = { ...signals, ideasTaughtTotal: g?.light ?? 0, lessonsTaught: g?.lessons ?? 0 };
  const fresh = newlyDrawn(moment, have.length, new Set(have.map((c) => c.species)));
  if (!fresh.length) return [];
  const now = new Date();
  const moths = [...have, ...fresh];
  await db.insert(gloams).values({ studentId, moths, updatedAt: now }).onConflictDoUpdate({ target: gloams.studentId, set: { moths, updatedAt: now } }).run();
  return fresh;
}
