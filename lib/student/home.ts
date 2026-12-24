import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { styleForGrade } from "@/lib/age-styles";
import { levelFor, type GloamLevel } from "@/lib/companion/level";
import { db } from "@/lib/db/client";
import { classLessons, classes, gloams, students, teachers, teachSessions } from "@/lib/db/schema";
import { CODING_LESSONS } from "@/lib/lesson";
import type { AccessPatch } from "@/lib/access/settings";
import { TRICKS, type TrickName } from "@/lib/gloam-rig/brain";
import { classLessonList } from "@/lib/teacher/classes";
import { getApprovedLesson } from "@/lib/teacher/lessons";
import { keepsakeSeed, keepsakesOf, type Keepsake } from "@/lib/keepsake/store";
import { stashOf, type StashState } from "./stash";
import { studentAccessParts } from "./access";

export interface StudentHome {
  nickname: string;
  className: string;
  /** this is a coding-centre DOJO (owner is a centre director), so the home reads in dojo words, not school words */
  centre: boolean;
  ageStyle: string;
  language: "en" | "fr";
  metGloam: boolean;
  paused: boolean;
  gloam: GloamLevel & { tricks: TrickName[]; lessonsFinished: number };
  lessons: { id: string; title: string; ideas: number; lit: number; finished: boolean; started: boolean; dueAt: number | null }[];
  /** their Ways to play: their own choices and their teacher's accommodations (null: none) */
  access: { own: AccessPatch | null; accommodations: AccessPatch | null };
  /** every idea this student has taught Gloam, newest lesson first (Gloam's journal across the year) */
  journal: { lesson: string; ideas: { name: string; recap: string }[] }[];
  /** Gloam's stash: their jar, what they've bought, and what stands around Gloam's home */
  stash: StashState;
  /** the moths this student has drawn in by teaching (private — never shown to anyone else) */
  moths: import("@/lib/moth/discover").Catch[];
  /** the brass keepsakes on Gloam's lantern cord — one per idea taught clearly (private) */
  keepsakes: import("@/lib/keepsake/store").Keepsake[];
  /** the NAME of the last concept this student fully taught Gloam, so Gloam greets them remembering it on the
   *  home screen (a hand-written line only — never sent to the AI). null until they've lit their first idea. */
  lastConcept: string | null;
  /** the shared class valley: how much light the WHOLE class has brought to this world together. Counts only —
   *  never a nickname — so it stays privacy-safe. `lit` = how many classmates have taught Gloam at least one idea.
   *  `mostTaught` = the idea the most classmates have lit (name + count; null until 2+ classmates share one). */
  classLight: { ideas: number; classmates: number; lit: number; mostTaught: { name: string; classmates: number } | null; classmateLights: number[] };
}

/** Everything on a student's home page ("your Gloam") */
export async function studentHome(studentId: string): Promise<StudentHome | null> {
  const s = await db.select().from(students).where(eq(students.id, studentId)).get();
  if (!s?.classId) return null;
  const c = await db.select().from(classes).where(eq(classes.id, s.classId)).get();
  if (!c) return null;
  const g = await db.select().from(gloams).where(eq(gloams.studentId, studentId)).get();
  const level = levelFor(g?.light ?? 0);
  // CODING-CENTRE: a dojo belongs to a centre director (teachers.kind 'centre'). Its lessons are the BUILT-IN coding
  // belt lessons (never classLessons rows), so a ninja's home must source those — otherwise it shows an empty home,
  // the "unconnected" feeling. The `centre` flag also lets the home read in dojo words. Same owner check classPreview uses.
  const owner = c.teacherId ? await db.select({ kind: teachers.kind }).from(teachers).where(eq(teachers.id, c.teacherId)).get() : null;
  const centre = owner?.kind === "centre";
  // in the order the teacher set (a unit's lessons in order); a dojo's "unit" is the built-in coding belt path
  const assigned = centre ? CODING_LESSONS.map((l) => ({ id: l.id, dueAt: null as number | null })) : await classLessonList(c.id);
  const sessions = await db.select().from(teachSessions).where(eq(teachSessions.studentId, studentId)).orderBy(desc(teachSessions.updatedAt)).all();

  const ids = [...new Set([...assigned.map((a) => a.id), ...sessions.map((x) => x.lessonId)])];
  const found = new Map(await Promise.all(ids.map(async (id) => [id, await getApprovedLesson(id)] as const)));

  const lessons = assigned.flatMap((a) => {
    const lesson = found.get(a.id);
    if (!lesson) return [];
    const mine = sessions.find((x) => x.lessonId === a.id);
    const u = mine?.understanding ?? {};
    return [{ id: lesson.id, title: lesson.title, ideas: lesson.concepts.length, lit: lesson.concepts.filter((x) => u[x.id] === 3).length, finished: !!mine?.finishedAt, started: !!mine, dueAt: a.dueAt }];
  });

  // the shared class valley: tally the light the whole class has brought in (counts only, no nicknames).
  const classSessions = await db
    .select({ studentId: teachSessions.studentId, understanding: teachSessions.understanding })
    .from(teachSessions)
    .where(eq(teachSessions.classId, c.id))
    .all();
  const litBy = new Set<string>();
  const litPerStudent = new Map<string, number>(); // how many ideas each classmate lit (id only to tally; never leaves as an id)
  let classIdeas = 0;
  // which idea the class has taught Gloam the most — concept NAMES + a count of classmates, never who (privacy-safe,
  // and only surfaced once 2+ classmates have lit it so it's genuinely "the class", not one student)
  const conceptName = new Map<string, string>();
  for (const a of assigned) {
    const l = found.get(a.id);
    if (l) for (const cc of l.concepts) conceptName.set(cc.id, cc.name);
  }
  const litCount = new Map<string, number>();
  for (const cs of classSessions) {
    let n = 0;
    for (const [cid, v] of Object.entries(cs.understanding ?? {})) {
      if (v !== 3) continue;
      n++;
      if (conceptName.has(cid)) litCount.set(cid, (litCount.get(cid) ?? 0) + 1);
    }
    classIdeas += n;
    if (n > 0) litBy.add(cs.studentId);
    litPerStudent.set(cs.studentId, (litPerStudent.get(cs.studentId) ?? 0) + n);
  }
  let mostTaught: { name: string; classmates: number } | null = null;
  for (const [cid, n] of litCount) if (n >= 2 && (!mostTaught || n > mostTaught.classmates)) mostTaught = { name: conceptName.get(cid)!, classmates: n };
  const roster = await db.select({ id: students.id }).from(students).where(eq(students.classId, c.id)).all();
  // the class as an ANONYMOUS multiset of brightnesses: one number per classmate (this student excluded) = how many
  // ideas they've lit. No id, no nickname, sorted so a position can't map back to anyone. Lets the valley show the
  // class's Gloams gathered, each lit by its own teaching, without naming a soul.
  const classmateLights = roster
    .filter((r) => r.id !== s.id)
    .map((r) => litPerStudent.get(r.id) ?? 0)
    .sort((a, b) => b - a);
  const classLight = { ideas: classIdeas, classmates: roster.length, lit: litBy.size, mostTaught, classmateLights };

  const journal = sessions.flatMap((x) => {
    const lesson = found.get(x.lessonId);
    if (!lesson) return [];
    const ideas = lesson.concepts.filter((cc) => x.understanding[cc.id] === 3).map((cc) => ({ name: cc.name, recap: cc.recap }));
    return ideas.length ? [{ lesson: lesson.title, ideas }] : [];
  });

  return {
    stash: await stashOf(studentId),
    moths: g?.moths ?? [],
    keepsakes: g?.keepsakes ?? [],
    lastConcept: g?.lastLitConcept ?? null,
    classLight,
    nickname: s.nickname,
    className: c.name,
    centre,
    ageStyle: styleForGrade(c.grade).id,
    language: c.language === "fr" ? "fr" : "en",
    metGloam: !!s.metGloamAt,
    paused: !!c.pausedAt,
    gloam: { ...level, tricks: TRICKS.filter((t) => level.level >= t.level).map((t) => t.name), lessonsFinished: g?.lessons ?? 0 },
    lessons,
    journal,
    access: await studentAccessParts(studentId),
  };
}

export interface DreamMemory {
  conceptId: string;
  concept: string;
  seed: number;
  steadiness?: Keepsake["steadiness"];
  lastTended?: number;
}

/**
 * Every idea this student has actually TAUGHT Gloam (understanding level 3 — a lit candle), as dream memories.
 * This is the source for The Long Dream (/dream): the dream is about what you taught, so it must use the taught
 * concepts, NOT the narrower "keepsake" set (which is only forged for ideas won perfectly). Steadiness carries over
 * from the matching keepsake if the student has re-steadied it in the dream before; otherwise it starts fresh.
 */
export async function dreamMemoriesOf(studentId: string): Promise<DreamMemory[]> {
  const sessions = await db.select().from(teachSessions).where(eq(teachSessions.studentId, studentId)).orderBy(desc(teachSessions.updatedAt)).all();
  const ids = [...new Set(sessions.map((x) => x.lessonId))];
  const found = new Map(await Promise.all(ids.map(async (id) => [id, await getApprovedLesson(id)] as const)));
  const keeps = await keepsakesOf(studentId);
  const byName = new Map(keeps.map((k) => [k.concept.toLowerCase(), k]));
  const seen = new Set<string>();
  const out: DreamMemory[] = [];
  for (const x of sessions) {
    const lesson = found.get(x.lessonId);
    if (!lesson) continue;
    for (const cc of lesson.concepts) {
      if (x.understanding?.[cc.id] !== 3) continue; // only ideas they actually taught (lit candle)
      const key = cc.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const k = byName.get(key);
      out.push({ conceptId: cc.id, concept: cc.name, seed: k?.seed ?? keepsakeSeed(cc.id), steadiness: k?.steadiness, lastTended: k?.lastTended });
    }
  }
  return out;
}

/** Is this lesson one the student's class was given? */
export async function lessonAssigned(studentId: string, lessonId: string): Promise<boolean> {
  const s = await db.select({ classId: students.classId }).from(students).where(eq(students.id, studentId)).get();
  if (!s?.classId) return false;
  return !!await db.select().from(classLessons).where(and(eq(classLessons.classId, s.classId), eq(classLessons.lessonId, lessonId))).get();
}
