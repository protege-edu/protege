import "server-only";
import { z } from "zod";
import { chatJSON, type ImagePart, type TextPart } from "./client";

/**
 * Reads a teacher's images as LESSON MATERIAL. For each image it transcribes any text exactly and explains any
 * diagram, chart, graph, table, map or figure — what it shows, its labels, the data and relationships — so a
 * picture-heavy slide, a scanned page, or a snapped photo of the board all become text the blueprint can learn from.
 * Decorative images (logos, borders, stock photos) are skipped. Runs server-side (the API key never leaves here),
 * in small batches so a big deck can't blow the token budget, at background priority (students always go first).
 */

export interface VisionImage {
  mediaType: string;
  data: string; // base64, no data: prefix
}

const schema = z.object({
  reads: z.array(
    z.object({
      /** false for purely decorative images (logo, border, stock photo) with nothing to teach */
      hasContent: z.boolean(),
      /** a thorough, factual read: text transcribed + any diagram/chart/table explained. Empty if hasContent is false. */
      text: z.string(),
    }),
  ),
});

const BATCH = 4; // images per model call — keeps each call's tokens bounded

const SYSTEM =
  "You are reading images from a teacher's lesson material so it can be turned into a lesson. For EACH image, in order, write a thorough, factual account of everything a student would need from it: transcribe any text exactly, and for any diagram, chart, graph, table, map or figure, explain what it shows — its title, labels, axes, parts, data, and the relationships between them. If an image is purely decorative (a logo, a border, a stock photo with no teaching content), set hasContent to false and leave text empty. Never invent anything that is not actually shown. Keep each read tight and information-dense. Return exactly one entry per image, in the order given.";

/** Describe a batch of images; returns one text per image ("" for decorative). "offline" if the model can't be reached. */
export async function describeImages(images: VisionImage[], context?: string): Promise<string[] | "offline"> {
  if (!images.length) return [];
  const out: string[] = [];
  for (let start = 0; start < images.length; start += BATCH) {
    const batch = images.slice(start, start + BATCH);
    const parts: Array<TextPart | ImagePart> = [];
    if (context) parts.push({ type: "text", text: `This material is about: ${context}.` });
    batch.forEach((img, i) => {
      parts.push({ type: "text", text: `Image ${i + 1}:` });
      parts.push({ type: "image", mediaType: img.mediaType, data: img.data });
    });
    const res = await chatJSON({
      name: "vision",
      schema,
      maxTokens: 1600,
      effort: "low",
      priority: "background",
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: parts },
      ],
    });
    if (!res.ok) {
      if (res.reason === "unreachable") return "offline";
      // a bad batch (too big, refused) shouldn't lose the rest — treat as nothing read
      batch.forEach(() => out.push(""));
      continue;
    }
    batch.forEach((_, i) => {
      const r = res.data.reads[i];
      out.push(r?.hasContent ? r.text.trim() : "");
    });
  }
  return out;
}
