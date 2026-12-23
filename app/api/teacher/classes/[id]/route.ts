import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/client";
import { classes, lessons as lessonRows, students } from "@/lib/db/schema";
import { googleEnabled } from "@/lib/auth/google";
import { logAccess } from "@/lib/privacy/log";
import { retentionRule } from "@/lib/privacy/retention";
import { joinPlaces } from "@/lib/hosting/app";
import { queueStats } from "@/lib/ai/queue";
import { bad, notYours, requireTeacher } from "@/lib/teacher/api";
import { assignLesson, classLessonList, classMisconceptions, dashboard, deleteClass, getClass, moveLesson, overdueCounts, setClassGrade, setLessonDeadline, unassignLesson } from "@/lib/teacher/classes";
import { getUnit } from "@/lib/teacher/units";
import { classBossForTeacher, endClassBoss, startClassBoss } from "@/lib/student/class-boss";
import { acknowledgeAlert, openAlerts } from "@/lib/teacher/alerts";
import { canSee, getApprovedLesson, getLessonRow } from "@/lib/teacher/lessons";
import { BUILT_IN, CODING_LESSONS } from "@/lib/lesson";

/** The live dashboard for one class and one lesson: ?lesson=<id> (no lesson: just the class) */
export async function GET(request: Request, ctx: RouteContext<"/api/teacher/classes/[id]">) {
  const me = await requireTeacher(request);
  if (me instanceof Response) return me;
  const { id } = await ctx.params;
  const cls = await getClass(id, me.id);
  if (!cls) return notYours();
  const lessonId = new URL(request.url).searchParams.get("lesson");
  // the class itself: its lessons (in the order students see them), its code and where students go
  if (!lessonId) {
    // a coding-centre dojo's curriculum is the FIXED built-in belt lessons (read-only — nothing to assign/persist,
    // and the ninja check-in flow runs them directly); a school class uses the lessons its teacher assigned.
    const lessons = me.kind === "centre" ? CODING_LESSONS.map((l) => ({ id: l.id, title: l.title, latest: false, dueAt: null })) : await classLessonList(id);
    // who's in the class, in the order they joined (the code screen shows them arriving)
    const roster = (await db
      .select({ id: students.id, nickname: students.nickname, google: students.googleIdHash, key: students.keyHash })
      .from(students)
      .where(eq(students.classId, id))
      .orderBy(students.createdAt)
      .all())
      .map((r) => ({ id: r.id, nickname: r.nickname, google: !!r.google, hasKey: !!r.key }));
    // safety alerts needing attention (a student who may be in danger): always sent, lesson or not.
    // overdue: how many students are past each lesson's deadline without finishing (quiet, never an alarm)
    return Response.json({ class: cls, lessons, roster, google: googleEnabled(), join: joinPlaces(request), retention: retentionRule(), alerts: await openAlerts(id), overdue: await overdueCounts(id) });
  }
  // a built-in lesson (a dojo's belt curriculum) isn't a DB row, so getLessonRow is null for it — resolve it via
  // getApprovedLesson (which knows BUILT_IN) so the per-lesson progress board actually loads for a dojo, instead of
  // showing "Pick an approved lesson". A drafted lesson still needs the teacher's own approved row.
  const row = await getLessonRow(lessonId);
  const mayView = lessonId in BUILT_IN || (row !== null && canSee(row, me.id));
  const lesson = mayView ? await getApprovedLesson(lessonId) : null;
  if (!lesson) return bad("Pick an approved lesson to see the dashboard.", 404);
  return Response.json({
    line: queueStats(),
    class: cls,
    lesson: { id: lesson.id, title: lesson.title, concepts: lesson.concepts.map((c) => ({ id: c.id, name: c.name, misconception: c.misconception })) },
    // the class-wide "N students confuse X" read, with their own words — the whole teacher pitch on one screen
    misconceptions: await classMisconceptions(id, lesson),
    ...await dashboard(id, lesson),
    // the whole-class boss on the projector (how much fog is left, and how many students helped: never who)
    classBoss: cls.game ? await classBossForTeacher(id) : null,
  });
}

const Change = z.union([
  z.object({ lessonId: z.string() }),
  // every approved lesson of a unit, in the unit's order
  z.object({ unitId: z.string() }),
  z.object({ removeLessonId: z.string() }),
  z.object({ moveLessonId: z.string(), by: z.union([z.literal(-1), z.literal(1)]) }),
  // set or clear (null) a lesson's deadline for this class
  z.object({ deadlineLessonId: z.string(), dueAt: z.number().int().positive().nullable() }),
  z.object({ googleSignIn: z.boolean() }),
  z.object({ game: z.boolean() }),
  // the whole-class boss on the projector: start one, or end it before the class beats it
  z.object({ classBoss: z.enum(["start", "end"]) }),
  // a teacher marks a safety alert as seen (it stays in the record, off the "needs attention" list)
  z.object({ ackAlert: z.number().int().positive() }),
  z.object({ paused: z.boolean() }),
  z.object({ name: z.string().trim().min(1).max(60) }),
  z.object({ language: z.enum(["en", "fr"]) }),
  z.object({ grade: z.number().int().min(0).max(12) }),
  // when the class and its students' work are deleted by themselves (a time in ms), or null: only when the teacher deletes it
  z.object({ deleteOn: z.number().int().positive().nullable() }),
]);

/** Give a class an approved lesson (or a unit's), take one away or move it, or change a class setting */
export async function POST(request: Request, ctx: RouteContext<"/api/teacher/classes/[id]">) {
  const me = await requireTeacher(request);
  if (me instanceof Response) return me;
  const { id } = await ctx.params;
  if (!await getClass(id, me.id)) return notYours();
  const body = Change.safeParse(await request.json().catch(() => null));
  if (!body.success) return bad("That change didn't make sense. Reload the page and try again.");
  const c = body.data;
  if ("lessonId" in c) {
    const row = await getLessonRow(c.lessonId);
    if (!row || !canSee(row, me.id) || !(await getApprovedLesson(c.lessonId))) return bad("Only your approved lessons can be given to a class.");
    await assignLesson(id, c.lessonId);
  } else if ("unitId" in c) {
    if (!await getUnit(c.unitId, me.id)) return notYours();
    const ready = await db
      .select({ id: lessonRows.id })
      .from(lessonRows)
      .where(and(eq(lessonRows.unitId, c.unitId), eq(lessonRows.status, "approved")))
      .orderBy(asc(lessonRows.position))
      .all();
    if (!ready.length) return bad("None of this unit's lessons are approved yet. Review and approve one first.");
    for (const r of ready) await assignLesson(id, r.id);
    return Response.json({ ok: true, given: ready.length });
  } else if ("removeLessonId" in c) {
    await unassignLesson(id, c.removeLessonId);
  } else if ("moveLessonId" in c) {
    await moveLesson(id, c.moveLessonId, c.by);
  } else if ("deadlineLessonId" in c) {
    if (c.dueAt && c.dueAt > Date.now() + 3 * 366 * 86_400_000) return bad("Pick a deadline within the next three years.");
    await setLessonDeadline(id, c.deadlineLessonId, c.dueAt === null ? null : new Date(c.dueAt));
  } else if ("googleSignIn" in c) {
    await db.update(classes).set({ googleSignIn: c.googleSignIn }).where(eq(classes.id, id)).run();
  } else if ("game" in c) {
    await db.update(classes).set({ game: c.game }).where(eq(classes.id, id)).run();
  } else if ("ackAlert" in c) {
    await acknowledgeAlert(id, c.ackAlert);
    return Response.json({ ok: true, alerts: await openAlerts(id) });
  } else if ("classBoss" in c) {
    if (c.classBoss === "start" && !(await getClass(id, me.id))?.game) return bad("Switch on challenges and boss fights for this class first.");
    if (c.classBoss === "start") await startClassBoss(id);
    else await endClassBoss(id);
    return Response.json({ ok: true, classBoss: await classBossForTeacher(id) });
  } else if ("paused" in c) {
    await db.update(classes).set({ pausedAt: c.paused ? new Date() : null }).where(eq(classes.id, id)).run();
  } else if ("language" in c) {
    await db.update(classes).set({ language: c.language }).where(eq(classes.id, id)).run();
  } else if ("deleteOn" in c) {
    const when = c.deleteOn === null ? null : new Date(c.deleteOn);
    if (when && (when.getTime() < Date.now() || when.getTime() > Date.now() + 3 * 366 * 86_400_000)) return bad("Pick a date between tomorrow and three years from now.");
    await db.update(classes).set({ deleteOn: when }).where(eq(classes.id, id)).run();
  } else if ("grade" in c) {
    return Response.json({ ok: true, newKeys: await setClassGrade(id, c.grade) });
  } else {
    await db.update(classes).set({ name: c.name }).where(eq(classes.id, id)).run();
  }
  return Response.json({ ok: true });
}

/** Delete the class and everything in it (the page asks the teacher to type the class name first) */
export async function DELETE(request: Request, ctx: RouteContext<"/api/teacher/classes/[id]">) {
  const me = await requireTeacher(request);
  if (me instanceof Response) return me;
  const { id } = await ctx.params;
  if (!await getClass(id, me.id)) return notYours();
  await deleteClass(id);
  await logAccess(me.id, "deleted-class", { classId: id });
  return Response.json({ ok: true });
}
