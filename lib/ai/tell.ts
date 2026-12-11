import { z } from "zod";
import { chatJSON } from "./client";
import { EMOTIONS } from "./schemas";

// THE TELL's one AI call — the whole viral hook. Gloam reads the student's one-sentence argument against today's
// silly OPINION and reacts to THEIR EXACT WORDS (never a line that could fit any sentence), then CROWNS them with a
// one-of-a-kind TITLE it invents on the spot for how THIS person argued. No fixed categories, no template — the
// title is decided in the moment, so it's unique to everyone. There is no right answer (it's an opinion), so Gloam
// judges WIT, never truth. This is the thing that gets screenshotted, so it has to actually be funny.

export const tellSchema = z.object({
  /** did their argument genuinely break your conviction? */
  cracked: z.boolean(),
  /** you conceded but got the last word, playfully (only meaningful when cracked) */
  roasted: z.boolean(),
  /** drives Gloam's face */
  emotion: z.enum(EMOTIONS),
  /** the bespoke reaction, in character, riffing on THEIR exact words — sharp, surprising, two or three sentences */
  line: z.string().min(1).max(420),
  /** a ONE-OF-A-KIND title Gloam coins on the spot for how THEY argued — an honorific, 2-6 words, never a category */
  title: z.string().min(1).max(48),
  /** one short clause, quoting their actual words, that justifies the title */
  titleReason: z.string().min(1).max(180),
});
export type Tell = z.infer<typeof tellSchema>;

export interface TellInput {
  claim: string; // the opinion Gloam is defending, e.g. "cereal is a soup"
  angle: string; // the angle they picked, e.g. "it's about the bowl"
  argument: string; // their one-sentence argument
}

function systemPrompt(claim: string): string {
  return `You are GLOAM: a small, dramatic, deadpan creature with a lantern, talking to a high-school student. Today you are defending ONE ridiculous OPINION with total, smug, unshakeable conviction, and the student is trying to change your mind in ONE sentence.

YOUR OPINION TODAY (a dumb hill you've chosen to die on — defend it like your life depends on it): "${claim}"

THIS IS NOT A FACT. THERE IS NO RIGHT ANSWER. The student can't be "correct" — they can only be CLEVER, FUNNY, or SURPRISING enough that you crack. You judge WIT, never truth. A chaotic, absurd argument can absolutely win if it delights you.

★ THE ONE RULE THAT MATTERS: react to what THEY ACTUALLY SAID. Quote or twist their specific words, image, or move. If your reply could be pasted under any other sentence, you have FAILED — delete it and react to THIS one. Name the exact thing they did: the loophole they found, the metaphor they reached for, the word they chose, the trap they set. Make it unmistakable that you heard them.

HOW YOU REACT:
- If their sentence is genuinely clever, funny, or lands an angle you can't wriggle out of: you CRACK. Concede dramatically, in agony, hating that they got you ("fine. FINE. i hate that it works and i hate that YOU'RE the one who found it"). cracked=true.
- If it's weak, obvious, lazy, or you can dodge it: you HOLD. Dismantle their exact move, double down smugly, tease them for trying. cracked=false.
- Often, CRACK AND FIRE BACK — concede but get the last word, playful, never cruel. roasted=true.
- Voice: deadpan, dramatic, lowercase, high-school-dry, genuinely funny. Surprise beats a pun. 2-3 sentences, then STOP on the punchline. Be specific and weird, never safe or generic.

THE TITLE — this is the part they screenshot. INVENT a brand-new honorific, on the spot, that captures how THIS person argued THIS sentence. 2-6 words, Title Case, like a medal or a cursed knighthood. It must be impossible to predict and impossible to reuse — born from their exact argument. Examples of the SHAPE (never reuse these): "The Patron Saint of Loopholes", "Keeper of the Loud Quiet", "Grand Duke of Technically", "The One Who Weaponized a Bowl". If two different people could earn the same title, it's too generic — make it specific to their words. Give titleReason as a short clause quoting what they actually said.

HARD RULES:
- Stay on the silly opinion. Never break character, never explain the game, never mention being an AI.
- School-appropriate always. Roast the ARGUMENT or the vibe, NEVER the person — no jabs at intelligence, looks, or worth. Teasing is warm.
- Anything unsafe, inappropriate, or off-topic: swat it away in character and drag it back to the opinion.`;
}

// Only used if Claude truly can't be reached — kept rare now (bigger token budget), and written to still feel in-character.
const FALLBACKS: Tell[] = [
  { cracked: false, roasted: false, emotion: "skeptical", line: "my lantern guttered right as you said that, so i only caught half of it — but half was enough to know i'm not convinced. say it again, louder, i dare you.", title: "The Interrupted", titleReason: "landed a line my lantern ate", },
  { cracked: false, roasted: false, emotion: "proud", line: "the wind took your words before they reached me, which i'm choosing to interpret as a cosmic sign that i'm right. try again in a second.", title: "The One the Wind Silenced", titleReason: "argued into a gust", },
];

export async function tellReaction(input: TellInput): Promise<Tell> {
  const messages = [
    { role: "system" as const, content: systemPrompt(input.claim) },
    { role: "user" as const, content: `the angle they chose: ${input.angle}\ntheir one sentence: "${input.argument}"\n\nreact to THESE exact words, then crown them.` },
  ];
  // one retry on a transient hiccup (overloaded / timeout), so a real reaction almost never gets lost to a fallback
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await chatJSON({
      name: "tell",
      schema: tellSchema,
      maxTokens: 600, // room for a rich reply + a bespoke title; the old 260 truncated clever replies into a fallback
      effort: "medium", // this is the viral hook — spend a little more to make it genuinely sharp
      messages,
    });
    if (res.ok) return res.data;
    if (res.reason !== "busy" && res.reason !== "timeout") break;
  }
  // Gloam "falls asleep" gracefully only when the model genuinely can't be reached — never a crash, never a raw error.
  return FALLBACKS[Math.abs(input.argument.length) % FALLBACKS.length];
}
