import { z } from "zod";
import { mayTeach } from "@/lib/ai/allowance";
import { liveAIAllowedForStyle } from "@/lib/policy/ai-age";
import { ninjaLiveAIAllowed } from "@/lib/policy/ninja-ai";
import { localTurn } from "@/lib/companion/local-turn";
import { seedFrom } from "@/lib/companion/read";
import { moderate, voice } from "@/lib/ai/companion";
import { playTurn, transcriptOf } from "@/lib/ai/game-turn";
import { gameOn } from "@/lib/game/config";
import { getAgeStyle, pickLine } from "@/lib/age-styles";
import { hearingLine } from "@/lib/ai/queue";
import { clientIp, forbidden, limit, sameOrigin, tooMany } from "@/lib/auth/request";
import { crossLessonMemory, featsOf, getSession, recordTurn, rememberLastConcept, rememberRival, rivalOf } from "@/lib/companion/session";
import { recordConcern, recordFlag } from "@/lib/teacher/alerts";
import { hitsFromTurn } from "@/lib/game/class-boss";
import { catchMoths } from "@/lib/moth/store";
import { forgeKeepsakes, keepsakeSeed } from "@/lib/keepsake/store";
import { memoriesOf, rememberIdeas } from "@/lib/memory/store";
import type { WonHow } from "@/lib/keepsake/art";
import { claimClassBossReward, hitClassBoss } from "@/lib/student/class-boss";
import { classPaused, maySeeStudent } from "@/lib/student/auth";
import { lessonRecap } from "@/lib/lesson";
import { getApprovedLesson, playedBy } from "@/lib/teacher/lessons";

// a teaching turn holds the connection open while Claude thinks (up to the 30s AI timeout, and slower under load).
// Vercel's default function limit can be as low as 10s, which would cut a slow reply off — give it the Hobby max.
export const maxDuration = 60;

const Body = z.object({
  sessionId: z.string().min(1),
  message: z.string().trim().min(1).max(600),
  /** Most of the message was pasted in, not typed */
  pasted: z.boolean().optional(),
  /** Test mode (only honoured while developing): pasted answers may teach Gloam */
  test: z.boolean().optional(),
  /** a move inside a challenge: tap a notebook line, put the cards in order, stop Gloam, or skip it */
  action: z
    .discriminatedUnion("type", [
      z.object({ type: z.literal("explain") }),
      z.object({ type: z.literal("pick"), value: z.number().int().min(0).max(10) }),
      z.object({ type: z.literal("order"), value: z.array(z.number().int().min(0).max(10)).max(10) }),
      z.object({ type: z.literal("stop") }),
      z.object({ type: z.literal("skip") }),
    ])
    .optional(),
});

/**
 * One teaching turn. Streams newline-separated JSON events:
 *   {"type":"judged", ...}  as soon as we know what the student explained (candles react)
 *   {"type":"reply", ...}   when Gloam has finished talking
 *   {"type":"offline"}      the model isn't running
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return forbidden();
  // a whole class (30+ students) shares ONE school IP, and each may send up to the per-session cap (12/min) below,
  // so a legit classroom can total well over 240/min in a burst. The real per-student guard is `turn-session`
  // below, and the daily AI allowance caps actual token cost — so this per-IP line is just a flood backstop and
  // must sit far above any real classroom. 3000/min tolerates ~40 active students; a single flooder is still caught.
  if (!limit(`turn:${clientIp(request)}`, 3000, 60 * 1000)) return tooMany();
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "That message didn't come through right. Try sending it again." }, { status: 400 });
  }
  const session = await getSession(parsed.data.sessionId);
  if (session && !limit(`turn-session:${session.id}`, 12, 60 * 1000)) return tooMany();
  if (!session || !(await maySeeStudent(session.studentId))) {
    return Response.json({ error: "This session ended. Refresh the page to start a new one." }, { status: 404 });
  }

  // the teacher paused the class: Gloam sleeps (the message isn't lost; the student sends it again later)
  if (await classPaused(session.studentId)) return Response.json({ error: "Your teacher paused the class." }, { status: 423 });

  const approved = await getApprovedLesson(session.lessonId);
  const lesson = approved && await playedBy(approved, session.studentId);
  if (!lesson) {
    return Response.json({ error: "This lesson isn't available right now. Ask your teacher to check it's approved." }, { status: 404 });
  }
  const encoder = new TextEncoder();

  // COMPLIANCE (lib/policy/ai-age.ts): under-13 age styles are never TAUGHT by a live model (the teaching is
  // deterministic in localTurn; the one AI call it makes is a protective safety-only scan) — generative AI in
  // schools is limited to ~13+. These classes run the PRE-GENERATED engine (lib/companion/local-turn.ts): the
  // teacher generated + approved every concept, belief and line offline; the turn is judged + spoken by plain code,
  // so NOTHING goes to Claude. No AI allowance is spent (there's no AI cost), so a young kid can keep playing.
  // CODING-CENTRE (default-safe): a signed-in centre NINJA reaches live Gloam only with recorded consent; without
  // it (the default) they get the scripted engine. Guests/practice + school students fall through to the age-style
  // gate above, unchanged. (lib/policy/ninja-ai.ts — closes the gap where a senior-style coding lesson would hand
  // an under-13 ninja live AI regardless of age/consent. See CODING-CENTRE.md BUILD 1.)
  const ninjaGate = await ninjaLiveAIAllowed(session.studentId, session.classId);
  const liveAllowed = ninjaGate === null ? liveAIAllowedForStyle(lesson.ageStyle) : ninjaGate;
  if (!liveAllowed) {
    const history = session.messages.flatMap((m) => (m.from === "student" || m.from === "gloam" ? [{ from: m.from, text: m.text, about: m.about }] : []));
    const out = await localTurn({ lesson, understanding: session.understanding, history, message: parsed.data.message, pasted: parsed.data.pasted, seed: seedFrom(session.id, session.messages.length) });
    const saved = await recordTurn({
      sessionId: session.id,
      studentText: parsed.data.message,
      reply: out.reply,
      emotion: out.emotion,
      about: out.about,
      ...(out.followUp ? { followUp: out.followUp } : {}),
      before: session.understanding,
      after: out.understanding,
      judged: out.judged,
      finished: out.finished,
    });
    // the pre-generated safety code can still flag danger / unkindness — tell the teacher, same as the AI path
    if (out.concern && session.classId) await recordConcern(session.classId, session.studentId, session.id, parsed.data.message);
    else if (out.unkind && session.classId) await recordFlag(session.classId, session.studentId, session.id, parsed.data.message);
    const event = {
      type: "reply",
      reply: out.reply,
      source: out.source,
      ...(out.concern ? { concern: true } : {}),
      emotion: out.emotion,
      understanding: out.understanding,
      improved: out.improved,
      clicked: out.clicked,
      finished: out.finished,
      ...(out.miss ? { miss: true } : {}),
      ...(out.impactKind ? { impactKind: out.impactKind } : {}),
      ...(out.followUp ? { followUp: out.followUp.text } : {}),
      checkpoints: saved.checkpoints,
      gloam: saved.after,
      levelUp: saved.after.level > saved.before.level,
      ...(out.finished ? { recap: lessonRecap(lesson), feats: await featsOf(session.id) } : {}),
    };
    return new Response(`${JSON.stringify(event)}\n`, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
  }

  // today's use of Gloam's brain is used up (lib/ai/allowance.ts): Gloam falls asleep, in character, and nothing goes to Claude
  if (!(await mayTeach(session.studentId))) {
    const style = getAgeStyle(lesson.ageStyle, lesson.language);
    const said = session.messages.filter((m) => m.from === "gloam").map((m) => m.text);
    const reply = voice(pickLine(style.lines.tired, { topic: lesson.topic, question: "" }, said.slice(-6)), style);
    const event = { type: "reply", reply, source: "tired", emotion: "sheepish", understanding: session.understanding, improved: [], clicked: [], finished: false, checkpoints: session.checkpoints, gloam: session.gloam, levelUp: false };
    return new Response(`${JSON.stringify(event)}\n`, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
  }

  // the game layer, unless the teacher switched it off for this class
  const game = await gameOn(session.classId);
  const rival = game ? await rivalOf(session.studentId) : null;
  // THE MOAT: ideas this student taught Gloam in earlier lessons, so it can bring a real one back mid-lesson.
  // Drop any that share a name with a CURRENT concept — that's the same idea being taught now, not a callback.
  const currentNames = new Set(lesson.concepts.map((c) => c.name.toLowerCase().trim()));
  // the memory moat: attach the student's OWN words (decrypted from the encrypted store) to each past idea, so a
  // recall quotes what THEY actually said in an earlier lesson, not the canned recap
  const taughtWords = new Map((await memoriesOf(session.studentId)).map((m) => [m.concept.toLowerCase().trim(), m.words]));
  const memory = (await crossLessonMemory(session.studentId, session.lessonId))
    .filter((m) => !currentNames.has(m.concept.toLowerCase().trim()))
    .map((m) => ({ ...m, words: taughtWords.get(m.concept.toLowerCase().trim()) || undefined }));
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: object) => controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      try {
        // while other students' Gloams are thinking, this one hears its place in line (and says so, in character)
        const out = await hearingLine((ahead) => send({ type: "queued", ahead }), () =>
          playTurn(
          {
            lesson,
            understanding: session.understanding,
            // (Gloam's brain reads the student and Gloam; the rival's and the Muddle's lines are hand-written)
            history: session.messages.flatMap((m) => (m.from === "student" || m.from === "gloam" ? [{ from: m.from, text: m.text, about: m.about }] : [])),
            message: parsed.data.message,
            pasted: parsed.data.pasted,
            allowCopied: parsed.data.test === true && process.env.NODE_ENV !== "production",
            play: session.play,
            action: parsed.data.action,
            gameOn: game,
            rival,
            memory,
            sessionId: session.id,
            priorLight: session.gloam.light,
          },
          { onJudged: (e) => send({ type: "judged", ...e }) },
          ),
        );

        // CODING-CENTRE output safety (compliance — see CODING-CENTRE.md BUILD 1): for a CENTRE ninja on live Gloam,
        // check Gloam's REPLY before it's recorded or shown. Only centre ninjas (ninjaGate === true); school/guest
        // are null, so their path is byte-for-byte unchanged. Default-safe: a flagged reply becomes a gentle
        // on-lesson redirect and the sensei is flagged. (The reply is buffered here, not token-streamed, so this is
        // a clean pre-show check.)
        if (ninjaGate === true && out.source !== "offline" && out.reply) {
          const replyKind = await moderate(out.reply);
          if (replyKind && replyKind !== "ok" && replyKind !== "offline") {
            const safeStyle = getAgeStyle(lesson.ageStyle, lesson.language);
            out.reply = voice(pickLine(safeStyle.lines.blocked, { topic: lesson.topic, question: "" }, [], seedFrom(session.id, session.messages.length)), safeStyle);
            out.followUp = undefined;
            if (session.classId) await recordFlag(session.classId, session.studentId, session.id, out.reply);
          }
        }

        if (out.source === "offline") {
          send({ type: "offline" });
        } else {
          const saved = await recordTurn({
            sessionId: session.id,
            studentText: parsed.data.message,
            reply: out.reply,
            emotion: out.emotion,
            about: out.about,
            followUp: out.followUp,
            ...(out.game ? { lines: transcriptOf(out) } : {}),
            play: out.play,
            fireflies: out.fireflies,
            resolved: out.resolved,
            before: session.understanding,
            after: out.understanding,
            judged: out.judged,
            finished: out.finished,
          });
          if (out.rival) await rememberRival(session.studentId, out.rival);
          // Gloam remembers the last idea this student fully taught it (a lesson concept NAME only, never anything
          // personal), so it can greet them about it next time
          if (out.clicked.length) {
            const name = lesson.concepts.find((c) => c.id === out.clicked[out.clicked.length - 1])?.name;
            if (name) await rememberLastConcept(session.studentId, name);
          }
          // the student may be in danger: tell their teacher right away (the lesson already stopped)
          if (out.concern && session.classId) await recordConcern(session.classId, session.studentId, session.id, parsed.data.message);
          // unkind about a classmate: a low-priority flag for the teacher (separate from the urgent safety alert)
          else if (out.unkind && session.classId) await recordFlag(session.classId, session.studentId, session.id, parsed.data.message);
          // the whole-class boss on the projector (if the teacher started one): this turn's teaching hits it
          const classBoss = game && session.classId ? await hitClassBoss(session.classId, session.studentId, hitsFromTurn(out.improved, out.game?.event)) : null;
          const reward = game && session.classId ? await claimClassBossReward(session.studentId) : 0;
          // moths: what THIS turn accomplished draws night-moths to the lantern (private to this student, never shared)
          const before = session.understanding;
          const caught = await catchMoths(session.studentId, {
            firstEverClear: session.gloam.light === 0 && out.judged.some((j) => j.quality === "clear"),
            cracked: lesson.concepts.some((c) => (before[c.id] ?? 0) === 0 && (out.understanding[c.id] ?? 0) >= 1),
            clearFirstTry: out.judged.some((j) => j.quality === "clear" && (before[j.id] ?? 0) === 0),
            hardWon: out.resolved?.outcome === "won" && (out.resolved?.tries ?? 0) >= 2,
            lessonFinished: out.finished,
            flawless: out.finished && !out.play?.slipped,
            rivalBeaten: out.resolved?.kind === "rival" && out.resolved.outcome === "won",
            bossBeaten: out.resolved?.kind === "boss" && out.resolved.outcome === "won",
          });
          // the Long Night keepsakes: an idea just mastered CLEARLY (out.forged) forges a permanent brass charm
          if (out.forged?.length) {
            const won: WonHow = out.resolved?.kind === "boss" ? "boss" : out.resolved?.kind === "rival" ? "rival" : (out.resolved?.tries ?? 0) >= 2 ? "hard" : "clear";
            const forged = out.forged.flatMap((id) => {
              const c = lesson.concepts.find((x) => x.id === id);
              return c ? [{ id, concept: c.name, seed: keepsakeSeed(id) }] : [];
            });
            await forgeKeepsakes(session.studentId, forged.map((f) => ({ concept: f.concept, seed: f.seed, won })));
            // the memory moat: capture the student's OWN WORDS (this turn's explanation is what made it click),
            // encrypted at rest. This is what lets Gloam later recall the specific thing THIS student taught it.
            await rememberIdeas(
              session.studentId,
              forged.map((f) => ({ conceptId: f.id, concept: f.concept, words: parsed.data.message, lesson: lesson.topic, how: won, seed: f.seed })),
            );
          }
          send({
            type: "reply",
            reply: out.reply,
            // where the words came from (the AI, a hand-written line, busy mode); the load test counts these
            source: out.source,
            // a care/safety turn (danger/self-harm/abuse/bullying): the valley goes dark and cold, Gloam's
            // lantern dims and it looks scared — so the student plainly feels this is not the lesson any more
            ...(out.concern ? { concern: true } : {}),
            emotion: out.emotion,
            understanding: out.understanding,
            improved: out.improved,
            clicked: out.clicked,
            finished: out.finished,
            // a genuine on-topic try that moved no candle: the browser plays Gloam's gentle "not quite" slump
            ...(out.miss ? { miss: true } : {}),
            // how this turn's flare feels (crack = broke a wrong idea, edge, nudge): drives the world + rig reaction
            ...(out.impactKind ? { impactKind: out.impactKind } : {}),
            // the next question, straight after a candle lights
            ...(out.followUp ? { followUp: out.followUp.text } : {}),
            // THE MOAT: Gloam just brought back an idea they taught it in an earlier lesson — send its name AND
            // the brass charm it forged, so the browser can glow their ACTUAL keepsake and show the tie
            ...(out.recalled ? { recalled: out.recalled, recalledSeed: memory.find((m) => m.concept === out.recalled)?.seed ?? 0 } : {}),
            // the game layer: the challenge or boss fight as the browser may see it, and who said what
            ...(out.game ? { game: out.game } : {}),
            fireflies: out.fireflies + reward,
            // (null: no fight going any more, e.g. the teacher ended it or the class won it a while ago)
            ...(game && session.classId ? { classBoss: classBoss || reward ? { ...(classBoss ?? { left: 0, beaten: true, on: false, hit: false }), reward } : null } : {}),
            // moths drawn in this turn (for the "a moth found you" reveal); the full board lives on /me
            ...(caught.length ? { caught } : {}),
            checkpoints: saved.checkpoints,
            gloam: saved.after,
            levelUp: saved.after.level > saved.before.level,
            ...(out.finished ? { recap: lessonRecap(lesson), feats: await featsOf(session.id) } : {}),
          });
        }
      } catch (err) {
        // only what KIND of error: an AI error can quote what the student wrote, and logs never hold students' words
        console.error("[companion] turn failed:", err instanceof Error ? err.name : typeof err);
        send({ type: "offline" });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
