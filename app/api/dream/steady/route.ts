import { z } from "zod";
import { clientIp, forbidden, limit, sameOrigin, tooMany } from "@/lib/auth/request";
import { tendKeepsake } from "@/lib/keepsake/store";
import { currentStudent } from "@/lib/student/auth";

// Persist the raising: when a dreamed memory firms up, save its new steadiness to the student's Gloam. No AI, no cost.
const Body = z.object({
  concept: z.string().trim().min(1).max(120),
  steadiness: z.enum(["shaky", "steady", "deep", "rooted"]),
});

export async function POST(request: Request) {
  if (!sameOrigin(request)) return forbidden();
  if (!limit(`dream-steady:${clientIp(request)}`, 120, 60 * 1000)) return tooMany();
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad request" }, { status: 400 });
  const me = await currentStudent();
  if (!me) return Response.json({ error: "sign in" }, { status: 401 });
  await tendKeepsake(me.id, parsed.data.concept, parsed.data.steadiness);
  return Response.json({ ok: true });
}
