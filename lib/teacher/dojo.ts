import "server-only";
import { asc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { classes, gloams, students } from "@/lib/db/schema";
import { BELTS, type Belt } from "@/lib/coding/belts";
import { CODING_LESSONS } from "@/lib/lesson";

/**
 * THE DOJO ROSTER (coding-centre spine — point 9 "director dashboard", see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * A director is a reused teacher; a dojo is a reused class; a ninja is a reused student. This reads a director's
 * classes and each ninja's remembered coding level (gloams.coding_level) and maps it to a belt, so the director
 * sees every ninja's belt + level at a glance. Reuses the existing tables entirely — it does NOT touch the live
 * teacher dashboard; it's a separate read for the coding-centre view only. Nicknames only, never anything personal.
 */

export type NinjaRow = {
  nickname: string;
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
          nickname: k.nickname,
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
