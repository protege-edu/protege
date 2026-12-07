import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { AccessPatch, defaultAccess } from "@/lib/access/settings";
import { styleForGrade } from "@/lib/age-styles";
import { db } from "@/lib/db/client";
import { messages, students } from "@/lib/db/schema";
import { bad, notYours, requireTeacher } from "@/lib/teacher/api";
import { studentAccessParts, updateAccommodations } from "@/lib/student/access";
import { checkNickname } from "@/lib/student/auth";
import { correctCandle, getClass, removeStudent, studentSessionId, studentTimeline } from "@/lib/teacher/classes";
import { getApprovedLesson } from "@/lib/teacher/lessons";
import { logAccess } from "@/lib/privacy/log";

const inClass = async (studentId: string, classId: string) => !!await db.select({ id: students.id }).from(students).where(and(eq(students.id, studentId), eq(students.classId, classId))).get();

/** One student's conversation with Gloam (?lesson=<id>) and their Ways to play, for their own teacher */
export async function GET(request: Request, ctx: RouteContext<"/api/teacher/classes/[id]/students/[studentId]">) {
  const me = await requireTeacher(request);
  if (me instanceof Response) return me;
  const { id, studentId } = await ctx.params;
  const cls = await getClass(id, me.id);
  if (!cls || !(await inClass(studentId, id))) return notYours();
  // only what the teacher set (an accommodation): never what the student chose for themselves
  const access = { ...defaultAccess(styleForGrade(cls.grade)), ...((await studentAccessParts(studentId)).accommodations ?? {}) };
  const lessonId = new URL(request.url).searchParams.get("lesson") ?? "";
  const sessionId = await studentSessionId(id, studentId, lessonId);
  if (!sessionId) return Response.json({ messages: [], access, timeline: [] });
  await logAccess(me.id, "viewed-conversation", { classId: id, studentId });
  const rows = await db.select({ from: messages.from, text: messages.text }).from(messages).where(eq(messages.sessionId, sessionId)).orderBy(asc(messages.id)).all();
  // how each concept's understanding grew over time — the competence timeline (proof of learning)
  const lesson = lessonId ? await getApprovedLesson(lessonId) : null;
  const timeline = lesson ? await studentTimeline(sessionId, lesson) : [];
  return Response.json({ messages: rows, access, timeline });
}

const Change = z.union([
  z.object({ resetKey: z.literal(true) }),
  z.object({ access: AccessPatch }),
  z.object({ nickname: z.string().max(40) }),
  // the teacher corrects a candle Gloam's AI judged wrong (human oversight: the teacher has the last word)
  z.object({ lessonId: z.string().max(100), conceptId: z.string().max(100), level: z.number().int().min(0).max(3) }),
]);

/**
 * A student forgot their picture key: clear it, they pick a new one next time they join.
 * Or: switch on Ways to play for a student (an accommodation), which they see next time a page loads.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/teacher/classes/[id]/students/[studentId]">) {
  const me = await requireTeacher(request);
  if (me instanceof Response) return me;
  const { id, studentId } = await ctx.params;
  if (!await getClass(id, me.id) || !(await inClass(studentId, id))) return notYours();
  const body = Change.safeParse(await request.json().catch(() => null));
  if (!body.success) return bad("That change didn't make sense.");
  if ("access" in body.data) {
    await logAccess(me.id, "set-ways-to-play", { classId: id, studentId });
    return Response.json({ ok: true, access: await updateAccommodations(studentId, body.data.access) });
  }
  if ("level" in body.data) {
    if (!await correctCandle(id, studentId, body.data.lessonId, body.data.conceptId, body.data.level as 0 | 1 | 2 | 3)) return bad("That student hasn't started this lesson yet.");
    await logAccess(me.id, "corrected-candles", { classId: id, studentId });
    return Response.json({ ok: true });
  }
  // fix a nickname (a student asks, or it isn't okay): the same safety and "not taken" checks as joining
  if ("nickname" in body.data) {
    const check = await checkNickname(id, body.data.nickname);
    if (!check.ok) return bad(check.error);
    await db.update(students).set({ nickname: check.nickname }).where(and(eq(students.id, studentId), eq(students.classId, id))).run();
    await logAccess(me.id, "changed-nickname", { classId: id, studentId });
    return Response.json({ ok: true, nickname: check.nickname });
  }
  await db.update(students).set({ keyHash: null, failedKeys: 0, lockedUntil: null }).where(and(eq(students.id, studentId), eq(students.classId, id))).run();
  await logAccess(me.id, "reset-pictures", { classId: id, studentId });
  return Response.json({ ok: true });
}

/** Remove a student from the class, with everything they did */
export async function DELETE(request: Request, ctx: RouteContext<"/api/teacher/classes/[id]/students/[studentId]">) {
  const me = await requireTeacher(request);
  if (me instanceof Response) return me;
  const { id, studentId } = await ctx.params;
  if (!await getClass(id, me.id)) return notYours();
  await removeStudent(id, studentId);
  await logAccess(me.id, "removed-student", { classId: id, studentId });
  return Response.json({ ok: true });
}
