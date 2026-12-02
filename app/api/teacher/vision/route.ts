import { z } from "zod";
import { maySpendOne } from "@/lib/ai/allowance";
import { describeImages } from "@/lib/ai/vision";
import { limit, tooMany } from "@/lib/auth/request";
import { bad, requireTeacher } from "@/lib/teacher/api";

/**
 * Reads a teacher's images (extracted from a PDF/slide/Word file, or a snapped photo) into lesson text, so diagrams
 * and charts become something Gloam can learn from. Teacher-only, same-origin (via requireTeacher), rate-limited,
 * and capped against the daily AI budget. Returns one description per image ("" for decorative ones); on any
 * trouble it returns empty descriptions so lesson creation always falls back to the text it already has.
 */

// reading several images is a few batched Claude calls — don't let Vercel's default limit cut it off
export const maxDuration = 60;

const MAX_IMAGES = 24;

const Body = z.object({
  images: z
    .array(
      z.object({
        mediaType: z.enum(["image/png", "image/jpeg", "image/webp", "image/gif"]),
        data: z.string().min(16).max(8_000_000), // base64 (no data: prefix); ~6 MB decoded
      }),
    )
    .min(1)
    .max(MAX_IMAGES),
  context: z.string().max(200).optional(),
});

export async function POST(request: Request) {
  const me = await requireTeacher(request);
  if (me instanceof Response) return me;
  // reading images is heavier than text; a teacher building lessons needs a few dozen an hour, not thousands
  if (!limit(`vision:${me.id}`, 40, 60 * 60 * 1000)) return tooMany();

  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return bad(body.error.issues[0]?.message ?? "Those images didn't come through right.");

  const empty = () => Response.json({ descriptions: body.data.images.map(() => ""), offline: true });
  if (!(await maySpendOne())) return empty();

  const result = await describeImages(body.data.images, body.data.context);
  if (result === "offline") return empty();
  return Response.json({ descriptions: result });
}
