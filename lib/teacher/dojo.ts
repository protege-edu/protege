import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { classes, gloams, messages, students, teachSessions } from "@/lib/db/schema";
import { BELTS, type Belt } from "@/lib/coding/belts";
import { CODING_LESSONS } from "@/lib/lesson";
import { createClass } from "./classes";

/** A dojo is a reused class set to the senior age style (grade 9), so the coding lessons + live AI fit. */
const DOJO_GRADE = 9;

/** Make a new dojo for this director (a reused class, senior grade). Returns its id. */
export async function createDojo(directorId: string, name: string): Promise<string> {
  return createClass(name.trim().slice(0, 60) || "My dojo", DOJO_GRADE, directorId);
}

/** Rename one of this director's dojos (a reused class). Only touches a class the director owns. */
export async function renameDojo(directorId: string, dojoId: string, name: string): Promise<boolean> {
  const clean = name.trim().slice(0, 60);
  if (!clean) return false;
  const res = await db.update(classes).set({ name: clean }).where(and(eq(classes.id, dojoId), eq(classes.teacherId, directorId))).run();
  return res.rowsAffected > 0;
}

export type ChatLine = { from: "student" | "gloam" | "rival" | "muddle"; text: string };

/**
 * A sensei/director READING a ninja's chat with Gloam (coding-centre — compliance: staff can read any ninja's
 * chat; see CODING-CENTRE.md BUILD 1). Only a ninja in a dojo this director owns; nicknames only. Read-only — it
 * never touches the teach loop. Returns the full back-and-forth across the ninja's sessions, oldest first.
 */
export async function ninjaChat(directorId: string, studentId: string): Promise<{ nickname: string; chat: ChatLine[] } | null> {
  const kid = await db
    .select({ nickname: students.nickname })
    .from(students)
    .innerJoin(classes, eq(students.classId, classes.id))
    .where(and(eq(students.id, studentId), eq(classes.teacherId, directorId)))
    .get();
  if (!kid) return null;
  const rows = await db
    .select({ from: messages.from, text: messages.text })
    .from(messages)
    .innerJoin(teachSessions, eq(messages.sessionId, teachSessions.id))
    .where(eq(teachSessions.studentId, studentId))
    .orderBy(asc(messages.createdAt))
    .all();
  return { nickname: kid.nickname, chat: rows };
}

/**
 * A sensei/director turning live Gloam (AI) ON or OFF for one ninja — the recorded consent flag the compliance
 * gate reads (lib/policy/ninja-ai.ts). Only touches a ninja in a dojo this director owns; preserves the rest of
 * the ninja's access settings. Default is OFF (scripted), so turning it on is an explicit, recorded consent.
 */
export async function setNinjaAI(directorId: string, studentId: string, on: boolean): Promise<boolean> {
  const row = await db
    .select({ access: students.access })
    .from(students)
    .innerJoin(classes, eq(students.classId, classes.id))
    .where(and(eq(students.id, studentId), eq(classes.teacherId, directorId)))
    .get();
  if (!row) return false;
  const access = { ...((row.access as Record<string, unknown>) ?? {}), aiConsent: on };
  await db.update(students).set({ access }).where(eq(students.id, studentId)).run();
  return true;
}

/**
 * THE DOJO ROSTER (coding-centre spine — point 9 "director dashboard", see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * A director is a reused teacher; a dojo is a reused class; a ninja is a reused student. This reads a director's
 * classes and each ninja's remembered coding level (gloams.coding_level) and maps it to a belt, so the director
 * sees every ninja's belt + level at a glance. Reuses the existing tables entirely — it does NOT touch the live
 * teacher dashboard; it's a separate read for the coding-centre view only. Nicknames only, never anything personal.
 */

export type NinjaRow = {
  /** the student id — used by the sensei AI toggle (never shown to a kid) */
  id: string;
  nickname: string;
  /** live Gloam (AI) turned on for this ninja — the recorded consent flag (coding-centre AI, default off/safe) */
  aiOn: boolean;
  /** 0-based level index into the built-in CODING lessons */
  level: number;
  /** the lesson title at that level (what their next check-in is about) */
  lessonTitle: string;
  belt: { name: string; swatch: string; icon: string } | null;
  /** lessons taught all the way through (a light activity signal; never a score) */
  taught: number;
};

export type DojoClass = { id: string; name: string; code: string | null; ninjas: NinjaRow[] };

const last = CODING_LESSONS.length - 1;
const beltForLevel = (level: number): Belt | null => {
  const id = CODING_LESSONS[Math.max(0, Math.min(last, level))]?.id;
  return id ? BELTS.find((b) => b.lessonIds.includes(id)) ?? null : null;
};

/** Every dojo (class) this director owns, with its ninjas' belts + levels. Empty array if they have none yet. */
export async function dojoRoster(teacherId: string): Promise<DojoClass[]> {
  const rooms = await db.select().from(classes).where(eq(classes.teacherId, teacherId)).orderBy(asc(classes.createdAt)).all();
  return Promise.all(
    rooms.map(async (c) => {
      const kids = await db.select().from(students).where(eq(students.classId, c.id)).orderBy(asc(students.nickname)).all();
      const ids = kids.map((k) => k.id);
      const glooms = ids.length ? await db.select({ studentId: gloams.studentId, codingLevel: gloams.codingLevel, lessons: gloams.lessons }).from(gloams).where(inArray(gloams.studentId, ids)).all() : [];
      const byId = new Map(glooms.map((g) => [g.studentId, g]));
      const ninjas: NinjaRow[] = kids.map((k) => {
        const g = byId.get(k.id);
        const level = Math.max(0, Math.min(last, g?.codingLevel ?? 0));
        const belt = beltForLevel(level);
        return {
          id: k.id,
          nickname: k.nickname,
          aiOn: (k.access as { aiConsent?: boolean } | null)?.aiConsent === true,
          level,
          lessonTitle: CODING_LESSONS[level]?.title ?? "",
          belt: belt ? { name: belt.name, swatch: belt.swatch, icon: belt.icon } : null,
          taught: g?.lessons ?? 0,
        };
      });
      return { id: c.id, name: c.name, code: c.code, ninjas };
    }),
  );
}
