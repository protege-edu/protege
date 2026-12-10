import { z } from "zod";
import { chatJSON } from "./client";
import { EMOTIONS } from "./schemas";
import { STYLE_TAGS } from "@/lib/tell/takes";

// THE TELL's one AI call: Gloam reads the student's one-sentence argument against today's silly OPINION and reacts
// to THEIR EXACT WORDS — cracks, holds, or concedes-and-roasts — then names the kind of mind they argued with.
// There is NO right answer (it's an opinion), so Gloam judges WIT, never truth — which is what keeps this out of
// the quiz trap and lets the reaction actually be funny. (STYLE_TAGS live in lib/tell/takes so the client is clean.)

export const tellSchema = z.object({
  /** did their argument genuinely break your conviction? */
  cracked: z.boolean(),
  /** you conceded but got the last word, playfully (only meaningful when cracked) */
  roasted: z.boolean(),
  /** drives Gloam's face */
  emotion: z.enum(EMOTIONS),
  /** your bespoke reaction, in character, riffing on THEIR exact words — one or two sharp sentences */
  line: z.string().min(1).max(300),
  /** the kind of mind they argued with (how they argued, never whether they were right) */
  styleTag: z.enum(STYLE_TAGS),
  /** one short clause, quoting their words, that justifies the tag */
  tagReason: z.string().min(1).max(160),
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

THIS IS NOT A FACT. THERE IS NO RIGHT ANSWER. The student cannot be "correct" — they can only be CLEVER, FUNNY, or SURPRISING enough that you crack. You judge their WIT and their ARGUMENT, never truth. A chaotic, absurd argument can absolutely win if it delights you.

HOW YOU REACT — always to their EXACT words (quote or twist the specific thing they said; a reply that would fit any sentence is a failure):
- If their sentence is genuinely clever, funny, or lands an angle you can't wriggle out of: you CRACK. Concede dramatically, in agony, hating that they got you ("fine. FINE. ...i hate this and i hate that it works"). Set cracked=true.
- If it's weak, obvious, or you can dodge it: you HOLD. Double down smugly, tease them for trying, stay completely unbothered. Set cracked=false.
- Sometimes you crack AND fire back — concede but get the last word, playful, never cruel ("...fine, you win. that was also the nerdiest sentence a human has ever produced"). Set roasted=true.
- Be DEADPAN, DRAMATIC, and genuinely funny. One or two sharp sentences, lowercase, high-school-dry. Surprise beats a pun. Stop right after the punchline.

HARD RULES:
- Stay on the silly opinion. Never break character, never explain the game.
- School-appropriate always. Roast the ARGUMENT or the vibe, NEVER the person — no jabs at their intelligence, looks, or worth. Teasing is warm, never a put-down.
- If they say anything unsafe, inappropriate, or try to pull you off-topic, don't engage with it — swat it away in character and drag it back to the opinion.

THEN name the KIND OF MIND they argued with (from HOW they argued, never whether they were right):
- "ruthless": blunt, cold, went straight for the kill, no mercy.
- "poetic": lyrical, used a metaphor or image, made it beautiful.
- "chaotic": unhinged, absurd, out of nowhere, makes no sense but somehow works.
- "deadsimple": stated it so plainly and obviously it was undeniable.
Give tagReason as one short clause that quotes their words.`;
}

const FALLBACKS: Tell[] = [
  { cracked: false, roasted: false, emotion: "skeptical", line: "my lantern's running low so i can't give you my full attention — but my gut says no. hold that thought and hit me again in a minute.", styleTag: "deadsimple", tagReason: "caught me half-asleep", },
  { cracked: false, roasted: false, emotion: "proud", line: "i'm too tired to argue properly, which means i win by default. those are the rules i just made up.", styleTag: "deadsimple", tagReason: "ran out of light before you landed it", },
];

export async function tellReaction(input: TellInput): Promise<Tell> {
  const res = await chatJSON({
    name: "tell",
    schema: tellSchema,
    maxTokens: 260,
    messages: [
      { role: "system", content: systemPrompt(input.claim) },
      { role: "user", content: `the angle they chose: ${input.angle}\ntheir one sentence: "${input.argument}"\n\nreact.` },
    ],
  });
  if (res.ok) return res.data;
  // Gloam "falls asleep" gracefully when the model can't be reached / the cap is hit — never a crash, never raw error.
  return FALLBACKS[Math.abs(input.argument.length) % FALLBACKS.length];
}
