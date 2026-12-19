import { pickLine, type AgeStyle } from "@/lib/age-styles";
import type { Emotion, Intent, Quality } from "@/lib/ai/schemas";
import type { Concept, LessonBlueprint } from "@/lib/lesson/types";
import type { ProgressResult, Understanding } from "./progress";

export interface Beat {
  emotion: Emotion;
  /**
   * "line": say `line` exactly (hand-written, from the age style). No AI needed. Instant.
   * "perform": the AI writes Gloam's reply following `direction`; `line` is the fallback.
   */
  kind: "line" | "perform";
  direction: string;
  line: string;
  /** Every candle is lit */
  finished: boolean;
  /** The idea Gloam's question is about (so a short answer to it is judged against that idea) */
  about: string | null;
  /** Said straight after a candle lights: the next thing Gloam is confused about (no waiting) */
  followUp?: { line: string; about: string };
}

interface DirectInput {
  lesson: LessonBlueprint;
  style: AgeStyle;
  before: Understanding;
  progress: ProgressResult;
  intent: Intent;
  judged: { id: string; quality: Quality }[];
  /** What Gloam already said this session, so lines and questions don't repeat */
  gloamSaid: string[];
  /** The idea Gloam's last question was about */
  asked?: string | null;
  /** lowercased text of the questions the student has actually ANSWERED (so Gloam retires those, but keeps coming
   *  back — reworded — to ones they never answered; an unanswered idea is never skipped) */
  answered?: string;
  /** The game layer: the boss fight comes before the finale (the last candle is then a normal "I get it!") */
  bossPending?: boolean;
  /** Just after a safety message: no dry/sarcastic lines for a few turns — use the gentle "no pressure" ones */
  gentle?: boolean;
  seed?: number;
  /** The silent adaptive read (R6): -1 scaffold (Gloam more lost, a smaller honest question), 0 natural,
   *  +1 spar (demand the why / an edge case). The student NEVER sees a label. Default 0 = today's behaviour. */
  tilt?: -1 | 0 | 1;
}

/** A question for the student, and the idea it's about. `stale`: every question was asked recently */
export interface Asked {
  text: string;
  about: string | null;
  stale: boolean;
}

/** How far back a question counts as "just asked" */
const RECENT = 6;

// The WAYS Gloam probes an idea — rotated per turn (by the deterministic seed) so teaching never feels like
// "explain this" six times. Each is an instruction the AI follows IN CHARACTER (any age style); all keep Gloam the
// confused LEARNER — it never teaches, never states the answer, just pokes at the idea from a fresh angle.
const PROBES = [
  "ask them straight WHY it works",
  "toss out a quick, concrete everyday scenario and ask what would happen in it",
  "push back a little — say you're still not convinced, and half-dare them to convince you",
  "float your OWN confident-but-wrong guess at the reason, and ask them to fix it",
  "ask them to predict what would happen in one specific case",
  "ask for a real, everyday example of it",
  "ask what would BREAK, or stop making sense, if it weren't true",
];
const probe = (seed: number) => PROBES[Math.floor(seed * PROBES.length) % PROBES.length];

/**
 * The director decides WHAT happens this turn. Plain code, so it's predictable and fair.
 * Most beats use hand-written lines from the age style. The AI only writes the reply when
 * the student actually explained something, so Gloam can react to their exact words.
 */
export function directBeat(opts: DirectInput): Beat {
  const { lesson, style, before, progress, intent, judged, gloamSaid } = opts;
  const seed = opts.seed ?? Math.random();
  // the adaptive read: -1 scaffold / 0 natural / +1 spar. Default 0 keeps every existing call (and test) identical.
  const tilt = opts.tilt ?? 0;
  const u = progress.understanding;
  const byId = (id: string) => lesson.concepts.find((c) => c.id === id)!;
  const finished = lesson.concepts.every((c) => u[c.id] === 3) && !opts.bossPending;
  const wasFinished = lesson.concepts.every((c) => before[c.id] === 3) && !opts.bossPending;
  // "next": a question about something else (the idea they skipped comes back later)
  const asked = nextQuestion(lesson, u, gloamSaid, seed, intent === "skip" ? opts.asked : null, opts.answered ?? "");
  const topic = lesson.topic;
  const line = (lines: string[], q = asked) => pickLine(lines, { topic, question: q.text }, gloamSaid.slice(-RECENT), seed);
  const said = (emotion: Emotion, text: string, about: string | null = null): Beat => ({ emotion, kind: "line", direction: "", line: text, finished, about });
  const perform = (emotion: Emotion, direction: string, fallback: string, about: string | null = null): Beat => ({ emotion, kind: "perform", direction, line: fallback, finished, about });
  /**
   * A hand-written line with Gloam's next question in it. If every question has been asked lately,
   * the AI asks about the same idea in brand new words instead (the line is only the fallback).
   */
  const asking = (emotion: Emotion, lines: string[], q: Asked = asked): Beat => {
    const text = line(lines, q);
    const hasQuestion = !!q.text && text.includes(q.text);
    if (!hasQuestion) return said(emotion, text);
    if (!q.stale || !q.about) return said(emotion, text, q.about);
    const c = byId(q.about);
    return perform(
      emotion,
      `React to what they said in a few words, then ask ONE new question about "${c.name}", from an angle you haven't tried. You still believe: "${c.beliefs[u[c.id]]}". Don't hint at the answer, and don't repeat any question you already asked.`,
      text,
      q.about,
    );
  };
  // SPAR (tilt +1, a kid clearly flying): push for the why, or the idea's own deeper question. Never easier.
  const sparPush = (c: Concept) =>
    tilt > 0 ? ` They clearly get this, so push harder${c.spar ? `: ask them "${c.spar}"` : " — ask for the WHY in their own words, or a quick edge case"}, and don't make it easier.` : "";

  // The finale: the last candle just lit
  if (finished && !wasFinished) {
    return perform(
      "eureka",
      `THE BIGGEST MOMENT. You finally understand ALL of "${lesson.title}". React like this is the best moment of your life, in your style. Say what just clicked, in your own words: "${byId(progress.clicked[0] ?? lesson.concepts[0].id).beliefs[3]}". Then tell the student, sincerely, that they're a good teacher.`,
      lesson.finale,
    );
  }

  // Already finished: a victory lap. No more "i'm confused" questions.
  if (wasFinished) {
    if (judged.length === 0) return said("proud", line(style.lines.victoryLap));
    return perform("proud", `You already understand everything. React to what they said, agree or add something you learned, and be quietly proud. Don't ask about the lesson.`, line(style.lines.victoryLap));
  }

  // A full "I get it" moment. Straight after it, Gloam asks about the next thing it's confused about.
  if (progress.clicked.length) {
    const c = byId(progress.clicked[0]);
    const beat = perform(
      "eureka",
      `It finally clicks about "${c.name}". React in your style (it's a big moment for you). Then say this in your own words: "${c.beliefs[3]}". Don't ask a question.`,
      c.beliefs[3],
    );
    return asked.about ? { ...beat, followUp: { line: line(style.lines.nextIdea), about: asked.about } } : beat;
  }

  // Not explaining anything: hand-written lines, instant, always in character
  if (judged.length === 0) {
    if (intent === "off_topic") return asking("redirect", style.lines.offTopic);
    if (intent === "asking_for_answer") return asking("sheepish", style.lines.askedForAnswer);
    if (intent === "stuck") return asking("curious", style.lines.stuck);
    if (intent === "skip") return asking("curious", style.lines.skip);
    // they tried to explain but it didn't quite land: never imply they were wrong — credit the try, ask for the why.
    // SCAFFOLD (tilt -1, a kid who keeps missing this idea): Gloam owns being extra lost and offers a SMALLER,
    // more concrete question — the idea's own `scaffold` if it has one (older lessons just reuse the next question).
    if (intent === "explaining") {
      const sc = tilt < 0 && asked.about ? byId(asked.about).scaffold : undefined;
      const q: Asked = sc ? { text: bare(sc), about: asked.about, stale: false } : asked;
      return asking("curious", tilt < 0 ? style.lines.smaller : style.lines.encourage, q);
    }
    return asking("curious", opts.gentle ? style.lines.stuck : style.lines.nudge);
  }

  // Something improved: Gloam shows it clearly helped (so the student can tell they're winning), and at "almost"
  // it says it's on the edge, so finishing feels within reach.
  if (progress.improved.length) {
    const c = byId(progress.improved[0]);
    const level = u[c.id];
    if (level === 1) {
      return perform(
        "sheepish",
        `The student just cracked your old idea about "${c.name}" (you were sure "${c.beliefs[0]}", now you're wondering "${c.beliefs[1]}"). Show it genuinely landed — you're a bit thrown, a bit impressed, in your style — then, still confused, ${probe(seed)}. Don't hint at the answer.${sparPush(c)}`,
        `${c.beliefs[1]} ${style.lines.followUps.why}`,
        c.id,
      );
    }
    // level 2: one good push from lit. Tell the student they're close, so the finish feels earned and near.
    const nq = questionFor(c, level, gloamSaid, seed, opts.answered ?? "");
    const q = bare(nq.text);
    const lastThing = nq.stale
      ? `ask ONE last question about it that you have NOT asked yet, from a fresh angle — never repeat a question you already asked`
      : `ask the ONE last thing: "${q}"`;
    return perform(
      "excited",
      `It's really clicking about "${c.name}" — you can almost feel the candle catch. Show it clearly helped and that you're right on the edge of getting it now, in your style, then ${lastThing}. Don't hint at the answer.${sparPush(c)}`,
      line(style.lines.onEdge, { text: q, about: c.id, stale: false }),
      c.id,
    );
  }

  // They said something wrong. Never tell them they're wrong: get curious instead.
  const wrong = judged.find((j) => j.quality === "wrong");
  if (wrong) {
    const c = byId(wrong.id);
    const nq = questionFor(c, u[c.id], gloamSaid, seed, opts.answered ?? "");
    const q = bare(nq.text);
    const ask = nq.stale ? `ask a NEW question about it you haven't asked yet, from a fresh angle (never repeat one)` : `ask: "${q}"`;
    return perform(
      "skeptical",
      before[c.id] === 0
        ? `What the student said agrees with your OWN wrong idea ("${c.beliefs[0]}"). Be smug about it for a second, then get a nagging doubt and ${ask}. Do NOT tell them they're wrong, and do NOT hint at the real answer.`
        : `What they said doesn't fit what you've been learning, and it confuses you. Don't say they're wrong. Puzzle over it, then ${ask}. Don't hint at the answer.`,
      `${style.lines.followUps.hm} ${q}`,
      c.id,
    );
  }

  // Mentioned the idea but didn't explain why: echo only, never fill in the answer
  const c = byId(judged[0].id);
  return perform(
    "curious",
    `The student mentioned "${c.name}" but was vague — they didn't actually explain HOW or WHY. Say back ONLY the little they gave you, in your own confused words, admit you still don't get the rest, and ${probe(seed)}. Do NOT explain it yourself, list it, or fill in any part of the answer — you don't know it, they have to teach you.`,
    style.lines.followUps.how,
    c.id,
  );
}

/**
 * A drafted question without its "Gloam wonders," lead-in (younger Gloams talk about themselves), so it reads
 * right after any line ("But I still wonder: where do…", not "But I still wonder: Gloam is curious, where do…")
 */
const bare = (q: string) => {
  const s = q.replace(/^(gloam|je|i)\s+(wonders|asks|is curious|is wondering|se demande|demande|est curieux)\s*[,:]?\s*/i, "").trim();
  return s ? s[0].toUpperCase() + s.slice(1) : q;
};

/** Lower case, first 30 letters: how a question is recognised in what Gloam said */
const key = (q: string) => bare(q).toLowerCase().slice(0, 30);

/**
 * Gloam's next question: about an idea it understands least, never one it asked in its last few lines.
 * It goes through every idea Gloam is still confused about before asking anything again, so a lesson
 * with two ideas doesn't bounce between the same two questions. `avoid`: the idea the student just skipped.
 * `stale` means every question was asked lately: the director has the AI ask it in new words instead.
 */
export function nextQuestion(lesson: LessonBlueprint, u: Understanding, gloamSaid: string[], seed = 0, avoid?: string | null, answered = ""): Asked {
  let open = lesson.concepts.filter((c) => u[c.id] < 3);
  if (avoid && open.some((c) => c.id !== avoid)) open = open.filter((c) => c.id !== avoid);
  if (!open.length) return { text: "", about: null, stale: false };
  // stay on an idea already in progress (level 1-2) until it's lit, so Gloam finishes one thing at a time
  // instead of hopping onto a fresh idea. Only when nothing is started (or the student skipped the started one)
  // does it open a new idea. If its gentle questions are used up, it asks that same idea in new words (stale).
  const started = open.filter((c) => u[c.id] >= 1);
  if (started.length) open = started;
  // least understood first: the ideas Gloam is most stuck on
  // finish what's started: an idea already part-taught (level 1-2) comes before an untouched one (level 0),
  // and the closest to lit first, so Gloam sticks with one idea instead of hopping to a new one every turn
  const rank = (lv: number) => (lv === 0 ? 9 : 3 - lv);
  const levels = [...new Set(open.map((c) => u[c.id]))].sort((a, b) => rank(a) - rank(b));
  for (const level of levels) {
    const group = open.filter((c) => u[c.id] === level).map((c) => ({ c, q: questionFor(c, level, gloamSaid, seed, answered) }));
    const fresh = group.filter((g) => !g.q.stale);
    if (fresh.length) {
      const pick = fresh[Math.floor(seed * fresh.length) % fresh.length];
      return { text: bare(pick.q.text), about: pick.c.id, stale: false };
    }
  }
  // Every idea's teacher questions have all been asked. Keep pursuing the one the student is least far on (an idea
  // they never answered is NEVER skipped): hand it to the AI as `stale`, to re-say that idea in new words.
  const stuck = open.filter((c) => u[c.id] === levels[0]);
  const c = stuck[Math.floor(seed * stuck.length) % stuck.length];
  return { text: bare(questionFor(c, u[c.id], gloamSaid, seed, answered).text), about: c.id, stale: true };
}

/**
 * Questions are ordered from neutral to specific. The first two never mention the answer, so Gloam can ask
 * either before it has a clue; the specific ones only once the student has taught it something.
 * Never one from Gloam's last few lines: if they all were, the one asked longest ago (and `stale`).
 */
function questionFor(c: Concept, level: number, gloamSaid: string[], seed: number, answered = ""): { text: string; stale: boolean } {
  const allowed = c.questions.slice(0, Math.min(c.questions.length, Math.max(2, level + 1)));
  const ever = gloamSaid.join(" ").toLowerCase();
  // first, a teacher question Gloam hasn't asked yet — asked straight, as written
  const unasked = allowed.filter((q) => !ever.includes(key(q)));
  if (unasked.length) return { text: unasked[Math.floor(seed * unasked.length) % unasked.length], stale: false };
  // all the teacher's questions have been ASKED. One the student never actually ANSWERED is still open: come back
  // to it, but reworded (`stale` → the AI re-says that same idea in new words), so the idea is never skipped and
  // Gloam never rudely repeats the same sentence. Only a question they really answered is retired for good.
  const unanswered = answered ? allowed.filter((q) => !answered.includes(key(q))) : allowed;
  const pool = unanswered.length ? unanswered : allowed;
  return { text: pool[Math.floor(seed * pool.length) % pool.length] ?? "", stale: true };
}

/** What Gloam currently believes about everything, used by the performer and the candles. */
export function currentBeliefs(lesson: LessonBlueprint, u: Understanding): string[] {
  return lesson.concepts.map((c) => c.beliefs[u[c.id] ?? 0]);
}
