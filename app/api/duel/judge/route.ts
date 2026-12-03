import { z } from "zod";
import { maySpendOne } from "@/lib/ai/allowance";
import { judgeExplanation } from "@/lib/ai/duel-judge";
import { clientIp, forbidden, limit, sameOrigin, tooMany } from "@/lib/auth/request";

/** Judge a duel finisher against any concept's truth + misconception. Same-origin, rate-limited, budget-capped. */
export const maxDuration = 60;

const Body = z.object({
  truth: z.string().min(4).max(500),
  misconception: z.string().min(2).max(500),
  message: z.string().trim().min(1).max(600),
});

export async function POST(request: Request) {
  if (!sameOrigin(request)) return forbidden();
  if (!limit(`duel-judge:${clientIp(request)}`, 60, 60 * 1000)) return tooMany();

  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ quality: "wrong" }, { status: 400 });
  if (!(await maySpendOne())) return Response.json({ quality: "offline" });

  const quality = await judgeExplanation(body.data.truth, body.data.misconception, body.data.message);
  return Response.json({ quality });
}
