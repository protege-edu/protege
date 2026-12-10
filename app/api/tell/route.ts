import { z } from "zod";
import { tellReaction } from "@/lib/ai/tell";
import { takeById } from "@/lib/tell/takes";
import { clientIp, limit, sameOrigin } from "@/lib/auth/request";

// one short capped AI call; holds the connection while Gloam thinks
export const maxDuration = 30;

const Body = z.object({
  takeId: z.string().min(1).max(60),
  angleId: z.string().min(1).max(60),
  argument: z.string().trim().min(1).max(280),
});

/**
 * THE TELL's public, no-login reaction. The claim + angle are resolved SERVER-SIDE from the vetted take pool, so
 * a stranger can only ever make Gloam argue a safe, board-reviewed opinion — never a user-supplied one.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "forbidden" }, { status: 403 });
  // a flood backstop: the public toy shares an IP across a whole class, so this sits well above real use
  if (!limit(`tell:${clientIp(request)}`, 40, 60 * 1000)) return Response.json({ error: "Too many tries, too fast. Give Gloam a second." }, { status: 429 });

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "That didn't come through right. Try again." }, { status: 400 });

  const take = takeById(parsed.data.takeId);
  const angle = take?.angles.find((a) => a.id === parsed.data.angleId);
  if (!take || !angle) return Response.json({ error: "That take isn't in Gloam's valley." }, { status: 404 });

  const reaction = await tellReaction({ claim: take.claim, angle: angle.label, argument: parsed.data.argument });
  return Response.json(reaction);
}
