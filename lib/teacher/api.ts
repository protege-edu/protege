import "server-only";
import { z } from "zod";
import { forbidden, sameOrigin } from "@/lib/auth/request";
import { currentTeacher, type Teacher } from "./auth";

/**
 * Every teacher API route starts with this: only a signed-in teacher gets through, and only for
 * requests that came from Protégé's own pages. Returns the teacher, or the response to send back.
 *   const me = await requireTeacher(request); if (me instanceof Response) return me;
 */
export async function requireTeacher(request?: Request): Promise<Teacher | Response> {
  if (request && !sameOrigin(request)) return forbidden();
  const t = await currentTeacher();
  if (t) return t;
  return Response.json({ error: "Please sign in to the teacher side first." }, { status: 401 });
}

export const bad = (error: string, status = 400) => Response.json({ error }, { status });
export const notYours = () => bad("We couldn't find that. It might belong to another teacher.", 404);

/** What a teacher's edited blueprint must look like before we save it */
export const BlueprintInput = z.object({
  id: z.string(),
  ageStyle: z.enum(["little", "junior", "middle", "senior"]),
  language: z.enum(["en", "fr"]).optional(),
  grade: z.number().int().min(0).max(12),
  topic: z.string().min(1).max(40),
  topicWords: z.array(z.string().max(30)).max(30),
  title: z.string().min(2).max(120),
  subject: z.string().max(60),
  opener: z.string().min(2).max(500),
  concepts: z
    .array(
      z.object({
        id: z.string().min(1).max(40),
        name: z.string().min(1).max(60),
        truth: z.string().max(600),
        misconception: z.string().max(400),
        // the NAMED misconceptions for the teacher's diagnostic read (optional; older lessons don't have them)
        misconceptions: z.array(z.object({ id: z.string().min(1).max(60), label: z.string().max(60), belief: z.string().max(220) })).max(6).optional(),
        beliefs: z.tuple([z.string().max(300), z.string().max(300), z.string().max(300), z.string().max(300)]),
        questions: z.array(z.string().max(220)).max(6),
        // the adaptive ladder (R7): a smaller question and a deeper one (optional; older lessons don't have them)
        scaffold: z.string().max(220).optional(),
        spar: z.string().max(220).optional(),
        // the Long Night chapter: a story-framed episode title + tease (optional)
        chapter: z.object({ title: z.string().max(70), tease: z.string().max(220) }).optional(),
        giveaways: z.array(z.string().max(40)).max(12),
        evidence: z.array(z.string().max(30)).max(24),
        recap: z.string().max(500),
        // the game layer's challenges (optional: older lessons don't have them)
        notebook: z.object({ right: z.tuple([z.string().max(200), z.string().max(200)]), wrong: z.string().max(200) }).optional(),
        whatIf: z.object({ scenario: z.string().max(260), truth: z.string().max(500), misconception: z.string().max(400) }).optional(),
      }),
    )
    .min(1)
    .max(8),
  storyBeats: z.array(z.string().max(160)).max(8),
  finale: z.string().max(600),
  reviewNotes: z.array(z.object({ conceptId: z.string().optional(), note: z.string() })).optional(),
  sequence: z.object({ conceptId: z.string(), cards: z.array(z.string().max(100)).min(3).max(6), why: z.string().max(500) }).optional(),
});
