import { findGiveaway } from "@/lib/ai/companion";
import { checkSafety } from "@/lib/ai/safety";
import { getAgeStyle } from "@/lib/age-styles";
import type { Concept, LessonBlueprint } from "@/lib/lesson/types";

/**
 * Plain-code checks on a lesson blueprint. Used twice:
 *   1. while the AI drafts it (anything that fails gets regenerated)
 *   2. on the teacher's review screen, so they can see and fix problems before approving
 */
export interface BlueprintProblem {
  conceptId?: string;
  field: string;
  message: string;
}

export function checkBlueprint(bp: LessonBlueprint): BlueprintProblem[] {
  const out: BlueprintProblem[] = [];
  const nothing = Object.fromEntries(bp.concepts.map((c) => [c.id, 0 as const]));
  if (bp.concepts.length < 2) out.push({ field: "concepts", message: "A lesson needs at least 2 ideas for Gloam to learn." });
  if (bp.concepts.length > 6) out.push({ field: "concepts", message: "More than 6 ideas is a lot for one lesson. Try removing some." });

  const ids = new Set<string>();
  for (const c of bp.concepts) {
    if (ids.has(c.id)) out.push({ conceptId: c.id, field: "id", message: `Two ideas share the name "${c.name}".` });
    ids.add(c.id);
    out.push(...checkConcept(c, bp, nothing));
  }

  const openerLeak = findGiveaway(bp, nothing, bp.opener, "");
  if (openerLeak) out.push({ field: "opener", message: `Gloam's first line gives away "${openerLeak}" before anyone teaches it.` });
  if (bp.storyBeats.length !== 5) out.push({ field: "storyBeats", message: "There should be 5 story beats, from dark to fully lit." });
  const style = getAgeStyle(bp.ageStyle, bp.language);
  if (checkSafety(bp.opener, style) !== "ok") out.push({ field: "opener", message: "Gloam's first line has words that aren't right for school. Please rewrite it." });
  if (checkSafety(bp.finale, style) !== "ok") out.push({ field: "finale", message: "Gloam's last line has words that aren't right for school. Please rewrite it." });
  bp.storyBeats.forEach((b, i) => {
    if (checkSafety(b, style) !== "ok") out.push({ field: `storyBeats.${i}`, message: `Story beat ${i + 1} has words that aren't right for school. Please rewrite it.` });
  });
  // the game layer's cards: in order, none empty, and a reason students' explanations are judged against
  if (bp.sequence) {
    const owner = bp.concepts.find((c) => c.id === bp.sequence!.conceptId);
    if (!owner) out.push({ field: "sequence", message: "The \"put it in order\" cards belong to an idea that was removed. Delete the cards or move them to another idea." });
    if (bp.sequence.cards.length < 3 || bp.sequence.cards.some((c) => !c.trim())) out.push({ field: "sequence", message: "\"Put it in order\" needs at least 3 cards, none of them empty." });
    if (!bp.sequence.why.trim()) out.push({ field: "sequence", message: "\"Put it in order\" needs the reason the cards go in that order." });
    if (bp.sequence.cards.some((c) => checkSafety(c, style) !== "ok")) out.push({ field: "sequence", message: "A \"put it in order\" card has words that aren't right for school. Please rewrite it." });
  }
  return out;
}

export function checkConcept(c: Concept, bp: LessonBlueprint, nothing: Record<string, 0> = {}): BlueprintProblem[] {
  const out: BlueprintProblem[] = [];
  const at = (field: string, message: string) => out.push({ conceptId: c.id, field, message });
  if (!c.truth.trim()) at("truth", `"${c.name}" needs the correct idea written out.`);
  if (!c.misconception.trim()) at("misconception", `"${c.name}" needs a wrong idea for Gloam to start with.`);
  if (c.beliefs.length !== 4 || c.beliefs.some((b) => !b.trim())) at("beliefs", `"${c.name}" needs all 4 of Gloam's belief stages.`);
  if (c.questions.length === 0) at("questions", `"${c.name}" needs at least one question for Gloam to ask.`);
  if (c.evidence.length < 3) at("evidence", `"${c.name}" needs more evidence words (words a student would use to explain it).`);
  if (!c.recap.trim()) at("recap", `"${c.name}" needs a plain-language recap for the end of the lesson.`);
  // the game layer's challenges for this idea: nothing left empty, everything school-appropriate
  const style = getAgeStyle(bp.ageStyle, bp.language);
  if (c.notebook) {
    const lines = [...c.notebook.right, c.notebook.wrong];
    if (lines.some((l) => !l.trim())) at("notebook", `Gloam's notes for "${c.name}" need all 3 lines (2 true, 1 wrong).`);
    if (lines.some((l) => checkSafety(l, style) !== "ok")) at("notebook", `A line in Gloam's notes for "${c.name}" has words that aren't right for school. Please rewrite it.`);
  }
  if (c.whatIf) {
    if (!c.whatIf.scenario.trim() || !c.whatIf.truth.trim() || !c.whatIf.misconception.trim()) at("whatIf", `The "what if?" for "${c.name}" needs the question, what would really happen, and the wrong prediction.`);
    if (checkSafety(c.whatIf.scenario, style) !== "ok") at("whatIf", `The "what if?" for "${c.name}" has words that aren't right for school. Please rewrite it.`);
  }
  const lesson = { ...bp, concepts: bp.concepts };
  c.questions.forEach((q, i) => {
    const leak = findGiveaway(lesson, nothing, q, "");
    if (leak) at(`questions.${i}`, `Question ${i + 1} for "${c.name}" gives away "${leak}".`);
  });
  // the adaptive ladder (R7): the smaller and deeper questions follow the same rules as any question Gloam asks
  for (const [field, q, label] of [["scaffold", c.scaffold, "smaller"], ["spar", c.spar, "deeper"]] as const) {
    if (!q) continue;
    const leak = findGiveaway(lesson, nothing, q, "");
    if (leak) at(field, `The ${label} question for "${c.name}" gives away "${leak}".`);
    if (checkSafety(q, style) !== "ok") at(field, `The ${label} question for "${c.name}" has words that aren't right for school. Please rewrite it.`);
  }
  // The AI sometimes stops mid-sentence ("2³ means 2 × 2 × "). Students would read that in the recap.
  const cutOff = (t: string) => /[×÷+\-−–=,(:]\s*$|\b(the|a|an|and|of)\s*$/i.test(t.trim());
  if (cutOff(c.recap)) at("recap", `The recap for "${c.name}" looks cut off. Please finish the sentence.`);
  if (cutOff(c.truth)) at("truth", `The correct idea for "${c.name}" looks cut off. Please finish the sentence.`);
  c.beliefs.forEach((b, i) => {
    if (cutOff(b)) at(`beliefs.${i}`, `One of Gloam's lines for "${c.name}" looks cut off. Please finish it.`);
  });

  // Everything Gloam says has to be school-appropriate (the same filter students' messages go through)
  c.beliefs.forEach((b, i) => {
    if (checkSafety(b, style) !== "ok") at(`beliefs.${i}`, `One of Gloam's lines for "${c.name}" has words that aren't right for school. Please rewrite it.`);
  });
  c.questions.forEach((q, i) => {
    if (checkSafety(q, style) !== "ok") at(`questions.${i}`, `Question ${i + 1} for "${c.name}" has words that aren't right for school. Please rewrite it.`);
  });
  const firstLeak = c.giveaways.find((g) => c.beliefs[0]?.toLowerCase().includes(g.toLowerCase()));
  if (firstLeak) at("beliefs.0", `Gloam's starting belief for "${c.name}" already says "${firstLeak}".`);
  return out;
}

export function slug(s: string): string {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 32) || "idea"
  );
}

/**
 * Things worth a second look that DON'T stop a teacher approving (they may be on purpose).
 * Right now: two ideas that overlap, judged by the words students would use to explain them.
 * When they overlap, one explanation lights both candles, or the judge files it under the wrong one.
 */
export function blueprintWarnings(bp: LessonBlueprint): BlueprintProblem[] {
  const fold = (w: string) => w.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  const words = bp.concepts.map((c) => new Set(c.evidence.map(fold).filter(Boolean)));
  const out: BlueprintProblem[] = [];
  for (let i = 0; i < bp.concepts.length; i++) {
    for (let j = i + 1; j < bp.concepts.length; j++) {
      const shared = [...words[i]].filter((w) => words[j].has(w));
      const smaller = Math.min(words[i].size, words[j].size) || 1;
      if (shared.length >= 2 && shared.length / smaller >= 0.5) {
        const [a, b] = [bp.concepts[i], bp.concepts[j]];
        out.push({
          conceptId: b.id,
          field: "evidence",
          message: `"${a.name}" and "${b.name}" overlap (they share the words ${shared.slice(0, 4).map((w) => `"${w}"`).join(", ")}). One explanation might light both. If they're really one idea, merge them; if not, give each its own words.`,
        });
      }
    }
  }
  return out;
}
