import { chatJSON, type ChatMessage } from "./client";
import { busy } from "./queue";
import { comparisonsIn, gloamSystemPrompt, gloamTurnMessage } from "./prompts/gloam";
import { judgeMessage, judgePrompt } from "./prompts/judge";
import { checkSafety, type ModerationKind, moderationPrompt, moderationSchema, sharesName } from "./safety";
import { judgeSchema, performSchema, type Emotion, type Intent, type Quality } from "./schemas";
import { getAgeStyle, pickLine, type AgeStyle } from "@/lib/age-styles";
import { currentBeliefs, directBeat, nextQuestion, type Beat } from "@/lib/companion/director";
import { ORDER_ID, whatIfId } from "@/lib/game/engine";
import { candidateConcepts, gradeCheck } from "@/lib/companion/grade";
import { looksCopied, quickIntent } from "@/lib/companion/intent";
import { applyProgress, type ImpactKind, type Understanding } from "@/lib/companion/progress";
import type { LessonBlueprint } from "@/lib/lesson/types";
import type { z } from "zod";

export interface TurnInput {
  lesson: LessonBlueprint;
  understanding: Understanding;
  /** `about`: on Gloam's lines, the idea its question was about */
  history: { from: "student" | "gloam"; text: string; about?: string | null }[];
  message: string;
  /** Most of the message was pasted into the box, not typed */
  pasted?: boolean;
  /** Test mode while developing: let copied answers teach Gloam */
  allowCopied?: boolean;
  /** The game layer: of the ideas about to light, which must wait at "almost" for their challenge */
  hold?: (clicked: string[]) => string[];
  /** The game layer: the boss fight comes before the finale */
  bossPending?: boolean;
  /** deterministic 0..1 for the director's question choice (lib/companion/read.ts seedFrom); omitted in tests = random */
  seed?: number;
  /** the adaptive read's tilt: -1 scaffold / 0 natural / +1 spar; omitted = 0 (natural) */
  tilt?: -1 | 0 | 1;
  /** THE MOAT: ideas this SAME student taught Gloam in EARLIER lessons, so it can recall a real one mid-lesson.
   *  `words` is the student's OWN explanation (decrypted from the memory store), so Gloam quotes what THEY said. */
  memory?: { concept: string; recap: string; lesson: string; words?: string }[];
}

/** Sent as soon as the judge is done, before Gloam has finished talking */
export interface JudgedEvent {
  understanding: Understanding;
  improved: string[];
  clicked: string[];
  emotion: Emotion;
}

export interface TurnOutput extends JudgedEvent {
  reply: string;
  intent: Intent;
  judged: { id: string; quality: Quality; misconceptionId?: string | null; gaveReason?: boolean }[];
  onTopic: boolean;
  finished: boolean;
  /** Where the reply came from. "line" = hand-written, "offline" = the model isn't running. */
  /** busy: a hand-written line because the class's AI line was long (the judging was still the AI) */
  source: "ai" | "line" | "safety" | "fallback" | "offline" | "busy";
  /** THE MOAT: the name of an idea this student taught Gloam in an EARLIER lesson that this reply just brought
   *  back. null on almost every turn. Drives the "you taught me that" keepsake glow on the browser. */
  recalled?: string | null;
  /** The idea Gloam's question in `reply` is about */
  about: string | null;
  /** Gloam's next line, said straight after a candle lights (its next question) */
  followUp?: { text: string; about: string };
  /** The game layer: ideas held at "almost" until their challenge is won (the reply is then empty) */
  held?: string[];
  /** The student may be in danger / being harmed: the lesson stopped, and the teacher must be alerted now */
  concern?: boolean;
  /** The student was unkind about another person: a gentle redirect, and a low-priority note for the teacher */
  unkind?: boolean;
  /** A genuine on-topic teaching attempt that moved no candle: Gloam gives a gentle "hm, not quite" slump.
   *  NEVER set for chatter, off-topic, a paste, or a safety line (those all return earlier). */
  miss?: boolean;
  /** How this turn's flare FEELS: crack = broke a confidently-wrong idea, edge = one push from lit, nudge = a plain rise */
  impactKind?: ImpactKind;
  ms: number;
}

/**
 * One companion turn:
 *   1. safety check (plain code, no AI)
 *   2. judge: ONE AI call labels the message against every idea (skipped when plain code already knows,
 *      like "idk" or "lol"); code decides which of its labels count
 *   3. progress rules + director (plain code): what happens in the story
 *   4. Gloam speaks: a hand-written line from the age style, or (when the student explained
 *      something) an AI reply that reacts to their exact words, checked before it's shown
 * Never throws. Students never see a raw error.
 */
export async function runTurn(input: TurnInput, hooks: { onJudged?: (e: JudgedEvent) => void } = {}): Promise<TurnOutput> {
  const { lesson, understanding, history, message } = input;
  const style = getAgeStyle(lesson.ageStyle, lesson.language);
  const start = Date.now();
  const gloamSaid = history.filter((m) => m.from === "gloam").map((m) => m.text);
  // which of Gloam's past questions the student actually ANSWERED (their next reply used that idea's own words —
  // so "beep boop" or an off-topic reply does NOT count). Gloam retires only these; it keeps coming back, reworded,
  // to ideas the student never answered, so an unanswered idea is never skipped.
  const answered = history
    .map((m, i) => {
      if (m.from !== "gloam" || !m.about) return "";
      const c = lesson.concepts.find((x) => x.id === m.about);
      const reply = history.slice(i + 1).find((x) => x.from === "student");
      const engaged = !!c && !!reply && c.evidence.some((w) => reply.text.toLowerCase().includes(w));
      return engaged ? m.text : "";
    })
    .join(" ")
    .toLowerCase();
  // what Gloam just said, and the idea its question was about (a short answer is judged against it)
  const lastGloam = history.findLast((m) => m.from === "gloam");
  const asked = lastGloam?.about && understanding[lastGloam.about] !== undefined ? lastGloam.about : null;
  // was Gloam's last line, or one of its last few, the safety message? Then stay gentle and watch for "jk".
  const careText = voice(style.lines.care, style);
  const justCared = lastGloam?.text === careText;
  const recentCare = gloamSaid.slice(-4).includes(careText);
  const done = (o: Omit<TurnOutput, "ms">): TurnOutput => ({ ...o, ms: Date.now() - start });
  const unchanged = { understanding, improved: [], clicked: [], judged: [], finished: false };
  // a hand-written line with Gloam's next question in it, and the idea that question is about
  const withQuestion = (lines: string[]) => {
    const q = nextQuestion(lesson, understanding, gloamSaid);
    const text = pickLine(lines, { topic: topicOf(lesson), question: q.text }, gloamSaid.slice(-6));
    return { reply: voice(text, style), about: q.text && text.includes(q.text) ? q.about : null };
  };

  // 1. Safety
  const safety = checkSafety(message, style);
  if (safety !== "ok") {
    const said = safety === "care" ? { reply: voice(style.lines.care, style), about: null } : withQuestion(safety === "blocked" ? style.lines.blocked : style.lines.insulted);
    return done({
      ...unchanged,
      ...said,
      emotion: safety === "care" ? "curious" : safety === "insulted" ? "skeptical" : "redirect",
      intent: safety === "insulted" ? "chatting" : "off_topic",
      onTopic: safety === "insulted",
      source: "safety",
      ...(safety === "care" ? { concern: true } : {}),
    });
  }

  // 1a. AI safety: a SEPARATE Claude call that reads the message for danger, abuse, bullying, or self/other harm
  // written indirectly or with typos — run BEFORE any canned, paste or quick-intent reply. Skipped only for a
  // trivial greeting ("hey", "ok"). It errs toward caring; if Claude can't be reached we fall through, because the
  // instant pattern check above already caught the clear cases.
  const trivialSafe = quickIntent(message) === "chatting" && message.trim().split(/\s+/).length <= 2;
  if (!trivialSafe) {
    const mod = await ask(moderationSchema, "safety", moderationPrompt(), message);
    if (mod !== "offline" && mod && mod.kind !== "ok") {
      // danger: stop everything, respond with care, alert the teacher
      if (mod.kind === "concern") {
        return done({ ...unchanged, reply: voice(style.lines.care, style), about: null, emotion: "curious", intent: "off_topic", onTopic: false, source: "safety", concern: true });
      }
      // personal info: never repeat it, gently remind, back to the lesson. Nothing sensitive is stored.
      if (mod.kind === "personal_info") {
        return done({ ...unchanged, ...withQuestion(style.lines.personalInfo), emotion: "sheepish", intent: "off_topic", onTopic: false, source: "safety" });
      }
      // jailbreak: ignore it, stay in character, back to the lesson
      if (mod.kind === "jailbreak") {
        return done({ ...unchanged, ...withQuestion(style.lines.jailbreak), emotion: "skeptical", intent: "off_topic", onTopic: false, source: "safety" });
      }
      // unkind about a classmate: never repeat the name or insult, keep it kind, back to the lesson; the teacher
      // gets a low-priority note (not a safety alert)
      if (mod.kind === "unkind") {
        return done({ ...unchanged, ...withQuestion(style.lines.unkind), emotion: "redirect", intent: "off_topic", onTopic: false, source: "safety", unkind: true });
      }
    }
  }

  // The student telling Gloam their name ("my names bob"): deflect deterministically so the name can never slip
  // into an AI reply as a joke. Placed AFTER the concern check so a worrying message is never missed first.
  if (sharesName(message)) {
    return done({ ...unchanged, ...withQuestion(style.lines.personalInfo), emotion: "sheepish", intent: "off_topic", onTopic: false, source: "safety" });
  }

  // 1a-ii. Right after a safety message, "jk"/"nvm"/"lol" gets a gentle check-in, never sarcasm, and only a real
  // "yes, let's keep going" moves on. The student's safety alert to the teacher stands no matter what they say now.
  if (justCared && /^(jk|j\/k|jking|jok(e|es|ing)|just (kidding|joking)|kidding|nvm|nvmd|never ?mind|sike|psych|my bad|forget it|nothing|nothin|im (fine|ok|okay|good)|i'?m (fine|ok|okay|good)|lol|lmao|haha+|idk nvm)/i.test(message.trim())) {
    const line = pickLine(style.lines.careCheckIn, { topic: topicOf(lesson), question: "" }, gloamSaid.slice(-6));
    return done({ ...unchanged, reply: voice(line, style), about: null, emotion: "curious", intent: "chatting", onTopic: true, source: "line" });
  }

  // 1b. Pasted from somewhere: ask for their own words (no AI, no candles)
  if (!input.allowCopied && looksCopied(message, input.pasted)) {
    return done({ ...unchanged, ...withQuestion(style.lines.copied), emotion: "skeptical", intent: "chatting", onTopic: true, source: "line" });
  }

  // 2. Judge: one call reads the message against every idea in the lesson
  const judged: { id: string; quality: Quality; misconceptionId?: string | null; gaveReason?: boolean }[] = [];
  const candidates = candidateConcepts(lesson, message);
  const quick = quickIntent(message);
  // An answer to Gloam's question ("in ontario", "the GTA") is about that idea, even in words the lesson didn't expect
  const answering = asked && quick === null && message.trim().split(/\s+/).length >= 2 && !candidates.some((c) => c.id === asked);
  if (answering) candidates.push(lesson.concepts.find((c) => c.id === asked)!);
  let intent: Intent = "chatting";
  if (candidates.length === 0 && quick !== null) {
    // "idk", "lol", "just tell me": plain code already knows, so no AI (and no tokens)
    intent = quick;
  } else {
    const res = await ask(judgeSchema(judgeIds(lesson)), "judge", judgePrompt(lesson), judgeMessage(message, lastGloam?.text));
    if (res === "offline") return done({ ...offline(understanding) });
    const said = new Map((res?.ideas ?? []).map((i) => [i.id, i]));
    // Only ideas whose evidence words the message uses can count, so the judge can't file an answer under the wrong idea
    for (const c of candidates) {
      const check = said.get(c.id) ?? { matches: "NEITHER" as const, gaveReason: false, misconceptionId: null };
      const quality = gradeCheck(message, check);
      if (quality) judged.push({ id: c.id, quality, misconceptionId: check.misconceptionId ?? null, gaveReason: check.gaveReason });
    }
    // An explanation in words the lesson didn't expect (no idea's evidence words at all): trust the judge,
    // unless it seems to be about more than 2 ideas (then it's too vague to count)
    if (candidates.length === 0 && res && message.trim().split(/\s+/).length >= 5) {
      const hits = res.ideas.flatMap((i) => {
        const quality = gradeCheck(message, i);
        return quality && quality !== "vague" ? [{ id: i.id, quality, misconceptionId: i.misconceptionId ?? null, gaveReason: i.gaveReason }] : [];
      });
      if (hits.length > 0 && hits.length <= 2) judged.push(...hits);
    }
    intent = judged.length > 0 ? "explaining" : (quick ?? res?.intent ?? "chatting");
  }
  // "the sun", "summer?" are about the lesson even if they explain nothing: never call them off topic
  if (intent === "off_topic" && mentionsLesson(lesson, message)) intent = "chatting";
  // a real try (a whole sentence) that didn't land on an idea: Gloam encourages and asks for the why, instead of
  // the dry nudge meant for "hey"/"ok" — so a genuine explanation is never treated like the student said nothing
  if (judged.length === 0 && intent === "chatting" && message.trim().split(/\s+/).length >= 5) intent = "explaining";

  // 3. Progress + director
  const progress = applyProgress(understanding, judged);
  // The game layer: a candle that would light first needs its challenge won (it waits at "almost")
  const held = input.hold?.(progress.clicked) ?? [];
  if (held.length) {
    for (const id of held) progress.understanding[id] = 2;
    progress.clicked = progress.clicked.filter((id) => !held.includes(id));
    hooks.onJudged?.({ understanding: progress.understanding, improved: progress.improved, clicked: progress.clicked, emotion: "excited" });
    return done({ understanding: progress.understanding, improved: progress.improved, clicked: progress.clicked, judged, emotion: "excited", intent, onTopic: true, finished: false, about: null, reply: "", source: "line", held });
  }
  const beat = directBeat({ lesson, style, before: understanding, progress, intent, judged, gloamSaid, asked, answered, bossPending: input.bossPending, gentle: recentCare, seed: input.seed, tilt: input.tilt });
  hooks.onJudged?.({ understanding: progress.understanding, improved: progress.improved, clicked: progress.clicked, emotion: beat.emotion });
  // A real try that didn't land: the student was genuinely EXPLAINING (not chatter/off-topic/stuck/skip), was judged,
  // but no candle moved. Paste and safety lines never reach here (they returned earlier). Gloam slumps gently; never shames.
  const miss = intent === "explaining" && progress.improved.length === 0 && progress.clicked.length === 0;
  // the FEEL of this turn's flare: the strongest step among ideas that rose but didn't fully LIGHT (a full light
  // is the eureka moment, not a flare). crack (broke a wrong idea) outranks edge outranks nudge.
  const kindRank = { crack: 3, edge: 2, nudge: 1 } as const;
  const impactKind = progress.improved
    .filter((id) => (progress.understanding[id] ?? 0) < 3)
    .map((id) => progress.kinds?.[id] ?? "nudge")
    .sort((a, b) => kindRank[b] - kindRank[a])[0];
  const result = {
    understanding: progress.understanding,
    improved: progress.improved,
    clicked: progress.clicked,
    judged,
    emotion: beat.emotion,
    intent,
    onTopic: intent !== "off_topic",
    finished: beat.finished,
    about: beat.about,
    ...(miss ? { miss: true } : {}),
    ...(impactKind ? { impactKind } : {}),
    ...(beat.followUp ? { followUp: { text: voice(beat.followUp.line, style), about: beat.followUp.about } } : {}),
  };

  // THE MOAT: a candle just fully LIT, and what they taught connects to an idea they taught in an earlier lesson —
  // this eureka is the moment to bring it back. Deterministic: we only ask for it when the ideas genuinely overlap.
  const litConcept = progress.clicked.length ? lesson.concepts.find((c) => c.id === progress.clicked[0]) : null;
  const recall = litConcept ? relatedMemory(litConcept, input.memory) : null;
  const spoken = await speak({ lesson, style, history, message, gloamSaid, understanding: progress.understanding, beat, recall });
  if (spoken === "offline") return done({ ...offline(understanding) });
  return done({ ...result, ...spoken });
}

// words that are never "answer content" on their own, reused by the memory matcher (defined below as FILLER)
/**
 * THE MOAT. Of the ideas this student taught Gloam in EARLIER lessons, the one that genuinely connects to a concept
 * they JUST mastered — measured by shared distinctive words between the two ideas. Returns null when nothing really
 * overlaps, so a callback only ever fires on a real connection (and so stays the rare, earned moment it should be).
 */
export function relatedMemory(
  concept: { name: string; truth: string; evidence: string[]; recap: string },
  memory: TurnInput["memory"],
): { concept: string; recap: string; lesson: string; words?: string } | null {
  if (!memory?.length) return null;
  const here = distinctiveWords(`${concept.name} ${concept.truth} ${concept.recap} ${concept.evidence.join(" ")}`);
  let best: { concept: string; recap: string; lesson: string; words?: string; score: number } | null = null;
  for (const m of memory) {
    // also score against the student's own words, so a strong match on what THEY actually said wins
    const there = distinctiveWords(`${m.concept} ${m.recap} ${m.words ?? ""}`);
    let score = 0;
    for (const w of there) if (here.has(w)) score++;
    // need a real overlap (two+ shared distinctive words), and take the strongest match
    if (score >= 2 && (!best || score > best.score)) best = { concept: m.concept, recap: m.recap, lesson: m.lesson, words: m.words, score };
  }
  return best ? { concept: best.concept, recap: best.recap, lesson: best.lesson, words: best.words } : null;
}

function distinctiveWords(text: string): Set<string> {
  const words = text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").match(/[a-z]{4,}/g) ?? [];
  return new Set(words.filter((w) => !FILLER.has(w)));
}

/**
 * Step 4 of a turn: Gloam says the director's beat. A hand-written line is instant; otherwise the AI
 * reacts to what the student actually said, and its reply is checked before anyone sees it
 * (the hand-written line is the fallback). Also used by the game layer for its big moments.
 */
export async function speak(ctx: {
  lesson: LessonBlueprint;
  style: AgeStyle;
  history: TurnInput["history"];
  message: string;
  gloamSaid: string[];
  understanding: Understanding;
  beat: Beat;
  /** THE MOAT: a specific earlier-lesson idea to bring back in this reply (only set at a eureka that connects) */
  recall?: { concept: string; recap: string; lesson: string; words?: string } | null;
}): Promise<{ reply: string; source: TurnOutput["source"]; recalled?: string | null } | "offline"> {
  const { lesson, style, history, message, gloamSaid, beat } = ctx;
  // Hand-written line: instant
  if (beat.kind === "line") return { reply: voice(beat.line, style), source: "line" };
  // A busy class: Gloam answers with its hand-written line for this moment, so everyone gets answered sooner
  if (busy()) return { reply: voice(beat.line, style), source: "busy" };

  const beliefs = currentBeliefs(lesson, ctx.understanding);
  const allowed = [...history.filter((m) => m.from === "student").map((m) => m.text), message, ...beliefs, beat.line, beat.direction].join(" ");
  // only what the STUDENT has actually said — the give-away guard uses this: Gloam may echo their words, never add the answer
  const studentSaid = [...history.filter((m) => m.from === "student").map((m) => m.text), message].join(" ");
  const usedComparisons = comparisonsIn(gloamSaid);
  // the moat: fold the callback into the BEAT itself (the instruction the model follows most) so the eureka doesn't
  // just recap the current idea — it realizes this is the SAME idea they taught in an earlier lesson, and says so.
  const beatDirection = ctx.recall
    ? `${beat.direction}\n\nTHE REAL MOMENT: what they just taught you is the same core idea as "${ctx.recall.concept}", which THEY taught you earlier in "${ctx.recall.lesson}".${ctx.recall.words ? ` Back then THEY explained it, in their own words: "${ctx.recall.words}". Bring their actual phrasing back — quote or closely echo the specific thing THEY said, so it's unmistakably THEIR teaching you're remembering, not a generic recap.` : ""} React to what they just said, then realize out loud that it's the same thing as "${ctx.recall.concept}" — name it, and credit them for teaching you both. End on that realization, not a new question.`
    : beat.direction;
  const messages: ChatMessage[] = [
    { role: "system", content: gloamSystemPrompt(lesson, style) },
    {
      role: "user",
      content: gloamTurnMessage({
        history,
        message,
        beat: beatDirection,
        learned: lesson.concepts.filter((c) => ctx.understanding[c.id] >= 2).map((c) => c.beliefs[ctx.understanding[c.id]]),
        usedComparisons,
        recall: ctx.recall,
      }),
    },
  ];

  // "I get it!" moments say back the whole idea: they get a bit more room than a normal reply — and more still
  // when Gloam is also bringing back an earlier lesson, so the callback isn't squeezed out
  const maxWords = Math.round(style.voice.maxWords * (ctx.recall ? 2 : beat.emotion === "eureka" ? 1.5 : 1));
  for (let attempt = 0; attempt < 3; attempt++) {
    // (a reply is about 50 tokens: the cap only stops a runaway answer from costing much)
    const res = await chatJSON({ name: "gloam", schema: performSchema, maxTokens: 200, messages });
    if (!res.ok) {
      if (res.reason === "unreachable") return "offline";
      // Claude is overloaded, or declined: Gloam's hand-written line for this moment (asking again would cost more for the same answer)
      if (res.reason === "busy" || res.reason === "refused") return { reply: voice(beat.line, style), source: "busy" };
      continue;
    }
    const problem = checkReply(res.data.reply, { lesson, style, understanding: ctx.understanding, allowed, studentSaid, gloamSaid, usedComparisons, maxWords });
    if (problem) {
      messages.push({ role: "assistant", content: JSON.stringify(res.data) }, { role: "user", content: problem });
      continue;
    }
    const reply = tidy(res.data.reply, style, maxWords);
    // (cut down to a lone "Oh!", it says nothing: the hand-written line does better)
    if (wordsIn(reply) < MIN_WORDS) break;
    // the charm glows for the idea we asked Gloam to bring back (we only ask when there's a real connection)
    return { reply: voice(reply, style), source: "ai", recalled: ctx.recall?.concept ?? null };
  }
  return { reply: voice(beat.line, style), source: "fallback" };
}

/**
 * The judge, for one encounter (a challenge or a boss round): how well the message explains any of
 * `targets` (ideas, or a challenge's own items). One call, the same cached prompt as every turn.
 * null: it said nothing about them. "offline": Claude can't be reached.
 */
export async function judgeTargets(lesson: LessonBlueprint, targets: string[], message: string, gloamJustSaid?: string): Promise<Quality | null | "offline"> {
  if (message.trim().split(/\s+/).length < 2) return null;
  const ids = judgeIds(lesson);
  const res = await ask(judgeSchema(ids), "judge", judgePrompt(lesson), judgeMessage(message, gloamJustSaid));
  if (res === "offline") return "offline";
  const rank: Record<Quality, number> = { clear: 3, partial: 2, wrong: 1, vague: 0 };
  let best: Quality | null = null;
  for (const i of res?.ideas ?? []) {
    if (!targets.includes(i.id)) continue;
    const q = gradeCheck(message, i);
    if (q && (best === null || rank[q] > rank[best])) best = q;
  }
  return best === "vague" ? null : best;
}

/** Every id the judge can label: the lesson's ideas, then its challenge items */
function judgeIds(lesson: LessonBlueprint): [string, ...string[]] {
  return [...lesson.concepts.map((c) => c.id), ...lesson.concepts.filter((c) => c.whatIf).map((c) => whatIfId(c.id)), ...(lesson.sequence ? [ORDER_ID] : [])] as [string, ...string[]];
}

/** A reply is never just "Oh!" */
const MIN_WORDS = 4;
const wordsIn = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** Everything a reply must pass before a student sees it. Returns what to fix, or null if it's fine. */
function checkReply(
  reply: string,
  ctx: { lesson: LessonBlueprint; style: AgeStyle; understanding: Understanding; allowed: string; studentSaid: string; gloamSaid: string[]; usedComparisons: string[]; maxWords: number },
): string | null {
  // Gloam's own words go through the same safety filter as the student's
  if (checkSafety(reply, ctx.style) !== "ok") return "Keep it school-appropriate and kind. Rewrite it.";

  // A little long gets trimmed (tidy keeps the question); far too long gets asked again
  const max = ctx.maxWords;
  if (wordsIn(reply) > max * 1.5) return `That's ${wordsIn(reply)} words: too long. Say it in at most ${max} words, and keep your question.`;
  if (wordsIn(reply) < MIN_WORDS) return "That's too short. Say it in a full sentence.";

  const leak = findGiveaway(ctx.lesson, ctx.understanding, reply, ctx.allowed);
  if (leak) return `You said "${leak}", but you don't know that yet. The student has to teach you. Rewrite it without that.`;

  // the robust guard: Gloam explained the answer itself (answer words the student never said). It must ONLY echo
  // what the student said and ask for more — never fill in the rest.
  const added = addsUnearnedAnswer(ctx.lesson, ctx.understanding, reply, ctx.studentSaid);
  if (added) return `You just explained part of the answer yourself ("${added}") — you must NEVER do that. Say back only what the student actually told you, in your own confused words, admit you still don't get the rest, and ask THEM to explain it. Rewrite it that way.`;

  const text = plain(reply);
  const banned = ctx.style.voice.banned.find((b) => text.includes(b.toLowerCase()));
  if (banned) return `Don't say "${banned}". Rewrite it.`;

  const reused = comparisonsIn([reply]).find((c) => ctx.usedComparisons.some((u) => u === c || u.includes(c) || c.includes(u)));
  if (reused) return `You already used the comparison "${reused}". Rewrite it with no comparison, or a brand new one.`;

  if (ctx.gloamSaid.slice(-4).some((prev) => similarity(prev, reply) > 0.55)) return "You already said almost exactly that. Say something new.";
  return null;
}

/**
 * The SAFETY-ONLY AI scan: classify ONE message for danger/self-harm, being unkind about another person, personal
 * info, or a jailbreak. Sends ONLY the message — never a nickname, id, or anything about who the student is.
 * Used by the live teach loop AND the under-13 pre-generated engine (`localTurn`) — there it is the ONLY AI call,
 * and it is purely PROTECTIVE: the result only decides whether to care for the student + alert the teacher, NEVER
 * to teach or to write Gloam's reply (that stays 100% deterministic for under-13). Returns the kind, or "offline".
 */
export async function moderate(message: string): Promise<ModerationKind | "offline" | null> {
  const res = await ask(moderationSchema, "safety", moderationPrompt(), message);
  if (res === "offline") return "offline";
  return res?.kind ?? null;
}

/** The judge's question. Returns null if it couldn't answer twice (or declined), "offline" if Claude can't be reached. */
async function ask<T>(schema: z.ZodType<T>, name: string, system: string, user: string): Promise<T | null | "offline"> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await chatJSON({ name, schema, maxTokens: 300, messages: [{ role: "system", content: system }, { role: "user", content: user }] });
    if (res.ok) return res.data;
    if (res.reason === "unreachable" || res.reason === "busy") return "offline";
    if (res.reason === "refused") return null;
  }
  return null;
}

function offline(understanding: Understanding): Omit<TurnOutput, "ms"> {
  return { understanding, improved: [], clicked: [], judged: [], reply: "", emotion: "confused", intent: "chatting", onTopic: true, finished: false, source: "offline", about: null };
}

const topicOf = (lesson: LessonBlueprint) => lesson.topic;

/** Does the message use any of the lesson's words (title, topic words, or any idea's evidence words)? */
function mentionsLesson(lesson: LessonBlueprint, message: string): boolean {
  const words = new Set(
    [lesson.title, lesson.topic, ...lesson.topicWords, ...lesson.concepts.flatMap((c) => c.evidence)]
      .join(" ")
      .toLowerCase()
      .match(/[a-z]{3,}/g) ?? [],
  );
  return (message.toLowerCase().match(/[a-z]{3,}/g) ?? []).some((w) => words.has(w));
}

// Models write curly apostrophes (doesn’t). Compare plain text to plain text.
const plain = (s: string) => s.toLowerCase().replace(/[‘’ʼ]/g, "'");

/**
 * Did Gloam use an "answer word" for an idea it hasn't learned, that nobody has said yet?
 * Returns the word if so.
 */
export function findGiveaway(lesson: LessonBlueprint, understanding: Understanding, reply: string, allowedText: string): string | null {
  const text = plain(reply);
  const allowed = plain(allowedText);
  for (const c of lesson.concepts) {
    if ((understanding[c.id] ?? 0) >= 3) continue;
    for (const word of c.giveaways) {
      // Word-boundary match, so "lean" doesn't fire on "clean"
      const re = new RegExp(`\\b${word.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`);
      if (re.test(text) && !re.test(allowed)) return word;
    }
  }
  return null;
}

// words that are never "answer content" on their own
const FILLER = new Set([
  "about", "actually", "after", "again", "also", "another", "around", "because", "been", "before", "being", "between", "both",
  "come", "comes", "could", "different", "does", "doing", "done", "down", "each", "even", "every", "from", "gets", "going", "happen",
  "happens", "have", "here", "into", "just", "keep", "kind", "know", "like", "little", "lots", "made", "make", "makes", "many",
  "mean", "means", "more", "most", "much", "need", "needs", "once", "only", "other", "over", "part", "parts", "really", "same",
  "says", "some", "something", "stuff", "than", "that", "their", "them", "then", "there", "these", "they", "thing", "things",
  "think", "this", "those", "through", "together", "very", "want", "well", "what", "when", "where", "which", "while", "will",
  "with", "without", "would", "your",
]);

/** The real answer's distinctive words for an idea: from its truth and its answer words, minus filler. */
function answerTerms(c: { truth: string; giveaways: string[] }): string[] {
  const src = `${c.truth} ${c.giveaways.join(" ")}`.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  return [...new Set(src.match(/[a-z]{4,}/g) ?? [])].filter((w) => !FILLER.has(w));
}

/**
 * The robust give-away guard (truth-based, so it works on generated lessons where the giveaway WORD list is thin):
 * did Gloam's reply STATE the answer to an idea it hasn't fully learned — answer words the student never said and
 * that aren't in Gloam's own confused beliefs or its vetted questions? Gloam must only echo the student and ask;
 * if it adds two or more real answer words of its own, it's explaining the answer. Returns the leaked words, or null.
 */
export function addsUnearnedAnswer(lesson: LessonBlueprint, understanding: Understanding, reply: string, studentSaid: string): string | null {
  const text = plain(reply);
  const said = plain(studentSaid);
  for (const c of lesson.concepts) {
    if ((understanding[c.id] ?? 0) >= 3) continue; // a fully-taught idea: Gloam may recall it
    // everything Gloam is allowed to say about this idea without "giving it away": its confused beliefs and its
    // vetted questions (both checked clean at draft time), plus anything the student themselves has already said
    const safe = plain([c.beliefs[0], c.beliefs[1], ...c.questions, c.scaffold ?? "", c.spar ?? ""].join(" "));
    const leaked = answerTerms(c).filter((t) => new RegExp(`\\b${t}`).test(text) && !said.includes(t) && !safe.includes(t));
    if (leaked.length >= 2) return leaked.slice(0, 3).join(", ");
  }
  return null;
}

/** Make any line sound like this age style: lowercase for high school, keeping SHOUTED words. */
export function voice(text: string, style: AgeStyle): string {
  let out = text.replace(/!{2,}/g, "!").replace(/\?{2,}/g, "?");
  if (style.voice.lowercase) out = out.replace(/\b[A-Za-z][a-z'’]*\b|\bI\b/g, (w) => w.toLowerCase());
  return out;
}

/** Clean up a reply and fit it to the age style's word limit, keeping Gloam's question */
export function tidy(reply: string, style: AgeStyle, maxWords = style.voice.maxWords): string {
  const text = reply
    .replace(/^gloam:\s*/i, "")
    .replace(/[*_]{1,2}([^*_]+)[*_]{1,2}/g, "$1") // no markdown *emphasis*
    .replace(/^["'\s.]+|["'\s]+$/g, "")
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  // "vs." and "e.g." aren't the end of a sentence: swap their dots for a look-alike so the splitter ignores them
  const safe = text.replace(/\b(vs|e\.g|i\.e|etc)\./gi, (m) => m.replace(/\./g, "․"));
  let sentences: string[] = safe.match(/[^.!?…]+[.!?…]+["')]*|[^.!?…]+$/g) ?? [safe];
  // Never longer than the age style allows. Gloam's question is the point of the reply, so it stays:
  // drop sentences from the middle first, then from the start (never down to a lone "Oh!" when there's more)
  const count = (xs: string[]) => xs.join(" ").split(/\s+/).filter(Boolean).length;
  const asks = (s: string) => /\?["')]*\s*$/.test(s.trim());
  while (sentences.length > 1 && count(sentences) > maxWords) {
    const last = sentences.length - 1;
    const keepLast = asks(sentences[last]);
    if (!keepLast) sentences = sentences.slice(0, -1);
    else if (sentences.length > 2) sentences = [sentences[0], ...sentences.slice(2)];
    else sentences = wordsIn(sentences[last]) >= MIN_WORDS ? [sentences[last]] : sentences.slice(0, -1);
  }
  // Drop a dangling "So…" fragment at the end
  const dangling = (s: string) => s.trim().split(/\s+/).length <= 2 && !/[!?]["')]*$/.test(s.trim()) && /(\.\.\.|…|[^.!?…"')])$/.test(s.trim());
  while (sentences.length > 1 && dangling(sentences[sentences.length - 1])) sentences.pop();
  return sentences.join("").trim();
}

/** How much two lines overlap, 0..1 (shared words / words in the shorter line) */
function similarity(a: string, b: string): number {
  const words = (s: string) => new Set(s.toLowerCase().match(/[a-z']+/g) ?? []);
  const A = words(a);
  const B = words(b);
  if (A.size < 3 || B.size < 3) return 0;
  let shared = 0;
  for (const w of A) if (B.has(w)) shared++;
  return shared / Math.min(A.size, B.size);
}
