import { z } from "zod";
import { forbidden, sameOrigin } from "@/lib/auth/request";
import { currentStudent } from "@/lib/student/auth";
import { arcadeOf, wakeGame, buyCharm, playGame } from "@/lib/student/arcade";

/**
 * The student's arcade wallet: the one teaching-light jar, which games they've woken, which charms they own.
 * A logged-out visitor (the public demo, or the builder testing) gets free play — the economy only shapes the
 * signed-in student experience, and the arcade is pure fun with no competitive stakes.
 */
export async function GET() {
  const me = await currentStudent();
  if (!me) return Response.json({ signedIn: false });
  return Response.json({ signedIn: true, ...(await arcadeOf(me.id)) });
}

const Body = z.union([
  z.object({ action: z.literal("wake"), slug: z.string().min(1).max(40) }),
  z.object({ action: z.literal("play"), slug: z.string().min(1).max(40) }),
  z.object({ action: z.literal("charm"), id: z.string().min(1).max(40) }),
]);

/** Spend teaching-light: wake a game, or buy a charm. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return forbidden();
  const me = await currentStudent();
  if (!me) return Response.json({ error: "You're not signed in to a class." }, { status: 401 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Bad request." }, { status: 400 });
  const body = parsed.data;
  const res = body.action === "wake" ? await wakeGame(me.id, body.slug) : body.action === "play" ? await playGame(me.id, body.slug) : await buyCharm(me.id, body.id);
  return Response.json(res, { status: res.ok ? 200 : 400 });
}
