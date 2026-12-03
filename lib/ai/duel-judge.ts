import "server-only";
import { z } from "zod";
import { chatJSON } from "./client";

/**
 * A generic, self-contained judge for a duel finisher: given a concept's CORRECT idea and the common MISCONCEPTION,
 * rate a student's short explanation. Unlike judgeTargets (tied to a stored lesson blueprint), this works for ANY
 * concept — so the world can hold many distinct doubts without each needing a full blueprint. Still the real AI,
 * still cheap (short, low-effort). Degrades to "offline" if the model can't be reached.
 */

const schema = z.object({ quality: z.enum(["clear", "partial", "wrong"]) });

const SYSTEM =
  "You judge whether a student's short explanation correctly captures a scientific idea. You are given the CORRECT idea and the common WRONG idea (the misconception). Rate the student's explanation as exactly one of:\n" +
  "- \"clear\": it captures the real mechanism — the WHY — and is consistent with the correct idea.\n" +
  "- \"partial\": it's on the right track, or states the fact but misses the mechanism (the why), or is vague.\n" +
  "- \"wrong\": it's incorrect, off-topic, or just restates the misconception.\n" +
  "Judge only the science, in the student's own words. Ignore spelling and grammar. Be fair but don't give 'clear' for just naming the topic without the reason.";

export async function judgeExplanation(truth: string, misconception: string, message: string): Promise<"clear" | "partial" | "wrong" | "offline"> {
  if (message.trim().split(/\s+/).length < 2) return "wrong";
  const user = `CORRECT idea: ${truth}\nCommon WRONG idea: ${misconception}\n\nStudent's explanation: "${message.trim()}"\n\nRate it.`;
  const res = await chatJSON({
    name: "duel-judge",
    schema,
    maxTokens: 60,
    effort: "low",
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content: user },
    ],
  });
  if (!res.ok) return res.reason === "unreachable" ? "offline" : "partial";
  return res.data.quality;
}
