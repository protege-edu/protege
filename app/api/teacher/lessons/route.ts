import { z } from "zod";
import { mayDraft } from "@/lib/ai/allowance";
import { limit, tooMany } from "@/lib/auth/request";
import { isTrial } from "@/lib/teacher/auth";
import { bad, requireTeacher } from "@/lib/teacher/api";
import { listLessons, startDraft } from "@/lib/teacher/lessons";
import { MAX_SOURCE_CHARS } from "@/lib/teacher/limits";

export async function GET(request: Request) {
  const me = await requireTeacher(request);
  if (me instanceof Response) return me;
  return Response.json(await listLessons(me.id));
}

const Body = z.object({
  source: z.string().min(80, "That's not much to go on. Add a bit more of your lesson."),
  sourceName: z.string().max(120),
  grade: z.number().int().min(0).max(12),
  titleHint: z.string().max(120).optional(),
});

/** Start drafting a lesson blueprint from the sections the teacher picked */
export async function POST(request: Request) {
  const me = await requireTeacher(request);
  if (me instanceof Response) return me;
  // drafting keeps the AI busy for minutes: a few per hour per teacher is plenty
  if (!limit(`draft:${me.id}`, 12, 60 * 60 * 1000)) return tooMany();
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return bad(body.error.issues[0]?.message ?? "Something's missing.");
  if (body.data.source.length > MAX_SOURCE_CHARS) {
    return bad(`That's a lot of text for Gloam to read at once. Pick fewer sections (under ${MAX_SOURCE_CHARS.toLocaleString()} characters).`);
  }
  if (!(await mayDraft(me.id, 1, isTrial(me)))) return bad("You've drafted a lot of lessons today, and Gloam's brain needs a rest. Try again tomorrow.", 429);
  return Response.json({ id: await startDraft({ ...body.data, teacherId: me.id }) });
}
