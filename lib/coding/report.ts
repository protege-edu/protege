import "server-only";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { classes, gloams, students, teachSessions } from "@/lib/db/schema";
import { BELTS } from "@/lib/coding/belts";
import { CODING_LESSONS } from "@/lib/lesson";

/**
 * THE CENTRE RESULTS REPORT (coding-centre — the HQ evidence, see CODING-CENTRE.md "GO-TO-MARKET PLAN").
 * Aggregates REAL usage from the existing tables for one director (teacherId), across all their dojos
 * (classes). Nothing is invented — every number is derived honestly from what ninjas actually did:
 *   - ninjas            = students in the director's classes
 *   - ninjas active     = a ninja with a finished coding teach-session OR seen in the last 30 days
 *   - check-ins         = finished teach-sessions on a built-in CODING lesson (that IS a check-in)
 *   - belt distribution = each ninja's remembered coding level (gloams.coding_level) mapped to a belt
 *   - ideas taught      = sum of gloams.lessons (lessons taught all the way through)
 * Parent notes are printed client-side and never logged, so this report does NOT fake a count — it states
 * honestly that a parent note is available after every check-in. Read-only; nicknames only, nothing personal.
 */

const CODING_IDS = new Set(CODING_LESSONS.map((l) => l.id));
const last = CODING_LESSONS.length - 1;
const ACTIVE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

const beltIndexForLevel = (level: number): number => {
  const id = CODING_LESSONS[Math.max(0, Math.min(last, level))]?.id;
  if (!id) return 0;
  const i = BELTS.findIndex((b) => b.lessonIds.includes(id));
  return i < 0 ? 0 : i;
};

export type BeltCount = { name: string; swatch: string; icon: string; count: number };
export type DojoSummary = {
  id: string;
  name: string;
  code: string | null;
  ninjas: number;
  active: number;
  checkIns: number;
  ideasTaught: number;
};

export type CentreReport = {
  director: string;
  dojos: number;
  ninjas: number;
  active: number;
  checkIns: number;
  ideasTaught: number;
  /** ninjas at or past each belt's starting step (highest belt reached), in belt order */
  belts: BeltCount[];
  perDojo: DojoSummary[];
  /** true if there's simply no usage yet (a brand-new centre) — the report says so plainly */
  empty: boolean;
};

/** Build the whole-centre report for a director. Handles a brand-new centre (all zeros) gracefully. */
export async function centreReport(teacherId: string, directorName: string): Promise<CentreReport> {
  const rooms = await db.select().from(classes).where(eq(classes.teacherId, teacherId)).all();

  const beltCounts = BELTS.map(() => 0);
  const perDojo: DojoSummary[] = [];
  let totalNinjas = 0;
  let totalActive = 0;
  let totalCheckIns = 0;
  let totalIdeas = 0;
  const since = Date.now() - ACTIVE_WINDOW_MS;

  for (const c of rooms) {
    const kids = await db.select({ id: students.id, lastSeenAt: students.lastSeenAt }).from(students).where(eq(students.classId, c.id)).all();
    const ids = kids.map((k) => k.id);

    // check-ins = finished teach-sessions on a built-in coding lesson, by this dojo's ninjas
    let checkIns = 0;
    const activeByCheckin = new Set<string>();
    if (ids.length) {
      const sessions = await db
        .select({ studentId: teachSessions.studentId, lessonId: teachSessions.lessonId })
        .from(teachSessions)
        .where(and(inArray(teachSessions.studentId, ids), isNotNull(teachSessions.finishedAt)))
        .all();
      for (const s of sessions) {
        if (CODING_IDS.has(s.lessonId)) {
          checkIns += 1;
          activeByCheckin.add(s.studentId);
        }
      }
    }

    // belts + ideas-taught from each ninja's gloam row
    let ideas = 0;
    if (ids.length) {
      const glooms = await db.select({ studentId: gloams.studentId, codingLevel: gloams.codingLevel, lessons: gloams.lessons }).from(gloams).where(inArray(gloams.studentId, ids)).all();
      for (const g of glooms) {
        ideas += g.lessons ?? 0;
        beltCounts[beltIndexForLevel(g.codingLevel ?? 0)] += 1;
      }
      // ninjas with a gloam row but no level progress still count as "no belt yet" (belt index 0) — handled above.
      // ninjas with NO gloam row at all: count them at the first belt step so the distribution sums to #ninjas.
      const withGloam = new Set(glooms.map((g) => g.studentId));
      for (const id of ids) if (!withGloam.has(id)) beltCounts[0] += 1;
    }

    // active = checked in OR seen in the last 30 days
    let active = activeByCheckin.size;
    for (const k of kids) {
      if (activeByCheckin.has(k.id)) continue;
      if (k.lastSeenAt && k.lastSeenAt.getTime() >= since) active += 1;
    }

    totalNinjas += ids.length;
    totalActive += active;
    totalCheckIns += checkIns;
    totalIdeas += ideas;
    perDojo.push({ id: c.id, name: c.name, code: c.code, ninjas: ids.length, active, checkIns, ideasTaught: ideas });
  }

  const belts: BeltCount[] = BELTS.map((b, i) => ({ name: b.name, swatch: b.swatch, icon: b.icon, count: beltCounts[i] }));

  return {
    director: directorName,
    dojos: rooms.length,
    ninjas: totalNinjas,
    active: totalActive,
    checkIns: totalCheckIns,
    ideasTaught: totalIdeas,
    belts,
    perDojo,
    empty: totalNinjas === 0 && totalCheckIns === 0,
  };
}
