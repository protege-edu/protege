import { z } from "zod";
import { forbidden, limit, sameOrigin, tooMany } from "@/lib/auth/request";
import { CODING_LESSONS } from "@/lib/lesson";
import { currentStudent } from "@/lib/student/auth";
import { getCodingLevel, setCodingLevel } from "@/lib/student/coding";

/** The coding-centre lesson count is the clamp ceiling — never trust the client for it. */
const MAX = CODING_LESSONS.length - 1;
const Change = z.object({ level: z.number().int().min(0).max(MAX) });

/** A signed-in ninja's remembered coding level (coding-centre — see CLAUDE.md "CODING-CENTRE PROTÉGÉ"). */
export async function GET() {
  const me = await currentStudent();
  if (!me) return Response.json({ error: "Sign in first." }, { status: 401 });
  return Response.json({ level: await getCodingLevel(me.id, MAX) });
}

/** Remember this ninja's level (after a check-in, or a sensei fixing it). Returns the stored (clamped) value. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return forbidden();
  const me = await currentStudent();
  if (!me) return Response.json({ error: "Sign in first." }, { status: 401 });
  if (!limit(`coding-level:${me.id}`, 60, 60 * 1000)) return tooMany();
  const body = Change.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "That didn't make sense. Reload and try again." }, { status: 400 });
  return Response.json({ level: await setCodingLevel(me.id, body.data.level, MAX) });
}
