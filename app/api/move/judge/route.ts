import { z } from "zod";
import { maySpendOne } from "@/lib/ai/allowance";
import { judgeTargets } from "@/lib/ai/companion";
import { seasons } from "@/lib/lesson/seasons";
import { clientIp, forbidden, limit, sameOrigin, tooMany } from "@/lib/auth/request";

/**
 * The bridge: judge a teaching MOVE's typed explanation with the REAL AI judge, not a keyword stub. Given the
 * concept(s) the move is about and what the student wrote, it returns the same Quality the OG teach loop uses
 * ("clear" | "partial" | "wrong" | null | "offline"). The API key stays server-only; this just exposes the one
 * judge call a move needs. For now it judges against the built-in seasons lesson; later the move passes a lessonId
 * and we load the teacher's approved blueprint instead.
 */

export const maxDuration = 60; // one Claude call; don't let Vercel's default limit cut a slow one off

const CONCEPT_IDS = ["tilt", "angle", "daylight", "distance", "hemispheres"] as const;

const Body = z.object({
  targets: z.array(z.enum(CONCEPT_IDS)).min(1).max(CONCEPT_IDS.length),
  message: z.string().trim().min(1).max(600),
  gloamSaid: z.string().max(400).optional(),
});

export async function POST(request: Request) {
  if (!sameOrigin(request)) return forbidden();
  // generous per-IP cap: a move only judges one short explanation at a time
  if (!limit(`move-judge:${clientIp(request)}`, 60, 60 * 1000)) return tooMany();

  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await request.json());
  } catch {
    return Response.json({ error: "That request didn't look right." }, { status: 400 });
  }

  // never run up the bill past the global daily budget (the brief: Claude's cost is always capped)
  if (!(await maySpendOne())) return Response.json({ quality: "offline" });

  try {
    const quality = await judgeTargets(seasons, body.targets, body.message, body.gloamSaid);
    // quality: "clear" | "partial" | "wrong" | null (too vague to count) | "offline"
    return Response.json({ quality });
  } catch {
    // never leak an error to a student — treat any failure like the model being asleep
    return Response.json({ quality: "offline" });
  }
}
