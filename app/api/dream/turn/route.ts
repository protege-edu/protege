import { z } from "zod";
import { chatJSON } from "@/lib/ai/client";
import { mayTeach } from "@/lib/ai/allowance";
import { clientIp, forbidden, limit, sameOrigin, tooMany } from "@/lib/auth/request";
import { currentStudent } from "@/lib/student/auth";

// A VESPER turn holds the connection while Claude thinks; give it the Hobby max so a slow reply isn't cut off.
export const maxDuration = 60;

/**
 * VESPER — the engine. Gloam sleeps; the dark conjures a nightmare BUILT from the ideas this kid taught it,
 * and the kid survives the night by WIELDING those ideas (pick which fit, say how two connect). Two calls:
 *  - "conjure": the dark dreams a threat shaped so the kid's own ideas can break it (un-clonable: it's made of them).
 *  - "wield":   judge how the kid used the ideas against THIS threat — banish it, weaken it, or it holds.
 * The client NEVER imports lib/ai/* (bundler panic) — all AI is here, server-side.
 */
const Body = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("conjure"),
    // the deck: the ideas the kid has actually taught Gloam (names only, never anything personal)
    ideas: z.array(z.string().trim().min(1).max(120)).min(1).max(12),
    // idea-names already used in earlier threats this run, so the dark varies itself
    spent: z.array(z.string().trim().max(120)).max(12).optional(),
    // the shapes/palettes already dreamt tonight, so each night looks like its OWN nightmare (not the same flood)
    spentForms: z.array(z.enum(["flood", "swarm", "spire", "maw", "maze", "veil"])).max(6).optional(),
    spentMenace: z.array(z.enum(["creeping", "looming", "ravenous"])).max(3).optional(),
  }),
  z.object({
    mode: z.literal("wield"),
    threat: z.string().trim().min(1).max(600),
    rule: z.string().trim().max(200).optional(),
    // the ideas the kid chose to throw at the nightmare
    deployed: z.array(z.string().trim().min(1).max(120)).min(1).max(4),
    // the kid's OWN words: how those ideas fight the threat / how they connect
    reasoning: z.string().trim().min(1).max(700),
  }),
]);

// The dark conjures a nightmare out of what the kid taught. Surreal, eerie-but-kid-safe, and SOLVABLE by their ideas.
const Conjure = z.object({
  // the nightmare, in the dark's voice — vivid, dreamlike, Gloam in real peril (2-3 sentences)
  threat: z.string().min(1).max(420),
  // which of the kid's ideas this nightmare is MADE of (so the client can light those cards); names echo the deck
  woven: z.array(z.string().min(1).max(120)).min(1).max(3),
  // Gloam's scared, cryptic hint at what KIND of understanding breaks it — never the answer
  rule: z.string().min(1).max(240),
  // how the threat should feel on screen (the palette/intensity the scene + sound take)
  menace: z.enum(["creeping", "looming", "ravenous"]),
  // the DIRECTOR CUE: the shape the nightmare takes, so the live scene renders THIS dream, not a generic one
  form: z.enum(["flood", "swarm", "spire", "maw", "maze", "veil"]),
});

// Gloam's reaction to HOW THE KID WIELDED their ideas against this exact nightmare.
const Wield = z.object({
  outcome: z.enum(["banished", "weakened", "holds"]),
  // Gloam reacting in character to the kid's ACTUAL words + the ideas they threw
  reply: z.string().min(1).max(500),
  // the kid's own phrase that did the damage (underlined on screen) — "" if nothing landed
  echo: z.string().max(90),
  // what visibly happens to the nightmare (drives the cinematic): e.g. "the tide-wall cracks and drains to nothing"
  aftermath: z.string().min(1).max(180),
  emotion: z.enum(["rattled", "bracing", "fierce", "eureka", "smug"]),
});

const GLOAM =
  "Gloam is a small, round, lovable dream-creature with a lantern, and it talks like a dry, deadpan high-school kid. " +
  "The human is Gloam's teacher — the one who gave it these ideas. Gloam is a little dramatic, a little stubborn, funny. " +
  "Short sentences. Never corny, never a teacher's voice, never an exam. Sentence case.";

const SAFE =
  "KID-SAFE ALWAYS: dreamlike and eerie, never gory, never genuinely frightening, nothing an adult would flag for a 14-year-old. " +
  "Never say the student is 'wrong' and never show disappointment. NEVER state the real idea yourself — Gloam is the one who was taught, " +
  "so it can only react, wonder, and be saved by the kid's words. Stay on the taught ideas; if dragged off-topic or anywhere unsafe, redirect in character.";

/** The sleepy fallback — Gloam's brain for today is used up, or the model is unreachable. No crash, in character. */
function asleep(mode: "conjure" | "wield") {
  if (mode === "conjure")
    return Response.json({
      threat: "the dark leans in close... then yawns. 'not tonight,' it mutters, and curls up. Gloam's dream goes quiet and safe.",
      woven: [],
      rule: "come back when my head's clearer and the dark's awake again?",
      menace: "creeping",
      form: "veil",
    });
  return Response.json({
    outcome: "weakened",
    reply: "i'm fading fast... hold that thought and hit it again later, it'll land then. promise.",
    echo: "",
    aftermath: "the nightmare blurs and waits, patient, at the edge of sleep",
    emotion: "rattled",
  });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return forbidden();
  if (!limit(`dream:${clientIp(request)}`, 120, 60 * 1000)) return tooMany();

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "That didn't come through right. Try again." }, { status: 400 });

  // Cost stays capped: only a signed-in student can spend Gloam's brain, and only within the daily allowance.
  const me = await currentStudent();
  if (!me) return Response.json({ error: "Sign in to teach Gloam." }, { status: 401 });
  if (!limit(`dream-student:${me.id}`, 20, 60 * 1000)) return tooMany();
  if (!(await mayTeach(me.id))) return asleep(parsed.data.mode);

  if (parsed.data.mode === "conjure") {
    const { ideas, spent = [], spentForms = [], spentMenace = [] } = parsed.data;
    const FORMS = ["flood", "swarm", "spire", "maw", "maze", "veil"] as const;
    const MENACES = ["creeping", "looming", "ravenous"] as const;
    const freeForms = FORMS.filter((f) => !spentForms.includes(f));
    const freeMenace = MENACES.filter((m) => !spentMenace.includes(m));
    // what each shape/palette MEANS, so the dark picks the one that fits tonight's idea instead of defaulting to a flood
    const FORM_HINT =
      'flood = something that rises/drowns; swarm = countless small things closing in; spire = a vast height/tower; maw = a pull toward a void/centre; maze = a shifting path/corridor with no way out; veil = a fog/shroud that hides the truth';
    const res = await chatJSON({
      name: "vesper-conjure",
      schema: Conjure,
      effort: "low",
      maxTokens: 320,
      messages: [
        {
          role: "system",
          content:
            `You are THE DARK inside Gloam's dream — the nightmare that forms while Gloam sleeps. ${GLOAM}\n\n` +
            `Your job: conjure ONE short, surreal, vivid nightmare that menaces Gloam — and WEAVE it out of the very ideas Gloam's teacher taught it, ` +
            `so that those same ideas, wielded well, are the only thing that can break it. Pick ONE or TWO ideas from the deck and build the nightmare's imagery and logic AROUND them ` +
            `(e.g. an idea about "the water cycle" becomes a tide that keeps rising no matter what; "cause and effect" becomes a hall of mirrors that only shows effects, never their causes). ` +
            `Put the chosen idea-names in "woven" EXACTLY as they appear in the deck. In "rule", give Gloam's scared, cryptic hint at what KIND of understanding breaks it — a nudge toward the idea, NEVER the idea itself. ` +
            `\n\nThe "form" is the SHAPE the nightmare takes and the "menace" is its palette — they must FIT the chosen ideas and SET THE SCENE, not default to the same thing. Shapes: ${FORM_HINT}. ` +
            `Every night must look like its OWN nightmare: a NEW shape and a NEW palette each time. ${SAFE}`,
        },
        {
          role: "user",
          content:
            `The ideas Gloam was taught (the deck): ${ideas.map((i) => `"${i}"`).join(", ")}.\n` +
            (spent.length ? `Ideas already used in earlier nightmares tonight (don't build on these again): ${spent.map((i) => `"${i}"`).join(", ")}.\n` : "") +
            (spentForms.length ? `Shapes already dreamt tonight (DO NOT reuse): ${spentForms.join(", ")}. Choose "form" from: ${freeForms.join(", ")}.\n` : "") +
            (spentMenace.length ? `Palettes already used tonight: ${spentMenace.join(", ")}. Prefer a "menace" from: ${freeMenace.join(", ")}.\n` : "") +
            `Conjure tonight's nightmare — a fresh shape and palette — woven from one or two of these ideas.`,
        },
      ],
    });
    if (!res.ok) return asleep("conjure");
    // belt-and-braces: if the model still repeats a spent shape, nudge it to an unused one so the painted world varies
    if (freeForms.length && spentForms.includes(res.data.form)) res.data.form = freeForms[(ideas.length + spent.length) % freeForms.length];
    return Response.json(res.data);
  }

  // wield: judge how the kid threw their ideas at THIS nightmare
  const { threat, rule, deployed, reasoning } = parsed.data;
  const res = await chatJSON({
    name: "vesper-wield",
    schema: Wield,
    effort: "low",
    maxTokens: 320,
    messages: [
      {
        role: "system",
        content:
          `You ARE Gloam, cornered inside a nightmare, being saved by your teacher. ${GLOAM}\n\n` +
          `The human just WIELDED ideas they taught you against the nightmare: they chose which ideas to throw and said, in their own words, how those ideas fight it / how they connect. ` +
          `React to THEIR EXACT WORDS — quote a specific phrase they used (put it in "echo"). Decide "outcome": ` +
          `"banished" if their idea(s) + reasoning genuinely fit this nightmare and break it (triumph — the nightmare dissolves; credit them out loud), ` +
          `"weakened" if they landed a real hit but missed a connection (the nightmare recoils but clings — name, as curiosity, what's still open), ` +
          `"holds" if the ideas don't fit this threat or the reasoning was too vague to bite (the dark shrugs it off — stay warm, nudge them to try different ideas or connect them, NEVER mark them wrong). ` +
          `"aftermath" = one vivid line of what visibly happens to the nightmare, for the cinematic. ` +
          `"emotion": eureka on banished, bracing/fierce while fighting, rattled when it holds, smug when playfully unconvinced. ` +
          `Keep "reply" punchy — under ~45 words, Gloam doesn't give speeches. ${SAFE}`,
      },
      {
        role: "user",
        content:
          `The nightmare: "${threat}".\n` +
          (rule ? `Its rule (your own earlier hint): "${rule}".\n` : "") +
          `Ideas the teacher threw at it: ${deployed.map((d) => `"${d}"`).join(", ")}.\n` +
          `How they said those ideas fight it (their own words): "${reasoning}"\n\n` +
          `React in character, and judge the outcome against THIS nightmare.`,
      },
    ],
  });
  if (!res.ok) return asleep("wield");
  return Response.json(res.data);
}
