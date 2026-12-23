import "server-only";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { safetyAlerts, students } from "@/lib/db/schema";
import { openField, sealField } from "@/lib/auth/crypto";

/**
 * A student's message tripped the safety check (danger, abuse, bullying, or self/other harm). Record it so the
 * teacher is told right away. Never throws — a failure here must not stop the student from getting Gloam's reply.
 *
 * The verbatim words are the most sensitive text in the product (a child in possible danger), so they're ENCRYPTED
 * AT REST (sealField, AES-256-GCM, same as the memory moat) — a stolen DB without APP_SECRET can't read them.
 */
async function record(classId: string, studentId: string, sessionId: string | null, message: string, kind: "concern" | "unkind") {
  try {
    const sealed = await sealField(message.slice(0, 1000));
    await db.insert(safetyAlerts).values({ classId, studentId, sessionId, kind, message: sealed, createdAt: new Date() }).run();
  } catch {
    // logging must never break the turn
  }
}

/** Possible danger: the urgent red alert */
export const recordConcern = (classId: string, studentId: string, sessionId: string | null, message: string) => record(classId, studentId, sessionId, message, "concern");
/** Mean about a classmate: a low-priority flag */
export const recordFlag = (classId: string, studentId: string, sessionId: string | null, message: string) => record(classId, studentId, sessionId, message, "unkind");

export interface SafetyAlert {
  id: number;
  kind: "concern" | "unkind";
  nickname: string;
  message: string;
  at: string;
}

/** The class's alerts that still need a teacher's attention (urgent concerns first, then flags), with the nickname */
export async function openAlerts(classId: string): Promise<SafetyAlert[]> {
  const rows = await db
    .select({ id: safetyAlerts.id, kind: safetyAlerts.kind, nickname: students.nickname, message: safetyAlerts.message, at: safetyAlerts.createdAt })
    .from(safetyAlerts)
    .innerJoin(students, eq(students.id, safetyAlerts.studentId))
    .where(and(eq(safetyAlerts.classId, classId), isNull(safetyAlerts.acknowledgedAt)))
    .orderBy(desc(safetyAlerts.id))
    .all();
  // decrypt the sealed words; fall back to the raw value for any pre-encryption (legacy plaintext) row
  return Promise.all(rows.map(async (r) => ({ id: r.id, kind: r.kind, nickname: r.nickname, message: (await openField(r.message)) ?? r.message, at: r.at.toISOString() })));
}

/** A teacher marks an alert seen (it stays in the data for the record, just off the "needs attention" list) */
export async function acknowledgeAlert(classId: string, alertId: number) {
  await db
    .update(safetyAlerts)
    .set({ acknowledgedAt: new Date() })
    .where(and(eq(safetyAlerts.id, alertId), eq(safetyAlerts.classId, classId)))
    .run();
}
