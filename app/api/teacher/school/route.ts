import { z } from "zod";
import { limit, tooMany } from "@/lib/auth/request";
import { connectSchool } from "@/lib/teacher/auth";
import { bad, requireTeacher } from "@/lib/teacher/api";
import { newStaffCode, removeTeacher, schoolFor } from "@/lib/teacher/schools";

/** "Your school": its name, staff code, and the teachers who signed up with it */
export async function GET(request: Request) {
  const me = await requireTeacher(request);
  if (me instanceof Response) return me;
  return Response.json({ school: await schoolFor(me.schoolId), owner: me.owner });
}

const Change = z.discriminatedUnion("action", [
  z.object({ action: z.literal("new-code") }),
  z.object({ action: z.literal("remove"), teacherId: z.string().min(1) }),
  // a trial teacher connecting their school for the first time (they have no schoolId yet)
  z.object({ action: z.literal("connect"), code: z.string().trim().min(1).max(20) }),
]);

/** Connect a school (trial teacher), make a new staff code, or remove someone who isn't a teacher here */
export async function POST(request: Request) {
  const me = await requireTeacher(request);
  if (me instanceof Response) return me;
  if (!limit(`school:${me.id}`, 30, 60 * 60 * 1000)) return tooMany();
  const body = Change.safeParse(await request.json().catch(() => null));
  if (!body.success) return bad("That change didn't make sense.");
  // connecting a school is the one action a trial teacher (no school yet) can take
  if (body.data.action === "connect") {
    const r = await connectSchool(me.id, body.data.code);
    return r.ok ? Response.json({ ok: true }) : bad(r.error);
  }
  if (!me.schoolId) return bad("You're not part of a school yet.");
  if (body.data.action === "new-code") {
    // only the school's owner may rotate the staff code — rotating invalidates the old one for everyone (M1)
    if (!me.owner) return bad("Only the school's owner can make a new staff code.", 403);
    return Response.json({ staffCode: await newStaffCode(me.schoolId) });
  }
  const done = await removeTeacher(me, body.data.teacherId);
  return done.ok ? Response.json({ ok: true }) : bad(done.error);
}
