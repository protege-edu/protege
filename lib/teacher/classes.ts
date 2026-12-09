import "server-only";
import { randomInt, randomUUID } from "node:crypto";
import { and, asc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db, together } from "@/lib/db/client";
import { classBosses, classBossHits, classLessons, classes, conceptEvents, encounters, gloams, messages, safetyAlerts, students, teachSessions } from "@/lib/db/schema";
import type { Level, LessonBlueprint } from "@/lib/lesson/types";
import { keySize } from "@/lib/student/pictures";
import { newClassDeleteOn } from "@/lib/privacy/retention";
import { getApprovedLesson } from "./lessons";

export type ClassRow = typeof classes.$inferSelect;

// Join codes: a short word and two numbers, like GLOW-42. Easy to read off a projector and say out loud.
// (40 words x 90 numbers = 3600 codes; wrong guesses are rate-limited in app/api/join)
const WORDS = [
  "GLOW", "MOSS", "FERN", "MOTH", "STAR", "LAMP", "WICK", "OWL", "PINE", "MIST", "DUSK", "LEAF", "BEAM", "RAIN", "WAVE", "SEED", "HILL", "COVE", "REED", "ECHO",
  "OAK", "BAY", "SKY", "DEW", "FOX", "ELM", "BRIM", "CLAY", "DUNE", "FAWN", "GALE", "HAZE", "KITE", "LARK", "MAPLE", "NEST", "PEAK", "ROOK", "TIDE", "WREN",
];

/** True if a database error is "that code is already taken" (the unique index on classes.code caught a collision) */
function codeTaken(e: unknown): boolean {
  return /UNIQUE constraint failed: ?classes\.code/i.test(String((e as { message?: string })?.message ?? e));
}

/** A transient "the database is busy right now" error (many writes at once): worth a quick retry, not a failure */
function dbBusy(e: unknown): boolean {
  return /database is locked|SQLITE_BUSY|busy/i.test(String((e as { message?: string })?.message ?? e));
}
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * A class code no class has yet, like GLOW-42. Checked against every class, so two classes never share one
 * (the database's unique index is the real guarantee; this just picks a free one to try). Starts short and
 * friendly (WORD-NN); if those are filling up it quietly widens (WORD-NNN, then WORD-NNNN), so codes can
 * never run out however many classes exist.
 */
export async function newClassCode(): Promise<string> {
  for (const digits of [2, 2, 2, 3, 4]) {
    const lo = 10 ** (digits - 1);
    for (let tries = 0; tries < 40; tries++) {
      const code = `${WORDS[randomInt(WORDS.length)]}-${randomInt(lo, lo * 10)}`;
      if (!await db.select({ id: classes.id }).from(classes).where(eq(classes.code, code)).get()) return code;
    }
  }
  // (astronomically unlikely to reach here; a last resort that is still certainly unique)
  for (;;) {
    const code = `${WORDS[randomInt(WORDS.length)]}-${randomInt(100000, 1000000)}`;
    if (!await db.select({ id: classes.id }).from(classes).where(eq(classes.code, code)).get()) return code;
  }
}

/** Make the code look like ours, whatever a student typed ("glow 42", "Glow-42 ") */
export function normalizeCode(raw: string): string {
  const m = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").match(/^([A-Z]+)(\d+)$/);
  return m ? `${m[1]}-${m[2]}` : raw.toUpperCase().trim();
}

export async function classByCode(raw: string) {
  return await db.select().from(classes).where(eq(classes.code, normalizeCode(raw))).get() ?? null;
}

export async function listClasses(teacherId: string) {
  const rows = await db.select().from(classes).where(eq(classes.teacherId, teacherId)).orderBy(asc(classes.createdAt)).all();
  // classes made before codes existed get one now
  for (const c of rows) if (!c.code) await db.update(classes).set({ code: (c.code = await newClassCode()) }).where(eq(classes.id, c.id)).run();
  return Promise.all(
    rows.map(async (c) => ({
      ...c,
      students: (await db.select({ id: students.id }).from(students).where(eq(students.classId, c.id)).all()).length,
      lessons: await classLessonList(c.id),
    })),
  );
}

/** A class, only if it belongs to this teacher */
export async function getClass(id: string, teacherId: string) {
  const c = await db.select().from(classes).where(eq(classes.id, id)).get();
  if (!c || c.teacherId !== teacherId) return null;
  if (!c.code) await db.update(classes).set({ code: (c.code = await newClassCode()) }).where(eq(classes.id, c.id)).run();
  return c;
}

export async function createClass(name: string, grade: number, teacherId: string, language: "en" | "fr" = "en") {
  const id = randomUUID();
  // the board's retention rule decides when it's cleared out (lib/privacy/retention.ts); the teacher can set a date.
  // if two classes are made at the very same instant and pick the same code, the database rejects the second: it
  // just tries another, so a code is never shared and a teacher never sees an error
  for (let tries = 0; ; tries++) {
    try {
      await db.insert(classes).values({ id, name, grade, teacherId, language, code: await newClassCode(), createdAt: new Date(), deleteOn: newClassDeleteOn() }).run();
      return id;
    } catch (e) {
      if (tries < 8 && (codeTaken(e) || dbBusy(e))) {
        if (dbBusy(e)) await wait(20 * (tries + 1));
        continue;
      }
      throw e;
    }
  }
}

/**
 * A class's lessons, in the order its students see them (the teacher can move them), approved ones only.
 * `latest` is the one given most recently: what the class is probably on right now.
 */
export async function classLessonList(classId: string): Promise<{ id: string; title: string; latest: boolean; dueAt: number | null }[]> {
  const rows = await db
    .select()
    .from(classLessons)
    .where(eq(classLessons.classId, classId))
    // (lessons given before there was an order keep the order they were given in)
    .orderBy(sql`coalesce(${classLessons.position}, 1e9)`, asc(classLessons.assignedAt))
    .all();
  const newest = Math.max(0, ...rows.map((r) => r.assignedAt.getTime()));
  const found = await Promise.all(rows.map((r) => getApprovedLesson(r.lessonId)));
  return rows.flatMap((r, i) => {
    const l = found[i];
    return l ? [{ id: l.id, title: l.title, latest: r.assignedAt.getTime() === newest, dueAt: r.dueAt?.getTime() ?? null }] : [];
  });
}

/** Set (or clear, with null) a lesson's deadline for one class. */
export async function setLessonDeadline(classId: string, lessonId: string, dueAt: Date | null) {
  await db.update(classLessons).set({ dueAt }).where(and(eq(classLessons.classId, classId), eq(classLessons.lessonId, lessonId))).run();
}

/**
 * For the teacher: how many students are past a deadline without finishing, per lesson. Only lessons whose
 * deadline has already passed appear. Quiet by design — a count the teacher can glance at, never an alarm.
 */
export async function overdueCounts(classId: string): Promise<Record<string, number>> {
  const now = Date.now();
  const due = (await db.select().from(classLessons).where(eq(classLessons.classId, classId)).all()).filter((r) => r.dueAt && r.dueAt.getTime() < now);
  if (!due.length) return {};
  const kids = await db.select({ id: students.id }).from(students).where(eq(students.classId, classId)).all();
  if (!kids.length) return {};
  const ids = kids.map((k) => k.id);
  const out: Record<string, number> = {};
  for (const r of due) {
    const done = new Set(
      (await db
        .select({ sid: teachSessions.studentId })
        .from(teachSessions)
        .where(and(eq(teachSessions.lessonId, r.lessonId), inArray(teachSessions.studentId, ids), isNotNull(teachSessions.finishedAt)))
        .all()).map((x) => x.sid),
    );
    const behind = ids.filter((id) => !done.has(id)).length;
    if (behind > 0) out[r.lessonId] = behind;
  }
  return out;
}

/** Give a class a lesson: it goes at the end of the class's list (giving it again changes nothing) */
export async function assignLesson(classId: string, lessonId: string) {
  const end = (await db.select({ n: sql<number>`coalesce(max(${classLessons.position}), -1) + 1` }).from(classLessons).where(eq(classLessons.classId, classId)).get())?.n ?? 0;
  await db.insert(classLessons).values({ classId, lessonId, assignedAt: new Date(), position: end }).onConflictDoNothing().run();
}

/** Take a lesson away from a class. What students taught Gloam in it stays (giving it back brings it back). */
export async function unassignLesson(classId: string, lessonId: string) {
  await db.delete(classLessons).where(and(eq(classLessons.classId, classId), eq(classLessons.lessonId, lessonId))).run();
}

/** Move a lesson one place earlier (-1) or later (+1) in the class's list */
export async function moveLesson(classId: string, lessonId: string, by: -1 | 1) {
  const ids = (await db
    .select({ id: classLessons.lessonId })
    .from(classLessons)
    .where(eq(classLessons.classId, classId))
    .orderBy(sql`coalesce(${classLessons.position}, 1e9)`, asc(classLessons.assignedAt))
    .all())
    .map((r) => r.id);
  const at = ids.indexOf(lessonId);
  const to = at + by;
  if (at < 0 || to < 0 || to >= ids.length) return;
  [ids[at], ids[to]] = [ids[to], ids[at]];
  await together(ids.map((id, position) => db.update(classLessons).set({ position }).where(and(eq(classLessons.classId, classId), eq(classLessons.lessonId, id)))));
}

export interface StudentRow {
  id: string;
  nickname: string;
  understanding: Record<string, Level>;
  /** Ideas they've tried at least twice without it clicking */
  stuck: string[];
  messages: number;
  finished: boolean;
  lastActive: Date | null;
  /** on Protégé right now (seen in the last 90 seconds) */
  online: boolean;
  /** the game layer: each idea's challenge (won or skipped) and whether they beat the Muddle. Never a score. */
  challenges: Record<string, "won" | "skipped">;
  beatBoss: boolean;
}

export interface Dashboard {
  students: StudentRow[];
  /** Sentences a teacher can act on: "7 of 12 students think …" */
  insights: { conceptId: string; count: number; total: number; text: string }[];
  /** How many students have each idea lit */
  litCount: Record<string, number>;
  /** fireflies the whole class has caught (one number for everyone: no names, no ranking) */
  fireflies: number;
  /** the class's latest challenge wins, newest first, WITHOUT names (for the projector's class jar) */
  moments: { id: number; kind: string; at: number }[];
}

/**
 * Everything the teacher's live dashboard shows for one class and one lesson.
 * No grades, no percentages: candles, who's stuck, and what the class thinks.
 */
export async function dashboard(classId: string, lesson: LessonBlueprint): Promise<Dashboard> {
  const kids = await db.select().from(students).where(eq(students.classId, classId)).orderBy(asc(students.nickname)).all();
  const sessions = kids.length
    ? await db
        .select()
        .from(teachSessions)
        .where(and(eq(teachSessions.lessonId, lesson.id), eq(teachSessions.classId, classId), inArray(teachSessions.studentId, kids.map((k) => k.id))))
        .orderBy(asc(teachSessions.createdAt))
        .all()
    : [];
  // each student's most complete go at this lesson (the same one their conversation is read from), so a replay
  // of a finished lesson never shows up as "hasn't started"
  const byStudent = new Map<string, typeof sessions>();
  for (const s of sessions) byStudent.set(s.studentId, [...(byStudent.get(s.studentId) ?? []), s]);
  const sessionByStudent = new Map([...byStudent].map(([id, rows]) => [id, bestSession(rows)!]));
  const events = sessions.length
    ? await db.select().from(conceptEvents).where(inArray(conceptEvents.sessionId, sessions.map((s) => s.id))).all()
    : [];
  const played = sessions.length ? await db.select().from(encounters).where(inArray(encounters.sessionId, sessions.map((s) => s.id))).all() : [];
  const jar = kids.length ? await db.select({ n: sql<number>`coalesce(sum(${gloams.fireflies}), 0)` }).from(gloams).where(inArray(gloams.studentId, kids.map((k) => k.id))).get() : null;

  const rows: StudentRow[] = kids.map((k) => {
    const s = sessionByStudent.get(k.id);
    const mine = s ? events.filter((e) => e.sessionId === s.id) : [];
    const understanding = (s?.understanding ?? {}) as Record<string, Level>;
    const stuck = lesson.concepts
      .filter((c) => {
        const tries = mine.filter((e) => e.conceptId === c.id);
        return (understanding[c.id] ?? 0) < 3 && tries.length >= 2 && tries.slice(-2).every((e) => e.levelAfter === e.levelBefore);
      })
      .map((c) => c.id);
    return {
      id: k.id,
      nickname: k.nickname,
      understanding,
      stuck,
      messages: mine.length,
      finished: !!s?.finishedAt,
      lastActive: s?.updatedAt ?? null,
      online: !!k.lastSeenAt && Date.now() - k.lastSeenAt.getTime() < 90_000,
      challenges: Object.fromEntries(played.filter((e) => s && e.sessionId === s.id && e.kind !== "boss" && e.conceptId).map((e) => [e.conceptId!, e.outcome])),
      beatBoss: played.some((e) => s && e.sessionId === s.id && e.kind === "boss" && e.outcome === "won"),
    };
  });

  // Misconceptions: students who explained an idea with the WRONG version at least once
  const total = rows.filter((r) => r.messages > 0).length;
  const insights = lesson.concepts
    .map((c) => {
      const who = new Set(events.filter((e) => e.conceptId === c.id && e.quality === "wrong").map((e) => e.sessionId));
      return { conceptId: c.id, count: who.size, total, text: c.misconception };
    })
    .filter((i) => i.count > 0)
    .sort((a, b) => b.count - a.count);

  const litCount = Object.fromEntries(lesson.concepts.map((c) => [c.id, rows.filter((r) => (r.understanding[c.id] ?? 0) === 3).length]));
  // (anonymous on purpose: the class jar on the projector celebrates the class, never one student)
  const moments = played
    .filter((e) => e.outcome === "won")
    .sort((a, b) => b.id - a.id)
    .slice(0, 12)
    .map((e) => ({ id: e.id, kind: e.kind, at: e.createdAt.getTime() }));
  return { students: rows, insights, litCount, fireflies: Number(jar?.n ?? 0), moments };
}

/** One student's conversation, for the teacher to read */
/**
 * A student's most complete go at a lesson: the one with the most candles lit, then the most recent. So when a
 * student replays a finished lesson ("teach again" makes a fresh session), the teacher still sees their finished
 * work, not a blank "hasn't started" — and an older empty go never hides a newer one with real teaching in it.
 */
function bestSession<T extends { understanding: Record<string, number>; finishedAt: Date | null; updatedAt: Date }>(sessions: T[]): T | null {
  const lit = (s: T) => Object.values(s.understanding ?? {}).reduce<number>((a, b) => a + b, 0);
  return (
    [...sessions].sort(
      (a, b) => lit(b) - lit(a) || (b.finishedAt ? 1 : 0) - (a.finishedAt ? 1 : 0) || b.updatedAt.getTime() - a.updatedAt.getTime(),
    )[0] ?? null
  );
}

/** One concept's journey for a student: how their understanding of it grew, explanation by explanation. */
export interface ConceptTimeline {
  conceptId: string;
  name: string;
  /** current level (0 not yet .. 3 lit) — the teacher may have corrected it, so this wins */
  level: number;
  /** each explanation they gave, in order: its quality and the level it moved understanding to */
  steps: { quality: "wrong" | "vague" | "partial" | "clear"; to: number; at: number }[];
  /** the NAMED misconceptions this student actually held on this concept, with their OWN words as proof — the
   *  checkable read a teacher can click open and defend to a parent. Empty when they never hit a named wrong belief. */
  held: { id: string; label: string; message: string; at: number }[];
  /** did they reach understood WITH a real WHY (a "clear" step where they explained why/how) — truly reasoned it,
   *  not just eventually got there. The honest "understood": kids still light every candle, this flags the real ones. */
  reasoned: boolean;
}

/**
 * The competence timeline: for one session, how each concept's understanding GREW over time — the proof that a
 * student understood more after teaching than before. Built from conceptEvents (every judged explanation, with
 * a timestamp and the level it moved to). Only concepts the student actually worked on appear.
 */
export async function studentTimeline(sessionId: string, lesson: LessonBlueprint): Promise<ConceptTimeline[]> {
  const evs = await db.select().from(conceptEvents).where(eq(conceptEvents.sessionId, sessionId)).orderBy(asc(conceptEvents.createdAt)).all();
  const byConcept = new Map<string, typeof evs>();
  for (const e of evs) byConcept.set(e.conceptId, [...(byConcept.get(e.conceptId) ?? []), e]);
  const sess = await db.select({ u: teachSessions.understanding }).from(teachSessions).where(eq(teachSessions.id, sessionId)).get();
  const u = (sess?.u ?? {}) as Record<string, number>;
  return lesson.concepts.flatMap((c) => {
    const list = byConcept.get(c.id) ?? [];
    if (!list.length) return [];
    const named = new Map((c.misconceptions ?? []).map((m) => [m.id, m.label]));
    // the named misconceptions they held, with their verbatim words — most recent per misconception, so the
    // teacher sees the clearest proof without a wall of repeats
    const heldMap = new Map<string, { id: string; label: string; message: string; at: number }>();
    for (const e of list) {
      if (!e.misconceptionId || !named.has(e.misconceptionId)) continue;
      heldMap.set(e.misconceptionId, { id: e.misconceptionId, label: named.get(e.misconceptionId)!, message: e.message ?? "", at: e.createdAt.getTime() });
    }
    return [{
      conceptId: c.id,
      name: c.name,
      level: u[c.id] ?? list[list.length - 1].levelAfter,
      steps: list.map((e) => ({ quality: e.quality, to: e.levelAfter, at: e.createdAt.getTime() })),
      held: [...heldMap.values()],
      reasoned: list.some((e) => e.quality === "clear" && !!e.gaveReason),
    }];
  });
}

/** The class-wide misconception roll-up for one lesson: per concept, which named wrong beliefs students held,
 *  how MANY students held each, and a few of their own words — the "14 of 30 confuse X" read, with proof. */
export interface ClassMisconception {
  conceptId: string;
  name: string;
  /** the correct idea in plain words (the teacher-approved blueprint recap) — the truth to re-teach */
  truth: string;
  /** one question a teacher can pose to the class to surface and fix this (from the blueprint, giveaway-clean) */
  ask: string;
  /** named misconceptions held by students in this class, most common first */
  held: { id: string; label: string; belief: string; students: number; samples: string[] }[];
}

export async function classMisconceptions(classId: string, lesson: LessonBlueprint): Promise<ClassMisconception[]> {
  const sess = await db.select({ id: teachSessions.id, studentId: teachSessions.studentId }).from(teachSessions).where(and(eq(teachSessions.classId, classId), eq(teachSessions.lessonId, lesson.id))).all();
  if (!sess.length) return [];
  const studentOf = new Map(sess.map((s) => [s.id, s.studentId]));
  const evs = await db
    .select({ sessionId: conceptEvents.sessionId, conceptId: conceptEvents.conceptId, misconceptionId: conceptEvents.misconceptionId, message: conceptEvents.message })
    .from(conceptEvents)
    .where(and(inArray(conceptEvents.sessionId, sess.map((s) => s.id)), isNotNull(conceptEvents.misconceptionId)))
    .all();
  // conceptId -> misconceptionId -> { distinct students, a few verbatim samples }
  const byConcept = new Map<string, Map<string, { students: Set<string>; samples: string[] }>>();
  for (const e of evs) {
    if (!e.misconceptionId) continue;
    const c = byConcept.get(e.conceptId) ?? new Map<string, { students: Set<string>; samples: string[] }>();
    byConcept.set(e.conceptId, c);
    const m = c.get(e.misconceptionId) ?? { students: new Set<string>(), samples: [] };
    c.set(e.misconceptionId, m);
    const sid = studentOf.get(e.sessionId);
    if (sid) m.students.add(sid);
    if (e.message && m.samples.length < 4 && !m.samples.includes(e.message)) m.samples.push(e.message);
  }
  return lesson.concepts.flatMap((concept) => {
    const c = byConcept.get(concept.id);
    if (!c) return [];
    const named = new Map((concept.misconceptions ?? []).map((m) => [m.id, m]));
    const held = [...c.entries()]
      .filter(([id]) => named.has(id))
      .map(([id, v]) => ({ id, label: named.get(id)!.label, belief: named.get(id)!.belief, students: v.students.size, samples: v.samples }))
      .sort((a, b) => b.students - a.students);
    // a giveaway-clean question to pose to the class — the scaffold (smallest honest nudge) is best for a clear-up
    const ask = concept.scaffold ?? concept.spar ?? concept.questions?.[0] ?? "";
    return held.length ? [{ conceptId: concept.id, name: concept.name, truth: concept.recap, ask, held }] : [];
  });
}

export async function studentSessionId(classId: string, studentId: string, lessonId: string) {
  // their most complete go at the lesson in this class (the same one the dashboard shows)
  const rows = await db
    .select({ id: teachSessions.id, understanding: teachSessions.understanding, finishedAt: teachSessions.finishedAt, updatedAt: teachSessions.updatedAt })
    .from(teachSessions)
    .where(and(eq(teachSessions.studentId, studentId), eq(teachSessions.lessonId, lessonId), eq(teachSessions.classId, classId)))
    .all();
  return bestSession(rows)?.id ?? null;
}

/** Remove a student from a class, with everything they did (sessions, messages, candle history, their Gloam) */
export async function removeStudent(classId: string, studentId: string) {
  const kid = await db.select().from(students).where(and(eq(students.id, studentId), eq(students.classId, classId))).get();
  if (kid) await eraseStudent(studentId);
}

/** Delete one student and everything they did: their sessions, messages, candle history and Gloam */
export async function eraseStudent(studentId: string) {
  const sessions = (await db.select({ id: teachSessions.id }).from(teachSessions).where(eq(teachSessions.studentId, studentId)).all()).map((s) => s.id);
  await together([
    ...(sessions.length
      ? [
          db.delete(conceptEvents).where(inArray(conceptEvents.sessionId, sessions)),
          db.delete(encounters).where(inArray(encounters.sessionId, sessions)),
          db.delete(messages).where(inArray(messages.sessionId, sessions)),
          db.delete(teachSessions).where(inArray(teachSessions.id, sessions)),
        ]
      : []),
    db.delete(gloams).where(eq(gloams.studentId, studentId)),
    db.delete(classBossHits).where(eq(classBossHits.studentId, studentId)),
    db.delete(safetyAlerts).where(eq(safetyAlerts.studentId, studentId)),
    db.delete(students).where(eq(students.id, studentId)),
  ]);
}

/**
 * The teacher corrects one of Gloam's candles for a student (Gloam's AI judged it wrong). The teacher has
 * the last word: the student's journey and the dashboard follow. False if they haven't started the lesson.
 */
export async function correctCandle(classId: string, studentId: string, lessonId: string, conceptId: string, level: Level): Promise<boolean> {
  const id = await studentSessionId(classId, studentId, lessonId);
  if (!id) return false;
  const s = await db.select().from(teachSessions).where(eq(teachSessions.id, id)).get();
  if (!s) return false;
  const understanding = { ...s.understanding, [conceptId]: level };
  // a lit candle is a checkpoint on the journey; an unlit one isn't
  const checkpoints = level === 3 ? (s.checkpoints.includes(conceptId) ? s.checkpoints : [...s.checkpoints, conceptId]) : s.checkpoints.filter((c) => c !== conceptId);
  await db.update(teachSessions).set({ understanding, checkpoints, updatedAt: new Date() }).where(eq(teachSessions.id, id)).run();
  return true;
}

/** Delete a class and everything in it: its students, what they taught Gloam, their Gloams, and the class itself */
export async function deleteClass(classId: string) {
  for (const k of await db.select({ id: students.id }).from(students).where(eq(students.classId, classId)).all()) await removeStudent(classId, k.id);
  const bosses = (await db.select({ id: classBosses.id }).from(classBosses).where(eq(classBosses.classId, classId)).all()).map((b) => b.id);
  await together([
    ...(bosses.length ? [db.delete(classBossHits).where(inArray(classBossHits.bossId, bosses)), db.delete(classBosses).where(inArray(classBosses.id, bosses))] : []),
    db.delete(safetyAlerts).where(eq(safetyAlerts.classId, classId)),
    db.delete(classLessons).where(eq(classLessons.classId, classId)),
    db.delete(classes).where(eq(classes.id, classId)),
  ]);
}

/**
 * Move a class to another grade, which switches its age style (Gloam, world, wording) straight away.
 * Crossing between K-2 (2-picture keys) and grade 3+ (3-picture keys) means the old keys can't be typed
 * any more, so those students pick a new key the next time they join, like a teacher's key reset.
 * Returns how many students will pick a new key.
 */
export async function setClassGrade(classId: string, grade: number): Promise<number> {
  const c = await db.select({ grade: classes.grade }).from(classes).where(eq(classes.id, classId)).get();
  if (!c) return 0;
  const setGrade = db.update(classes).set({ grade }).where(eq(classes.id, classId));
  if (keySize(c.grade) === keySize(grade)) {
    await setGrade.run();
    return 0;
  }
  const resetKeys = db
    .update(students)
    .set({ keyHash: null, failedKeys: 0, lockedUntil: null })
    .where(and(eq(students.classId, classId), isNotNull(students.keyHash)));
  const [, reset] = await db.batch([setGrade, resetKeys]);
  return reset.rowsAffected;
}

/**
 * A class's progress in one lesson, as a spreadsheet (CSV): nickname, then each idea's candle.
 * Nicknames only, nothing else about anyone (it's for the teacher's own records).
 */
export async function progressCsv(classId: string, lesson: LessonBlueprint): Promise<string> {
  const words = ["not yet", "a spark", "flickering", "lit"];
  // a nickname like `Moss, Otter` mustn't split a column; spreadsheets can also run cells starting with = + - @
  const cell = (v: string) => {
    const safe = /^[=+\-@]/.test(v) ? `'${v}` : v;
    return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const d = await dashboard(classId, lesson);
  const head = ["Nickname", ...lesson.concepts.map((c) => c.name), "Stuck on", "Messages", "Finished"];
  const rows = d.students.map((s) => [
    s.nickname,
    ...lesson.concepts.map((c) => words[s.understanding[c.id] ?? 0]),
    s.stuck.map((id) => lesson.concepts.find((c) => c.id === id)?.name ?? id).join("; "),
    String(s.messages),
    s.finished ? "yes" : "no",
  ]);
  return [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

