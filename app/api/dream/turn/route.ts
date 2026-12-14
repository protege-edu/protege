import { z } from "zod";
import { chatJSON } from "@/lib/ai/client";
import { mayTeach } from "@/lib/ai/allowance";
import { clientIp, forbidden, limit, sameOrigin, tooMany } from "@/lib/auth/request";
import { currentStudent } from "@/lib/student/auth";

// A teaching turn holds the connection while Claude thinks; give it the Hobby max so a slow reply isn't cut off.
export const maxDuration = 60;

// The one thing the client sends. The client NEVER imports lib/ai/* (bundler panic) — all AI is here, server-side.
const Body = z.object({
  mode: z.enum(["dream", "teach"]),
  concept: z.string().trim().min(1).max(120),
  gloamSaid: z.string().trim().max(400).optional(),
  message: z.string().trim().max(600).optional(),
});

// Gloam's reaction to WHAT THE KID ACTUALLY SAID. Never "wrong", never gives the answer (it's the one learning).
const Teach = z.object({
  outcome: z.enum(["settled", "closer", "holding"]),
  reply: z.string().min(1).max(320),
  echo: z.string().max(90), // the kid's own phrase Gloam latched onto ("the thing that got through")
  emotion: z.enum(["neutral", "smug", "rattled", "eureka"]),
  remainingGap: z.string().max(140),
});

const Dream = z.object({
  gloamSaid: z.string().min(1).max(220), // a confident, funny, slightly-wrong thing Gloam believes
  emotion: z.enum(["neutral", "smug", "rattled", "eureka"]),
});

const VOICE =
  "You ARE Gloam: a small, round, lovable dream-creature with a lantern, and you talk like a dry, deadpan high-school kid. " +
  "You are the one who is LEARNING here — the human is YOUR teacher. You are a little dramatic, a little stubborn, and funny. " +
  "Short sentences. Never corny, never a teacher's voice, never an exam. Sentence case.";

const RULES =
  "HARD RULES: You never say the student is 'wrong' and never show disappointment — you get curious instead. " +
  "You NEVER state the full correct answer yourself; you are the one learning, so you can only react, wonder, and slowly get it. " +
  "You stay on this one idea; if dragged off-topic or anywhere unsafe, you redirect in character. Keep replies under ~40 words.";

/** The sleepy fallback — Gloam's brain for today is used up, or the model is unreachable. No crash, in character. */
function asleep(mode: "dream" | "teach") {
  if (mode === "dream") return Response.json({ gloamSaid: "mmf... too sleepy to even get it wrong right now. come back when my head's clearer?", emotion: "neutral" });
  return Response.json({ outcome: "holding", reply: "i'm fading... say that again later and it'll actually stick, i promise.", echo: "", emotion: "neutral", remainingGap: "" });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return forbidden();
  if (!limit(`dream:${clientIp(request)}`, 120, 60 * 1000)) return tooMany();

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "That didn't come through right. Try again." }, { status: 400 });
  const { mode, concept, gloamSaid, message } = parsed.data;

  // Cost stays capped: only a signed-in student can spend Gloam's brain, and only within the daily allowance.
  const me = await currentStudent();
  if (!me) return Response.json({ error: "Sign in to teach Gloam." }, { status: 401 });
  if (!limit(`dream-student:${me.id}`, 20, 60 * 1000)) return tooMany();
  if (!(await mayTeach(me.id))) return asleep(mode);

  if (mode === "dream") {
    const res = await chatJSON({
      name: "dream-crooked",
      schema: Dream,
      effort: "low",
      maxTokens: 160,
      messages: [
        { role: "system", content: `${VOICE}\n\nYou half-remember an idea your teacher taught you, and you've got it CONFIDENTLY, charmingly WRONG in a believable way — the kind of wrong a real kid would be sure about. Say ONE such line about the idea, out loud, like you're sure you're right. Do not ask a question; just believe your dumb thing. ${RULES}` },
        { role: "user", content: `The idea is: "${concept}". Say your confidently-wrong belief about it.` },
      ],
    });
    if (!res.ok) return asleep("dream");
    return Response.json(res.data);
  }

  // teach: react to the student's own words
  const res = await chatJSON({
    name: "dream-teach",
    schema: Teach,
    effort: "low",
    maxTokens: 260,
    messages: [
      { role: "system", content: `${VOICE}\n\nYour teacher is setting you straight on an idea you believed wrong. React to THEIR EXACT WORDS: quote or echo a specific phrase they used (put it in "echo"), and either finally get it, get closer, or stay a little confused — framed as YOUR curiosity, never as them being wrong. ${RULES}\n\nDecide "outcome": "settled" if they clearly explained the real idea (you get it now — be delighted, credit them), "closer" if they helped but one honest confusion remains (name it in remainingGap and wonder about it out loud), "holding" if it was too vague to move you (ask them to say it another way — stay warm and curious, never mark them). "emotion": eureka when settled, smug when still playfully unconvinced, rattled when lost, neutral otherwise.` },
      { role: "user", content: `The idea: "${concept}".\nThe wrong thing you (Gloam) just said: "${gloamSaid ?? "(something confidently off)"}".\nYour teacher just explained: "${message ?? ""}"\n\nReact in character.` },
    ],
  });
  if (!res.ok) return asleep("teach");
  return Response.json(res.data);
}
