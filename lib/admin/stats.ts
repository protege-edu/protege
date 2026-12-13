import "server-only";
import { desc } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { classes, conceptEvents, lessons, messages, schools, students, teachSessions, teachers } from "@/lib/db/schema";
import type { LessonBlueprint } from "@/lib/lesson/types";

/**
 * Everything the admin dashboard shows. Built from the RAW tables' timestamps (not the ai_usage day-counter, which is
 * pruned to two days), so the history reaches as far back as the data goes — the whole pilot and every day before it.
 * One pass of lightweight queries; all the per-day bucketing happens here in Toronto time, matching the app's days.
 */

const DAY_MS = 864e5;
const WINDOW_DAYS = 30;
const MINUTE = 60_000;
const SESSION_CAP = 90 * MINUTE; // don't let a session left open overnight inflate "time taught"
const COST_PER_UNIT = 0.0001; // ~$2 per 20,000 message-units (a message = 1 unit, a draft = 50)

/** A date in Toronto time, like 2026-12-02 — the same day boundaries the rest of the app uses. */
const tz = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" });
const dayOf = (ms: number) => tz.format(new Date(ms));

export interface AdminStats {
  now: number;
  overview: {
    schools: number;
    teachers: number;
    classes: number;
    students: number;
    sessions: number;
    finished: number;
    studentMessages: number;
    conceptsCleared: number;
    activeNow: number;
    activeToday: number;
    hoursTaught: number;
    estCostUsd: number;
    lessons: number;
  };
  days: { day: string; messages: number; activeStudents: number; newStudents: number; sessions: number; minutes: number }[];
  schools: { name: string; teachers: number; classes: number; students: number; messages: number; staffCode: string }[];
  classes: { id: string; name: string; grade: number; students: number; messages: number; finished: number; minutes: number; mastery: number }[];
  teachers: { name: string; email: string; school: string; owner: boolean; classes: number; students: number; joinedAt: number }[];
  struggled: { concept: string; lesson: string; wrong: number }[];
  topStudents: { nickname: string; klass: string; messages: number; minutes: number; cleared: number; lastSeen: number | null; sessions: number; activeDays: number; returned: boolean }[];
  recent: { kind: "teacher" | "student" | "finish"; text: string; at: number }[];
}

export async function adminStats(): Promise<AdminStats> {
  const now = Date.now();

  // ---- pull the raw rows (lightweight columns) ----
  const [teacherRows, schoolRows, classRows, studentRows, sessionRows, msgRows, conceptRows, lessonRows] = await Promise.all([
    db.select({ id: teachers.id, email: teachers.email, name: teachers.name, schoolId: teachers.schoolId, owner: teachers.owner, createdAt: teachers.createdAt }).from(teachers).all(),
    db.select({ id: schools.id, name: schools.name, staffCode: schools.staffCode }).from(schools).all(),
    db.select({ id: classes.id, name: classes.name, grade: classes.grade, teacherId: classes.teacherId, createdAt: classes.createdAt }).from(classes).all(),
    db.select({ id: students.id, nickname: students.nickname, classId: students.classId, createdAt: students.createdAt, lastSeenAt: students.lastSeenAt }).from(students).all(),
    db.select({ id: teachSessions.id, studentId: teachSessions.studentId, classId: teachSessions.classId, understanding: teachSessions.understanding, createdAt: teachSessions.createdAt, updatedAt: teachSessions.updatedAt, finishedAt: teachSessions.finishedAt }).from(teachSessions).all(),
    db.select({ sessionId: messages.sessionId, from: messages.from, createdAt: messages.createdAt }).from(messages).all(),
    db.select({ conceptId: conceptEvents.conceptId, quality: conceptEvents.quality, levelBefore: conceptEvents.levelBefore, levelAfter: conceptEvents.levelAfter }).from(conceptEvents).all(),
    db.select({ title: lessons.title, blueprint: lessons.blueprint }).from(lessons).all(),
  ]);

  // ---- lookup maps ----
  const studentById = new Map(studentRows.map((s) => [s.id, s]));
  const classById = new Map(classRows.map((c) => [c.id, c]));
  const schoolById = new Map(schoolRows.map((s) => [s.id, s]));
  const sessionById = new Map(sessionRows.map((s) => [s.id, s]));
  const teacherSchool = new Map(teacherRows.map((t) => [t.id, t.schoolId]));
  // concept id → human name (from any lesson blueprint that has it)
  const conceptName = new Map<string, { name: string; lesson: string }>();
  for (const l of lessonRows) {
    const bp = l.blueprint as LessonBlueprint | null;
    for (const c of bp?.concepts ?? []) if (!conceptName.has(c.id)) conceptName.set(c.id, { name: c.name, lesson: l.title });
  }

  // ---- per-student rollups (messages, minutes, cleared) ----
  // per student: not just totals but the ETHICAL engagement signal — how many distinct days they chose to come
  // back, and how many visits — the "are they actually into it" read, from behaviour, never a camera.
  const perStudent = new Map<string, { messages: number; minutes: number; cleared: number; sessions: number; days: Set<string> }>();
  const ps = (id: string) => {
    let r = perStudent.get(id);
    if (!r) {
      r = { messages: 0, minutes: 0, cleared: 0, sessions: 0, days: new Set<string>() };
      perStudent.set(id, r);
    }
    return r;
  };
  const bump = (id: string, k: "messages" | "minutes" | "cleared", by = 1) => {
    ps(id)[k] += by;
  };
  // session time + count → the student
  for (const s of sessionRows) {
    const span = Math.min(SESSION_CAP, Math.max(0, +s.updatedAt - +s.createdAt));
    const r = ps(s.studentId);
    r.minutes += span / MINUTE;
    r.sessions++;
  }

  // ---- time series (last WINDOW_DAYS), bucketed by Toronto day ----
  const dayKeys: string[] = [];
  for (let i = WINDOW_DAYS - 1; i >= 0; i--) dayKeys.push(dayOf(now - i * DAY_MS));
  const blank = () => ({ messages: 0, newStudents: 0, sessions: 0, minutes: 0, active: new Set<string>() });
  const byDay = new Map(dayKeys.map((d) => [d, blank()]));

  let studentMessages = 0;
  const activeNow = new Set<string>();
  const activeToday = new Set<string>();
  const todayKey = dayOf(now);
  for (const m of msgRows) {
    if (m.from !== "student") continue;
    studentMessages++;
    const sess = sessionById.get(m.sessionId);
    const sid = sess?.studentId;
    if (sid) bump(sid, "messages");
    const at = +m.createdAt;
    const d = dayOf(at);
    if (sid) ps(sid).days.add(d); // a distinct day this student chose to teach
    const bucket = byDay.get(d);
    if (bucket) {
      bucket.messages++;
      if (sid) bucket.active.add(sid);
    }
    if (sid && d === todayKey) activeToday.add(sid);
    if (sid && at > now - 15 * MINUTE) activeNow.add(sid);
  }
  for (const s of studentRows) {
    const b = byDay.get(dayOf(+s.createdAt));
    if (b) b.newStudents++;
  }
  for (const s of sessionRows) {
    const d = dayOf(+s.createdAt);
    const b = byDay.get(d);
    if (b) {
      b.sessions++;
      b.minutes += Math.min(SESSION_CAP, Math.max(0, +s.updatedAt - +s.createdAt)) / MINUTE;
    }
  }

  // ---- concepts cleared + struggled ----
  let conceptsCleared = 0;
  const wrongBy = new Map<string, number>();
  for (const e of conceptRows) {
    if (e.levelAfter >= 3 && e.levelBefore < 3) conceptsCleared++;
    if (e.quality === "wrong") wrongBy.set(e.conceptId, (wrongBy.get(e.conceptId) ?? 0) + 1);
  }
  // ---- messages per class & school ----
  const msgByClass = new Map<string, number>();
  for (const m of msgRows) {
    if (m.from !== "student") continue;
    const cls = sessionById.get(m.sessionId)?.classId;
    if (cls) msgByClass.set(cls, (msgByClass.get(cls) ?? 0) + 1);
  }
  const minutesByClass = new Map<string, number>();
  const finishedByClass = new Map<string, number>();
  for (const s of sessionRows) {
    if (s.classId) {
      minutesByClass.set(s.classId, (minutesByClass.get(s.classId) ?? 0) + Math.min(SESSION_CAP, Math.max(0, +s.updatedAt - +s.createdAt)) / MINUTE);
      if (s.finishedAt) finishedByClass.set(s.classId, (finishedByClass.get(s.classId) ?? 0) + 1);
    }
  }
  const studentsByClass = new Map<string, number>();
  for (const s of studentRows) if (s.classId) studentsByClass.set(s.classId, (studentsByClass.get(s.classId) ?? 0) + 1);

  // average mastery per class (mean of per-session understanding averages)
  const masterySum = new Map<string, { sum: number; n: number }>();
  for (const s of sessionRows) {
    if (!s.classId) continue;
    const vals = Object.values((s.understanding ?? {}) as Record<string, number>);
    if (!vals.length) continue;
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length / 3; // 0..1
    const m = masterySum.get(s.classId) ?? { sum: 0, n: 0 };
    m.sum += avg;
    m.n++;
    masterySum.set(s.classId, m);
  }

  // ---- assemble ----
  const classStats = classRows
    .map((c) => ({
      id: c.id,
      name: c.name,
      grade: c.grade,
      students: studentsByClass.get(c.id) ?? 0,
      messages: msgByClass.get(c.id) ?? 0,
      finished: finishedByClass.get(c.id) ?? 0,
      minutes: Math.round(minutesByClass.get(c.id) ?? 0),
      mastery: masterySum.get(c.id) ? (masterySum.get(c.id)!.sum / masterySum.get(c.id)!.n) : 0,
    }))
    .sort((a, b) => b.messages - a.messages);

  const classesPerTeacher = new Map<string, number>();
  for (const c of classRows) if (c.teacherId) classesPerTeacher.set(c.teacherId, (classesPerTeacher.get(c.teacherId) ?? 0) + 1);
  const studentsPerTeacher = new Map<string, number>();
  for (const c of classRows) if (c.teacherId) studentsPerTeacher.set(c.teacherId, (studentsPerTeacher.get(c.teacherId) ?? 0) + (studentsByClass.get(c.id) ?? 0));

  const teacherStats = teacherRows
    .map((t) => ({
      name: t.name,
      email: t.email,
      school: t.schoolId ? schoolById.get(t.schoolId)?.name ?? "—" : "(owner)",
      owner: !!t.owner,
      classes: classesPerTeacher.get(t.id) ?? 0,
      students: studentsPerTeacher.get(t.id) ?? 0,
      joinedAt: +t.createdAt,
    }))
    .sort((a, b) => b.joinedAt - a.joinedAt);

  const msgBySchool = new Map<string, number>();
  for (const [cid, n] of msgByClass) {
    const tId = classById.get(cid)?.teacherId;
    const sId = tId ? teacherSchool.get(tId) : null;
    if (sId) msgBySchool.set(sId, (msgBySchool.get(sId) ?? 0) + n);
  }
  const studentsBySchool = new Map<string, number>();
  for (const c of classRows) {
    const sId = c.teacherId ? teacherSchool.get(c.teacherId) : null;
    if (sId) studentsBySchool.set(sId, (studentsBySchool.get(sId) ?? 0) + (studentsByClass.get(c.id) ?? 0));
  }
  const schoolStats = schoolRows.map((s) => ({
    name: s.name,
    staffCode: s.staffCode,
    teachers: teacherRows.filter((t) => t.schoolId === s.id).length,
    classes: classRows.filter((c) => c.teacherId && teacherSchool.get(c.teacherId) === s.id).length,
    students: studentsBySchool.get(s.id) ?? 0,
    messages: msgBySchool.get(s.id) ?? 0,
  }));

  const struggled = [...wrongBy.entries()]
    .map(([id, wrong]) => ({ concept: conceptName.get(id)?.name ?? id, lesson: conceptName.get(id)?.lesson ?? "—", wrong }))
    .sort((a, b) => b.wrong - a.wrong)
    .slice(0, 10);

  const topStudents = studentRows
    .map((s) => {
      const r = perStudent.get(s.id) ?? { messages: 0, minutes: 0, cleared: 0, sessions: 0, days: new Set<string>() };
      return {
        nickname: s.nickname,
        klass: s.classId ? classById.get(s.classId)?.name ?? "—" : "—",
        messages: r.messages,
        minutes: Math.round(r.minutes),
        cleared: r.cleared,
        lastSeen: s.lastSeenAt ? +s.lastSeenAt : null,
        sessions: r.sessions,
        activeDays: r.days.size,
        returned: r.days.size > 1, // came back on a different day = a real engagement signal (behaviour, not a camera)
      };
    })
    .sort((a, b) => b.messages - a.messages); // ALL students, not a top-N slice

  const recent: AdminStats["recent"] = [];
  for (const t of teacherRows) recent.push({ kind: "teacher", text: `${t.name} signed up${t.schoolId ? ` (${schoolById.get(t.schoolId)?.name ?? "?"})` : " as owner"}`, at: +t.createdAt });
  for (const s of studentRows) recent.push({ kind: "student", text: `${s.nickname} joined ${s.classId ? classById.get(s.classId)?.name ?? "a class" : "a class"}`, at: +s.createdAt });
  for (const s of sessionRows) if (s.finishedAt) recent.push({ kind: "finish", text: `${studentById.get(s.studentId)?.nickname ?? "A student"} finished a lesson`, at: +s.finishedAt });
  recent.sort((a, b) => b.at - a.at);

  const totalMinutes = [...perStudent.values()].reduce((a, r) => a + r.minutes, 0);
  const finished = sessionRows.filter((s) => s.finishedAt).length;

  return {
    now,
    overview: {
      schools: schoolRows.length,
      teachers: teacherRows.length,
      classes: classRows.length,
      students: studentRows.length,
      sessions: sessionRows.length,
      finished,
      studentMessages,
      conceptsCleared,
      activeNow: activeNow.size,
      activeToday: activeToday.size,
      hoursTaught: Math.round((totalMinutes / 60) * 10) / 10,
      estCostUsd: Math.round((studentMessages + lessonRows.length * 50) * COST_PER_UNIT * 100) / 100,
      lessons: lessonRows.length,
    },
    days: dayKeys.map((d) => {
      const b = byDay.get(d)!;
      return { day: d, messages: b.messages, activeStudents: b.active.size, newStudents: b.newStudents, sessions: b.sessions, minutes: Math.round(b.minutes) };
    }),
    schools: schoolStats,
    classes: classStats,
    teachers: teacherStats,
    struggled,
    topStudents,
    recent: recent.slice(0, 40),
  };
}
