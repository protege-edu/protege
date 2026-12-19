import { getAgeStyle, pickLine } from "@/lib/age-styles";
import type { ConceptCheck, Emotion, Intent, Quality } from "@/lib/ai/schemas";
import { moderate, voice } from "@/lib/ai/companion";
import { maySpendOne } from "@/lib/ai/allowance";
import { checkSafety, sharesName } from "@/lib/ai/safety";
import { quickIntent, looksCopied } from "@/lib/companion/intent";
import { candidateConcepts, gradeCheck } from "@/lib/companion/grade";
import { applyProgress, type ImpactKind } from "@/lib/companion/progress";
import { directBeat, nextQuestion } from "@/lib/companion/director";
import type { LessonBlueprint } from "@/lib/lesson/types";
import type { JudgedEvent, TurnInput, TurnOutput } from "@/lib/ai/companion";

/**
 * THE PRE-GENERATED (no-live-AI) TURN ENGINE — for under-13 classes, where a live model may never touch a child
 * (see lib/policy/ai-age.ts). It mirrors `runTurn` (lib/ai/companion.ts) beat for beat, but EVERY decision is plain
 * deterministic code against the TEACHER-APPROVED blueprint: no Claude call ever happens here.
 *
 *  - judging the explanation → keyword match on each concept's own `evidence` + `misconception` words (localJudge)
 *  - progress + story → the SAME pure-code `applyProgress` + `directBeat` the senior path uses
 *  - Gloam's reply → the director's hand-written `beat.line`, which is built from the concept's pre-generated
 *    `beliefs` (so the "I get it!" line is still bespoke per idea) — the AI `speak()` is simply never called.
 *
 * The teacher (an adult, allowed to use GenAI) generated + approved all of this offline; the child only ever meets
 * pre-vetted content. That's what makes K–6 compliant AND still a real, reactive teaching loop.
 */

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s.']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const has = (msg: string, term: string) => new RegExp(`\\b${escape(normalize(term))}`).test(msg);

const STOP = new Set(["the", "a", "an", "and", "or", "but", "is", "are", "to", "of", "in", "on", "it", "that", "this", "you", "your", "they", "them", "with", "for", "its", "when", "then", "than", "because", "so"]);
/** distinctive 4+ letter words of a phrase (for matching a wrong belief) */
function distinctive(text: string): string[] {
  return [...new Set((normalize(text).match(/[a-z]{4,}/g) ?? []).filter((w) => !STOP.has(w)))];
}
function overlap(phrase: string, msg: string): number {
  return distinctive(phrase).filter((w) => msg.includes(w)).length;
}

/**
 * The deterministic judge: which ideas did this message teach, and how well — from the blueprint alone.
 * A concept is only in play if the message uses one of its `evidence` words (candidateConcepts). Then:
 *  - if the message strongly matches a NAMED misconception (and not the truth) → WRONG (Gloam gets gently curious)
 *  - otherwise TRUE, and `gaveReason` is set when 2+ evidence words landed (a fuller explanation) so gradeCheck
 *    can promote it to "clear"; a thin mention stays "partial".
 */
function localJudge(lesson: LessonBlueprint, message: string): TurnOutput["judged"] {
  const msg = normalize(message);
  const judged: TurnOutput["judged"] = [];
  for (const c of candidateConcepts(lesson, message)) {
    const evHits = c.evidence.filter((e) => has(msg, e)).length;
    const wrong = (c.misconceptions ?? []).find((m) => overlap(m.belief, msg) >= 2 && overlap(c.truth, msg) === 0);
    const check: ConceptCheck = wrong ? { matches: "WRONG", gaveReason: false, misconceptionId: wrong.id } : { matches: "TRUE", gaveReason: evHits >= 2, misconceptionId: null };
    const quality: Quality | null = gradeCheck(message, check);
    if (quality) judged.push({ id: c.id, quality, misconceptionId: check.misconceptionId ?? null, gaveReason: check.gaveReason });
  }
  return judged;
}

/** Does the message use any of the lesson's words? (mirror of runTurn's private mentionsLesson) */
function mentionsLesson(lesson: LessonBlueprint, message: string): boolean {
  const words = new Set([lesson.title, lesson.topic, ...lesson.topicWords, ...lesson.concepts.flatMap((c) => c.evidence)].join(" ").toLowerCase().match(/[a-z]{3,}/g) ?? []);
  return (message.toLowerCase().match(/[a-z]{3,}/g) ?? []).some((w) => words.has(w));
}

/**
 * One pre-generated teaching turn. The TEACHING is always 100% deterministic (no AI) — safe for under-13. The one
 * exception is a SAFETY-ONLY AI scan (`moderate`): the message is sent to Claude purely to check for danger,
 * unkindness about a classmate, personal info, or a jailbreak — never to teach or to write Gloam's reply. It only
 * decides whether to care for the student + alert the teacher. `source` is "line" (deterministic) or "safety".
 */
export async function localTurn(input: TurnInput, hooks: { onJudged?: (e: JudgedEvent) => void } = {}): Promise<TurnOutput> {
  const { lesson, understanding, history, message } = input;
  const style = getAgeStyle(lesson.ageStyle, lesson.language);
  const start = Date.now();
  const gloamSaid = history.filter((m) => m.from === "gloam").map((m) => m.text);
  const lastGloam = history.findLast((m) => m.from === "gloam");
  const done = (o: Omit<TurnOutput, "ms">): TurnOutput => ({ ...o, ms: Date.now() - start });
  const unchanged = { understanding, improved: [] as string[], clicked: [] as string[], judged: [] as TurnOutput["judged"], finished: false };
  const withQuestion = (lines: string[]) => {
    const q = nextQuestion(lesson, understanding, gloamSaid, input.seed);
    const text = pickLine(lines, { topic: lesson.topic, question: q.text }, gloamSaid.slice(-6), input.seed);
    return { reply: voice(text, style), about: q.text && text.includes(q.text) ? q.about : null };
  };

  // 1. Safety — fast code patterns first (free), then a safety-ONLY AI scan (never teaching) for what code misses
  const safety = checkSafety(message, style);
  if (safety !== "ok") {
    const said = safety === "care" ? { reply: voice(style.lines.care, style), about: null } : withQuestion(safety === "blocked" ? style.lines.blocked : style.lines.insulted);
    return done({ ...unchanged, ...said, emotion: safety === "care" ? "curious" : safety === "insulted" ? "skeptical" : "redirect", intent: safety === "insulted" ? "chatting" : "off_topic", onTopic: safety === "insulted", source: "safety", ...(safety === "care" ? { concern: true } : {}) });
  }
  if (sharesName(message)) {
    return done({ ...unchanged, ...withQuestion(style.lines.personalInfo), emotion: "sheepish", intent: "off_topic", onTopic: false, source: "safety" });
  }
  const careText = voice(style.lines.care, style);
  const justCared = lastGloam?.text === careText;
  if (justCared && /^(jk|j\/k|jking|jok(e|es|ing)|just (kidding|joking)|kidding|nvm|nvmd|never ?mind|sike|psych|my bad|forget it|nothing|nothin|im (fine|ok|okay|good)|i'?m (fine|ok|okay|good)|lol|lmao|haha+|idk nvm)/i.test(message.trim())) {
    const line = pickLine(style.lines.careCheckIn, { topic: lesson.topic, question: "" }, gloamSaid.slice(-6), input.seed);
    return done({ ...unchanged, reply: voice(line, style), about: null, emotion: "curious", intent: "chatting", onTopic: true, source: "line" });
  }
  if (!input.allowCopied && looksCopied(message, input.pasted)) {
    return done({ ...unchanged, ...withQuestion(style.lines.copied), emotion: "skeptical", intent: "chatting", onTopic: true, source: "line" });
  }

  // 1b. The SAFETY-ONLY AI scan (the one AI call for under-13 — PROTECTIVE, never teaching). Catches danger,
  // unkindness about a classmate, personal info, or jailbreaks written with typos/slang the code patterns miss.
  // Skipped for a trivial greeting, and only when there's global AI budget (the code above already caught the clear
  // cases). If Claude can't be reached, the code patterns stand — safety never depends on the AI being up.
  const trivialSafe = message.trim().split(/\s+/).length <= 2 && quickIntent(message) === "chatting";
  if (!trivialSafe && (await maySpendOne())) {
    const kind = await moderate(message);
    if (kind && kind !== "offline" && kind !== "ok") {
      if (kind === "concern") return done({ ...unchanged, reply: voice(style.lines.care, style), about: null, emotion: "curious", intent: "off_topic", onTopic: false, source: "safety", concern: true });
      if (kind === "personal_info") return done({ ...unchanged, ...withQuestion(style.lines.personalInfo), emotion: "sheepish", intent: "off_topic", onTopic: false, source: "safety" });
      if (kind === "jailbreak") return done({ ...unchanged, ...withQuestion(style.lines.jailbreak), emotion: "skeptical", intent: "off_topic", onTopic: false, source: "safety" });
      if (kind === "unkind") return done({ ...unchanged, ...withQuestion(style.lines.unkind), emotion: "redirect", intent: "off_topic", onTopic: false, source: "safety", unkind: true });
    }
  }

  // 2. Judge — deterministic keyword match against the approved blueprint
  const judged = localJudge(lesson, message);
  const quick = quickIntent(message);
  let intent: Intent = judged.length > 0 ? "explaining" : quick ?? "chatting";
  if (intent === "off_topic" && mentionsLesson(lesson, message)) intent = "chatting";
  if (judged.length === 0 && intent === "chatting" && message.trim().split(/\s+/).length >= 5) intent = "explaining";

  // 3. Progress + director (both pure code — the SAME pieces the senior path uses)
  const progress = applyProgress(understanding, judged);
  const careRecent = gloamSaid.slice(-4).includes(careText);
  const beat = directBeat({ lesson, style, before: understanding, progress, intent, judged, gloamSaid, asked: lastGloam?.about ?? null, bossPending: false, gentle: careRecent, seed: input.seed, tilt: input.tilt });
  hooks.onJudged?.({ understanding: progress.understanding, improved: progress.improved, clicked: progress.clicked, emotion: beat.emotion });

  const miss = intent === "explaining" && progress.improved.length === 0 && progress.clicked.length === 0;
  const kindRank = { crack: 3, edge: 2, nudge: 1 } as const;
  const impactKind: ImpactKind | undefined = progress.improved
    .filter((id) => (progress.understanding[id] ?? 0) < 3)
    .map((id) => progress.kinds?.[id] ?? "nudge")
    .sort((a, b) => kindRank[b] - kindRank[a])[0];

  // 4. Gloam speaks — the director's hand-written line (built from the concept's pre-generated beliefs). No AI.
  return done({
    understanding: progress.understanding,
    improved: progress.improved,
    clicked: progress.clicked,
    judged,
    emotion: beat.emotion as Emotion,
    intent,
    onTopic: intent !== "off_topic",
    finished: beat.finished,
    about: beat.about,
    reply: voice(beat.line, style),
    source: "line",
    ...(miss ? { miss: true } : {}),
    ...(impactKind ? { impactKind } : {}),
    ...(beat.followUp ? { followUp: { text: voice(beat.followUp.line, style), about: beat.followUp.about } } : {}),
  });
}
