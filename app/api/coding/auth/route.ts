import { z } from "zod";
import { clientIp, forbidden, limit, sameOrigin, tooMany } from "@/lib/auth/request";
import { bad, requireTeacher } from "@/lib/teacher/api";
import { currentTeacher, landingFor, recover, signIn, signInAs, signUpDirector } from "@/lib/teacher/auth";
import { createDojo, renameDojo, setNinjaAI } from "@/lib/teacher/dojo";
import { setReward } from "@/lib/teacher/rewards";
import { newStaffCode } from "@/lib/teacher/schools";

/**
 * CODING-CENTRE auth + dojo management (see CODING-CENTRE.md "BUILD 2"). A coding-centre DIRECTOR signs up and in
 * here with ZERO school wording — a director reuses a teacher row (kind 'centre'), a dojo reuses a class, a sensei
 * code reuses the centre's staff code. This route NEVER touches the school teacher flow: it only ever makes/reads
 * 'centre' accounts and the signed-in director's own dojos. Role-based landing is returned as `land`.
 */

/** Who's signed in (for the coding dashboard): the director, and where they should land. */
export async function GET() {
  const me = await currentTeacher();
  return Response.json({ director: me && me.kind === "centre" ? me : null, land: me ? landingFor(me) : null });
}

const email = z.string().trim().email("That doesn't look like an email address.").max(120);
const password = z.string().min(8, "Use at least 8 characters for your password.").max(200);

const Body = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("signup"),
    centreName: z.string().trim().min(1, "Give your centre a name.").max(120),
    name: z.string().trim().min(1, "Add your name.").max(60),
    email,
    password,
    dojoName: z.string().trim().max(60).optional(),
  }),
  z.object({ action: z.literal("signin"), email, password: z.string().min(1, "Type your password.").max(200) }),
  // forgot your password: email + the recovery code shown at sign-up + a new password (just like the school flow)
  z.object({ action: z.literal("recover"), email, code: z.string().trim().min(6, "Type your recovery code.").max(40), password }),
  z.object({ action: z.literal("new-dojo"), name: z.string().trim().min(1, "Give the dojo a name.").max(60) }),
  z.object({ action: z.literal("rename-dojo"), dojoId: z.string().min(1), name: z.string().trim().min(1, "Give the dojo a name.").max(60) }),
  z.object({ action: z.literal("new-sensei-code") }),
  // BUILD 3 rewards: a director sets their centre's reward (toggle, typed name, amount). Stored on the schools row.
  z.object({ action: z.literal("reward"), on: z.boolean(), name: z.string().trim().max(40), amount: z.number().int().min(0).max(100000) }),
  // BUILD 1 AI: a sensei/director turns live Gloam on/off for one ninja (the recorded consent flag; default off).
  z.object({ action: z.literal("ninja-ai"), studentId: z.string().min(1), on: z.boolean() }),
]);

export async function POST(request: Request) {
  if (!sameOrigin(request)) return forbidden();
  if (!limit(`coding-auth:${clientIp(request)}`, 100, 10 * 60 * 1000)) return tooMany();
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return bad(body.error.issues[0]?.message ?? "Something's missing.");
  const b = body.data;

  if (b.action === "signup") {
    const r = await signUpDirector({ centreName: b.centreName, name: b.name, email: b.email, password: b.password });
    if (!r.ok) return bad(r.error);
    await signInAs(r.teacher.id, request);
    // one-step first dojo: a director always leaves sign-up with a dojo + its join code ready for the laptops
    const dojoId = await createDojo(r.teacher.id, b.dojoName?.trim() || `${b.centreName.trim()} dojo`);
    return Response.json({ director: r.teacher, recoveryCode: r.recoveryCode, dojoId, land: landingFor(r.teacher) });
  }

  if (b.action === "signin") {
    const r = await signIn(b.email, b.password);
    if (!r.ok) return bad(r.error, 401);
    await signInAs(r.teacher.id, request);
    // role-based landing: a school teacher who signs in here is sent to the teacher dashboard, never shown dojos
    return Response.json({ director: r.teacher.kind === "centre" ? r.teacher : null, land: landingFor(r.teacher) });
  }

  if (b.action === "recover") {
    // email + recovery code + a new password → signs them in + hands back a FRESH recovery code (each works once)
    const r = await recover(b.email, b.code, b.password);
    if (!r.ok) return bad(r.error, 401);
    await signInAs(r.teacher.id, request);
    return Response.json({ director: r.teacher.kind === "centre" ? r.teacher : null, recoveryCode: r.recoveryCode, land: landingFor(r.teacher) });
  }

  // everything below needs a signed-in director
  const me = await requireTeacher(request);
  if (me instanceof Response) return me;
  if (me.kind !== "centre") return bad("That's a school teacher account. Sign in from the teacher side.", 403);
  if (!limit(`coding-manage:${me.id}`, 60, 60 * 60 * 1000)) return tooMany();

  if (b.action === "new-dojo") {
    const id = await createDojo(me.id, b.name);
    return Response.json({ dojoId: id });
  }
  if (b.action === "rename-dojo") {
    const ok = await renameDojo(me.id, b.dojoId, b.name);
    return ok ? Response.json({ ok: true }) : bad("We couldn't find that dojo.", 404);
  }
  if (b.action === "ninja-ai") {
    const ok = await setNinjaAI(me.id, b.studentId, b.on);
    return ok ? Response.json({ ok: true }) : bad("That ninja isn't in your dojo.", 404);
  }
  // everything below needs the director's centre (their schools row)
  if (!me.schoolId) return bad("Your centre isn't set up yet.");
  if (b.action === "reward") {
    const reward = await setReward(me.schoolId, { on: b.on, name: b.name, amount: b.amount });
    return Response.json({ reward });
  }
  // b.action === "new-sensei-code": the centre's staff code, reused as the sensei invite code
  return Response.json({ senseiCode: await newStaffCode(me.schoolId) });
}
