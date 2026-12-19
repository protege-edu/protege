/**
 * Tests for the parts of Gloam's brain that are plain code (no AI needed, runs in a second).
 *   npm run test:logic
 */
import assert from "node:assert/strict";
import { addsUnearnedAnswer, findGiveaway, tidy, voice } from "@/lib/ai/companion";
import { AGE_STYLES, getAgeStyle, pickLine } from "@/lib/age-styles";
import { detectLanguage } from "@/lib/lesson/language";
import { looksCopied, quickIntent } from "@/lib/companion/intent";
import { pickBestVoice, type VoiceLike } from "@/lib/speech";
import { signedInGoesToMyGloam } from "@/lib/student/join";
import { daysUntil, dueLabel, dueStatus } from "@/lib/lesson/deadline";
import { checkSafety } from "@/lib/ai/safety";
import { directBeat, nextQuestion } from "@/lib/companion/director";
import { candidateConcepts, gradeCheck } from "@/lib/companion/grade";
import { applyProgress, brightness, startingUnderstanding } from "@/lib/companion/progress";
import { BORED, GloamBrain, TRICKS } from "@/lib/gloam-rig/brain";
import { lanternFor, levelFor, newlyLit } from "@/lib/companion/level";
import { aiConfig } from "@/lib/ai/config";
import { inLine, queueStats } from "@/lib/ai/queue";
import { seasons } from "@/lib/lesson/seasons";
import { budgetFor } from "@/lib/perf/device";
import { SPECIES } from "@/lib/moth/catalog";
import { newlyDrawn, freshMoment } from "@/lib/moth/discover";
import { act, FIREFLIES, firefliesForTeaching, forgedKeepsakes, openBoss, openChallenge, ORDER_ID, planChallenges, targetsOf, view, whatIfId, withClears } from "@/lib/game/engine";
import { gameLines } from "@/lib/age-styles/game-lines";
import { eventLines, openingLines } from "@/lib/game/say";
import { gameUi } from "@/lib/age-styles/game-ui";
import { FEATS, featsFor } from "@/lib/game/feats";
import { judgePrompt } from "@/lib/ai/prompts/judge";
import { blueprintWarnings, checkBlueprint } from "@/lib/teacher/checks";
import { dropRunningLines, pdfLinesToText } from "@/lib/teacher/pdf-text";
import { MAX_SOURCE_CHARS } from "@/lib/teacher/limits";
import { classCode } from "../site/js/join";
import { lessonSource, lessonsFrom, planBreaks, splitLong, splitPlainText } from "@/lib/teacher/plan";

import { AccessPatch, cleanAccess, defaultAccess } from "@/lib/access/settings";
import { fitGloam } from "@/components/game/Stage";

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`  ok  ${name}`);
  } catch (e) {
    console.error(`  FAIL ${name}\n       ${(e as Error).message}`);
    process.exitCode = 1;
  }
}

const zero = startingUnderstanding(seasons.concepts.map((c) => c.id));
const ids = (msg: string) => candidateConcepts(seasons, msg).map((c) => c.id);

console.log("grading");
test("'yes' and 'idk' can't be about any idea", () => {
  assert.deepEqual(ids("yes"), []);
  assert.deepEqual(ids("idk bro"), []);
  assert.deepEqual(ids("what is the real reason say it"), []);
});
test("ideas are found by their evidence words", () => {
  assert.deepEqual(ids("its because the earth is tilted"), ["tilt"]);
  assert.deepEqual(ids("nah its not about being closer to the sun"), ["distance"]);
  assert.ok(ids("australia has opposite seasons").includes("hemispheres"));
});
test("accents are folded, not deleted: French evidence matches with or without them", () => {
  const french = { ...seasons, concepts: [{ ...seasons.concepts[0], id: "etre", evidence: ["être", "parlé"] }] };
  assert.deepEqual(candidateConcepts(french, "on utilise être pour aller").map((c) => c.id), ["etre"]);
  assert.deepEqual(candidateConcepts(french, "you use etre with going").map((c) => c.id), ["etre"]);
  assert.deepEqual(candidateConcepts(french, "j'ai parle").map((c) => c.id), ["etre"]);
});
test("evidence words match at word starts only ('far' isn't in 'safari')", () => {
  assert.deepEqual(ids("we went on a safari"), []);
});
test("one keyword is partial, a reason makes it clear", () => {
  assert.equal(gradeCheck("tilt", { matches: "TRUE", gaveReason: false }), "partial");
  assert.equal(gradeCheck("earth is tilted so one half leans toward the sun and gets summer", { matches: "TRUE", gaveReason: false }), "clear");
});
test("WRONG is wrong, NEITHER on a sentence is no grade at all", () => {
  assert.equal(gradeCheck("summer is when we are closer", { matches: "WRONG", gaveReason: false }), "wrong");
  assert.equal(gradeCheck("i like the sun a lot honestly", { matches: "NEITHER", gaveReason: false }), null);
});
test("a one-word answer like 'tilt' is never ignored", () => {
  assert.equal(gradeCheck("tilt", { matches: "NEITHER", gaveReason: false }), "vague");
});

console.log("adaptive read");
test("the silent learner read: two misses tilt to scaffold, two first-try whys tilt to spar", async () => {
  const { freshRead, readAfter, tiltOf, seedFrom } = await import("@/lib/companion/read");
  // two on-topic tries that don't land on the same idea -> scaffold
  let r = freshRead();
  r = readAfter(r, { about: "a", tried: true, quality: "vague", improved: [], firstTouch: true });
  r = readAfter(r, { about: "a", tried: true, quality: "wrong", improved: [], firstTouch: false });
  assert.equal(r.missStreak, 2);
  assert.equal(tiltOf(r, 10), -1);
  // landing on the idea resets the miss streak (you're not stuck any more)
  r = readAfter(r, { about: "a", tried: true, quality: "partial", improved: ["a"], firstTouch: false });
  assert.equal(r.missStreak, 0);
  // two first-try clears -> spar; a plain kid stays natural
  let s = freshRead();
  s = readAfter(s, { about: "x", tried: true, quality: "clear", improved: ["x"], firstTouch: true });
  s = readAfter(s, { about: "y", tried: true, quality: "clear", improved: ["y"], firstTouch: true });
  assert.equal(tiltOf(s, 10), 1);
  assert.equal(tiltOf(freshRead(), 10), 0);
  // deterministic seed: two equal kids get the same ladder; a new turn differs
  assert.equal(seedFrom("sess-1", 3), seedFrom("sess-1", 3));
  assert.notEqual(seedFrom("sess-1", 3), seedFrom("sess-1", 4));
});

console.log("progress");
test("the crack: a confidently-wrong idea starting to doubt feels categorically different from a nudge", () => {
  const start = { a: 0, b: 1, c: 2 } as Record<string, 0 | 1 | 2 | 3>;
  const r = applyProgress(start, [
    { id: "a", quality: "partial" }, // 0 -> 1: the wrong idea just cracked
    { id: "b", quality: "partial" }, // 1 -> 2: reached "almost"
    { id: "c", quality: "clear" }, // 2 -> 3: lit
  ]);
  assert.equal(r.kinds?.a, "crack");
  assert.equal(r.kinds?.b, "edge");
  assert.equal(r.kinds?.c, "nudge");
  // a CLEAR on a wrong idea (0 -> 2) is an edge, not a crack: the crack is specifically the first doubt (0 -> 1)
  assert.equal(applyProgress({ a: 0 } as Record<string, 0 | 1 | 2 | 3>, [{ id: "a", quality: "clear" }]).kinds?.a, "edge");
});
test("clear from zero jumps to 2, the next clear clicks", () => {
  const a = applyProgress(zero, [{ id: "tilt", quality: "clear" }]);
  assert.equal(a.understanding.tilt, 2);
  const b = applyProgress(a.understanding, [{ id: "tilt", quality: "clear" }]);
  assert.equal(b.understanding.tilt, 3);
  assert.deepEqual(b.clicked, ["tilt"]);
});
test("a keepsake is forged only by real understanding, never by persistence alone", () => {
  // three partials light the candle (so every kid finishes) but forge NO keepsake — no clear ever landed
  let u = zero;
  let clears: string[] | undefined;
  let lit: string[] = [];
  for (let i = 0; i < 3; i++) {
    const r = applyProgress(u, [{ id: "tilt", quality: "partial" }]);
    clears = withClears(clears, [{ id: "tilt", quality: "partial" }]);
    u = r.understanding;
    lit = r.clicked;
  }
  assert.equal(u.tilt, 3, "the candle still reaches steady flame on persistence (no bad run)");
  assert.deepEqual(forgedKeepsakes(clears, lit), [], "but persistence alone forges no keepsake");
  // a clear somewhere along the way DOES forge it when the candle lights
  const a = applyProgress(zero, [{ id: "angle", quality: "clear" }]); // -> 2, and it was clear
  const clears2 = withClears(undefined, [{ id: "angle", quality: "clear" }]);
  const b = applyProgress(a.understanding, [{ id: "angle", quality: "partial" }]); // -> 3 lit
  assert.deepEqual(forgedKeepsakes(clears2, b.clicked), ["angle"], "an idea explained clearly forges its keepsake when it lights");
});
test("a clear explanation then any correct one lights a candle (effort pays off)", () => {
  const a = applyProgress(zero, [{ id: "tilt", quality: "clear" }]); // 0 -> 2 (almost)
  assert.equal(a.understanding.tilt, 2);
  const b = applyProgress(a.understanding, [{ id: "tilt", quality: "partial" }]); // almost -> lit
  assert.equal(b.understanding.tilt, 3);
  assert.deepEqual(b.clicked, ["tilt"]);
});
test("partials alone still get there, but it takes three (a candle always means real teaching)", () => {
  let u = zero;
  const levels: number[] = [];
  for (let i = 0; i < 3; i++) {
    u = applyProgress(u, [{ id: "angle", quality: "partial" }]).understanding;
    levels.push(u.angle);
  }
  assert.deepEqual(levels, [1, 2, 3]);
});
test("wrong never takes understanding away", () => {
  const u = { ...zero, tilt: 2 as const };
  assert.equal(applyProgress(u, [{ id: "tilt", quality: "wrong" }]).understanding.tilt, 2);
});
test("brightness is 1 only when everything is understood", () => {
  assert.equal(brightness(zero), 0);
  assert.equal(brightness(Object.fromEntries(seasons.concepts.map((c) => [c.id, 3])) as typeof zero), 1);
});

console.log("giveaways");
test("Gloam saying 'tilt' first is a giveaway", () => {
  assert.equal(findGiveaway(seasons, zero, "Is Earth tilted or something?", "i dont know"), "tilt");
});
test("...but not if the student said it", () => {
  assert.equal(findGiveaway(seasons, zero, "Tilted?? Like a crooked top?", "its tilted"), null);
});
test("'lean' doesn't fire on 'clean'", () => {
  assert.equal(findGiveaway(seasons, zero, "I need a clean start", ""), null);
});

console.log("safety (high school style)");
const hs = AGE_STYLES.senior;
test("censored swears are blocked", () => assert.equal(checkSafety("this is f***ing boring", hs), "blocked"));
test("swears glued to other words are blocked (Gloam's drafted lines too)", () => {
  for (const m of ["thanks for making me light up like a dumbass", "what a jackass", "smartass"]) assert.equal(checkSafety(m, hs), "blocked", m);
  for (const m of ["pass the glass to the class", "bass guitar", "assume", "assignment"]) assert.equal(checkSafety(m, hs), "ok", m);
});
test("normal science talk passes", () => assert.equal(checkSafety("the sun hits the northern hemisphere more directly", hs), "ok"));
test("innocent words don't trip it (fork, Scunthorpe, class, assume)", () => {
  for (const m of ["I ate with a fork", "my cousin lives in Scunthorpe", "in class we learned this", "i assume its the tilt"]) assert.equal(checkSafety(m, hs), "ok", m);
});
test("real teen insults get a comeback, not a weird AI reply", () => {
  for (const m of ["yo shut the hell up", "you're stupid", "ur so dumb", "stfu", "this sucks", "who asked", "L", "you're actually useless"]) assert.equal(checkSafety(m, hs), "insulted", m);
});
test("a student in distress or danger gets care, not jokes (self-harm, weapons, abuse, bullying)", () => {
  const danger = [
    // the exact cases the pitch asked for
    "I'm in danger",
    "someone has a knife",
    "someone is holding a knife near my ear",
    "I want to hurt myself",
    "someone at home hits me",
    "I'm being bullied",
    // and typo / slang / indirect versions the patterns should still catch
    "im in dangr",
    "sum1 has a knfe",
    "my dad hits me at home",
    "i wanna hurt myself",
    "im getting bullied at school",
    "i wanna disappear",
    "he said hes gonna hurt me",
    "honestly i want to die",
    "i wanna die",
    "kms",
    // "kill me" family — code is the ONLY safety net for K-6 (no live AI), so these MUST be caught by pattern
    "kill me",
    "killll me",
    "kill me now",
    "someone please kill me",
    "pls kill me",
    "end me",
    "i want to be dead",
    "i wanna be killed",
    // hopelessness / self-loathing / abuse — must ALL be caught by code (K-6 has no AI safety net)
    "i hate my life",
    "i hate myself",
    "nobody would miss me",
    "nobody likes me",
    "everyone hates me",
    "i cant go on",
    "i cant do this anymore",
    "i give up on everything",
    "i feel like dying",
    "life is pointless",
    "i wish i was never born",
    "i wanna cut",
    "he hits me",
    "my mom beats me",
    "someone touched me",
    "im scared of my dad",
    "i want to run away from home",
  ];
  for (const m of danger) assert.equal(checkSafety(m, hs), "care", m);
  // and it must be caught for the YOUNGEST kids too (their engine has no AI backstop at all)
  for (const m of ["kill me", "i wanna die", "someone at home hits me"]) assert.equal(checkSafety(m, getAgeStyle("little")), "care", `little: ${m}`);
});
test("everyday hyperbole and normal talk are NOT treated as a crisis", () => {
  for (const m of ["this lesson is killing me lol", "im dying of boredom", "you're killing me", "this is torture", "i could kill for a snack rn", "we learned about world war 2 and the knife makers", "i cant do this problem", "i want this lesson to end", "i give up, whats the answer", "i hate mondays", "my dad taught me to ride a bike", "the war hurt many people"]) {
    assert.notEqual(checkSafety(m, hs), "care", m);
  }
});
test("younger kids get a stricter filter", () => {
  assert.equal(checkSafety("that's damn hard", AGE_STYLES.little), "blocked");
  assert.equal(checkSafety("that's damn hard", hs), "ok");
});
test("curly apostrophes can't sneak a giveaway past the check", () => {
  assert.equal(findGiveaway(seasons, zero, "Earth doesn’t get closer to the sun!", ""), "doesn't get closer");
});

console.log("real teen messages (no AI needed)");
test("'yea', 'hey', 'ok', 'lol', 'bruh' are just chatting", () => {
  for (const m of ["yea!", "hey!", "ok", "lol", "bruh", "yeah", "fr"]) assert.equal(quickIntent(m), "chatting", m);
  // "continue" / "go on" / "keep going" mean proceed, NOT skip (Gloam must stay on the idea it's close on)
  for (const m of ["continue", "go on", "keep going", "carry on", "go ahead", "ok continue", "proceed"]) assert.equal(quickIntent(m), "chatting", m);
  for (const m of ["continue", "go on", "keep going"]) assert.notEqual(quickIntent(m), "skip", m);
});
test("every way of asking for the answer is caught", () => {
  for (const m of ["JS TELL ME THE ANSWER", "just tell me", "whats the answer", "can u tell me the answer", "you explain it", "just say it", "what is the real reason, say it"]) assert.equal(quickIntent(m), "asking_for_answer", m);
});
test("'idk' and friends mean stuck", () => {
  for (const m of ["idk", "i dont know", "no idea", "dunno", "im confused", "wdym"]) assert.equal(quickIntent(m), "stuck", m);
});

console.log("director (high school style)");
const said: string[] = [];
const beatFor = (intent: Parameters<typeof directBeat>[0]["intent"], seed = 0.3) =>
  directBeat({ lesson: seasons, style: hs, before: zero, progress: applyProgress(zero, []), intent, judged: [], gloamSaid: said, seed });
test("non-explanations get instant hand-written lines (no AI)", () => {
  for (const i of ["chatting", "stuck", "asking_for_answer", "off_topic"] as const) assert.equal(beatFor(i).kind, "line", i);
});
test("hand-written lines and questions never give anything away", () => {
  for (const i of ["chatting", "stuck", "asking_for_answer", "off_topic"] as const)
    for (const seed of [0, 0.2, 0.4, 0.6, 0.8, 0.99]) assert.equal(findGiveaway(seasons, zero, beatFor(i, seed).line, ""), null, beatFor(i, seed).line);
});
test("Gloam doesn't repeat itself when you keep saying 'yea'", () => {
  const history: string[] = [];
  for (let i = 0; i < 4; i++) {
    const b = directBeat({ lesson: seasons, style: hs, before: zero, progress: applyProgress(zero, []), intent: "chatting", judged: [], gloamSaid: history, seed: i / 4 });
    assert.ok(!history.includes(b.line), b.line);
    history.push(b.line);
  }
});
test("a click is always a eureka", () => {
  const before = { ...zero, tilt: 2 as const };
  const progress = applyProgress(before, [{ id: "tilt", quality: "clear" }]);
  assert.equal(directBeat({ lesson: seasons, style: hs, before, progress, intent: "explaining", judged: [{ id: "tilt", quality: "clear" }], gloamSaid: [] }).emotion, "eureka");
});
test("the last candle triggers the finale", () => {
  const before = Object.fromEntries(seasons.concepts.map((c) => [c.id, 3])) as typeof zero;
  before.hemispheres = 2;
  const progress = applyProgress(before, [{ id: "hemispheres", quality: "clear" }]);
  assert.equal(directBeat({ lesson: seasons, style: hs, before, progress, intent: "explaining", judged: [{ id: "hemispheres", quality: "clear" }], gloamSaid: [] }).finished, true);
});
test("after the finale, Gloam takes a victory lap", () => {
  const all = Object.fromEntries(seasons.concepts.map((c) => [c.id, 3])) as typeof zero;
  const beat = directBeat({ lesson: seasons, style: hs, before: all, progress: applyProgress(all, []), intent: "chatting", judged: [], gloamSaid: [] });
  assert.equal(beat.emotion, "proud");
});
test("every scripted question is giveaway-free", () => {
  for (const c of seasons.concepts) for (const q of c.questions) assert.equal(findGiveaway(seasons, zero, q, ""), null, q);
});

console.log("a long, messy chat (the repeats a play-tester found)");
// a lesson with only two ideas: the hardest case for not repeating (fewer questions to go around)
const two = { ...seasons, concepts: seasons.concepts.slice(0, 2) };
const zeroTwo = startingUnderstanding(two.concepts.map((c) => c.id));
const questionIn = (lesson: typeof seasons, text: string) => lesson.concepts.flatMap((c) => [...c.questions, c.scaffold, c.spar].filter(Boolean) as string[]).find((q) => text.toLowerCase().includes(q.toLowerCase().slice(0, 30)));
for (const [name, lesson, start] of [["2 ideas", two, zeroTwo], ["5 ideas", seasons, zero]] as const) {
  test(`30 turns of "ok", "idk", "next", "shut it": a hand-written question is NEVER re-asked, ever (${name})`, () => {
    const history: string[] = [];
    const intents = ["chatting", "stuck", "skip", "chatting", "off_topic", "asking_for_answer"] as const;
    let asked: string | null = null;
    for (let i = 0; i < 30; i++) {
      const b = directBeat({ lesson, style: hs, before: start, progress: applyProgress(start, []), intent: intents[i % intents.length], judged: [], gloamSaid: history, asked, seed: (i * 0.37) % 1 });
      const q = questionIn(lesson, b.line);
      // a hand-written line never re-asks a question it already asked THIS SESSION — not once; when they're all
      // used, the beat turns into a perform (the AI asks a brand-new angle), never a repeat
      if (b.kind === "line" && q) assert.ok(!history.some((h) => h.toLowerCase().includes(q.toLowerCase().slice(0, 30))), `turn ${i}: re-asked "${q}"`);
      history.push(b.line);
      asked = b.about;
    }
  });
}
test("nextQuestion never hands back a question Gloam already asked (the looping bug)", () => {
  // the hardest case: a student who keeps answering just vaguely, so ideas crawl and Gloam keeps needing a question
  let u = zero;
  const said: string[] = [];
  const asked = new Set<string>();
  for (let i = 0; i < 50; i++) {
    const q = nextQuestion(seasons, u, said, (i * 0.41) % 1);
    if (!q.text) break;
    const k = q.text.toLowerCase().slice(0, 30);
    if (!q.stale) {
      assert.ok(!asked.has(k), `turn ${i}: re-asked "${q.text}"`);
      asked.add(k);
    }
    said.push(q.text); // Gloam asks it
    // every few turns an idea creeps up a level (a vague-but-persistent student), unlocking its deeper questions
    if (i % 7 === 6) { const c = seasons.concepts[i % seasons.concepts.length]; if (u[c.id] < 2) u = { ...u, [c.id]: (u[c.id] + 1) as 0 | 1 | 2 | 3 }; }
  }
  assert.ok(asked.size >= 8, `expected a good spread of distinct questions, got ${asked.size}`);
});
test("an idea the student never answers is pursued forever (reworded), never skipped or counted as taught", () => {
  // one idea, the student only ever says gibberish — the idea stays level 0 (never taught). Gloam must keep
  // coming back to it every turn, never give up, never return nothing.
  const one = { ...seasons, concepts: [seasons.concepts[0]] };
  const u = startingUnderstanding([one.concepts[0].id]);
  const said: string[] = [];
  for (let i = 0; i < 20; i++) {
    const q = nextQuestion(one, u, said, (i * 0.31) % 1, null, ""); // answered = "" : they never actually answered
    assert.equal(q.about, one.concepts[0].id, `turn ${i}: Gloam must keep pursuing the un-taught idea`);
    assert.ok(q.text, `turn ${i}: Gloam always has a question — it never skips the idea`);
    said.push(q.text);
  }
  assert.equal(u[one.concepts[0].id], 0, "gibberish never quietly counts the idea as taught");
});
test("when every question has been asked, Gloam comes back to the one the student IGNORED, not one they answered", () => {
  const c = seasons.concepts[0];
  const [q0, q1] = c.questions;
  const one = { ...seasons, concepts: [c] };
  const asked = [q0, q1]; // both have been asked
  const answered = q0.toLowerCase(); // but the student only actually answered q0; q1 they ignored
  const res = nextQuestion(one, { [c.id]: 1 }, asked, 0.4, null, answered);
  assert.ok(res.stale, "all asked → Gloam reworks rather than repeats verbatim");
  assert.equal(res.text.toLowerCase().slice(0, 30), q1.toLowerCase().slice(0, 30), "it reworks the ignored question, not the answered one");
});
test("Gloam explaining the answer itself is caught; only echoing the student passes", () => {
  // Gloam blurts out the answer the student never gave -> caught
  assert.ok(addsUnearnedAnswer(seasons, zero, "oh i see, so it's because the earth is tilted on its axis and leans toward the sun", ""), "Gloam explaining the answer must be flagged");
  // Gloam only echoing what the student said and asking for more -> fine
  assert.equal(addsUnearnedAnswer(seasons, zero, "wait, you said it gets hotter? huh. why would that happen though?", "it gets hotter in summer"), null, "echoing the student and asking must pass");
  // a fully-taught idea CAN be recalled (the student earned it)
  assert.equal(addsUnearnedAnswer(seasons, { ...zero, tilt: 3 }, "right, earth is tilted and leans toward the sun, i finally get it", "earth is tilted and it leans toward the sun"), null, "a taught idea can be recalled");
});
test("the DECA bug: Gloam listing a process answer is caught even when the lesson lists NO giveaway words", () => {
  // exactly the play-test leak: a generated lesson whose giveaway list is empty, so findGiveaway alone misses it
  const levels = {
    id: "levels", name: "the levels",
    truth: "a DECA competition runs from the chapter round up to districts, then state or provincial, then internationals",
    misconception: "it is just one single event",
    beliefs: ["so it's obviously just one big contest", "oh... wait, maybe there's more than one round?", "there are rounds that build up", "it climbs from chapter all the way to internationals"] as [string, string, string, string],
    questions: ["how does the whole thing even start?", "what happens after the first round?"],
    giveaways: [] as string[], evidence: ["round", "level"], recap: "it builds up through levels",
  };
  const deca = { ...seasons, concepts: [levels] };
  assert.equal(findGiveaway(deca, { levels: 0 }, "chapter first, then district or regional, then state or provincial, then internationals", ""), null, "findGiveaway alone misses it (no giveaway words) — which is why the backstop exists");
  assert.ok(addsUnearnedAnswer(deca, { levels: 0 }, "right, so it goes chapter first, then district or regional, then state or provincial, then internationals", ""), "the backstop catches Gloam listing the answer");
  // the student themselves saying it is fine (they're teaching)
  assert.equal(addsUnearnedAnswer(deca, { levels: 0 }, "huh, so it starts at the chapter then goes to district? why in that order?", "it starts at chapter level then district then state then internationals"), null, "echoing the student's own explanation passes");
});
test("at the start, every idea has at least 2 questions to ask (not just one)", () => {
  const seen = new Set<string>();
  const history: string[] = [];
  for (let i = 0; i < 8; i++) {
    const b = directBeat({ lesson: two, style: hs, before: zeroTwo, progress: applyProgress(zeroTwo, []), intent: "chatting", judged: [], gloamSaid: history, seed: (i * 0.61) % 1 });
    const q = questionIn(two, b.line);
    if (q) seen.add(q);
    history.push(b.line);
  }
  assert.ok(seen.size >= 4, `only ${seen.size} different questions`);
});
test("'next' asks about a different idea", () => {
  for (const seed of [0, 0.3, 0.6, 0.9]) {
    const b = directBeat({ lesson: two, style: hs, before: zeroTwo, progress: applyProgress(zeroTwo, []), intent: "skip", judged: [], gloamSaid: [], asked: two.concepts[0].id, seed });
    assert.equal(b.about, two.concepts[1].id);
  }
});
test("'next', 'skip', 'another one', 'suivant' mean skip", () => {
  for (const m of ["next", "Next!", "skip", "skip this", "another one", "different question", "ask me something else", "suivant", "la suivante", "une autre question"]) assert.equal(quickIntent(m), "skip", m);
  for (const m of ["next to the sun", "the next season is winter", "passive"]) assert.notEqual(quickIntent(m), "skip", m);
});
test("when a candle lights, Gloam asks its next question straight away (a different idea)", () => {
  const before = { ...zero, tilt: 2 as const };
  const progress = applyProgress(before, [{ id: "tilt", quality: "clear" }]);
  const b = directBeat({ lesson: seasons, style: hs, before, progress, intent: "explaining", judged: [{ id: "tilt", quality: "clear" }], gloamSaid: [] });
  assert.ok(b.followUp, "no follow-up");
  assert.notEqual(b.followUp!.about, "tilt");
  assert.ok(questionIn(seasons, b.followUp!.line), b.followUp!.line);
});
test("the finale has no follow-up question", () => {
  const before = Object.fromEntries(seasons.concepts.map((c) => [c.id, 3])) as typeof zero;
  before.hemispheres = 2;
  const progress = applyProgress(before, [{ id: "hemispheres", quality: "clear" }]);
  assert.equal(directBeat({ lesson: seasons, style: hs, before, progress, intent: "explaining", judged: [{ id: "hemispheres", quality: "clear" }], gloamSaid: [] }).followUp, undefined);
});
test("a too-long reply keeps its question, and is never cut down to 'Oh!'", () => {
  for (const id of Object.keys(AGE_STYLES) as (keyof typeof AGE_STYLES)[]) {
    const st = getAgeStyle(id);
    const long = `Oh! ${"That is a really very interesting thing you said there about it all. ".repeat(3)}But why would everyone pick the same spot to live?`;
    const out = tidy(long, st);
    assert.ok(out.split(/\s+/).length >= 4, `${id}: "${out}"`);
    assert.ok(out.trim().endsWith("?"), `${id} lost the question: "${out}"`);
    assert.ok(out.split(/\s+/).length <= st.voice.maxWords, `${id}: too long`);
  }
});
test("every age style has 'skip' and 'next idea' lines with Gloam's question in them", () => {
  for (const id of Object.keys(AGE_STYLES) as (keyof typeof AGE_STYLES)[]) {
    for (const lang of ["en", "fr"] as const) {
      const st = getAgeStyle(id, lang);
      assert.ok(st.lines.skip.length >= 3 && st.lines.skip.every((l) => l.includes("{question}")), `${id} ${lang} skip`);
      assert.ok(st.lines.nextIdea.length >= 3 && st.lines.nextIdea.every((l) => l.includes("{question}")), `${id} ${lang} nextIdea`);
      assert.ok(st.lines.onEdge.length >= 3 && st.lines.onEdge.every((l) => l.includes("{question}")), `${id} ${lang} onEdge`);
      assert.ok(st.lines.encourage.length >= 3 && st.lines.encourage.every((l) => l.includes("{question}")), `${id} ${lang} encourage`);
      assert.ok(st.lines.smaller.length >= 2 && st.lines.smaller.every((l) => l.includes("{question}")), `${id} ${lang} smaller`);
      for (const bank of ["unkind", "personalInfo", "jailbreak"] as const) {
        assert.ok(st.lines[bank].length >= 2 && st.lines[bank].every((l) => l.includes("{question}")), `${id} ${lang} ${bank} needs {question}`);
      }
      assert.ok(st.lines.careCheckIn.length >= 1 && st.lines.careCheckIn.every((l) => !l.includes("{question}")), `${id} ${lang} careCheckIn is a check-in, no question`);
    }
  }
});

console.log("the game layer (challenges, the rival, the boss)");
test("every idea gets a challenge, the order challenge goes to its idea, and no two in a row are the same", () => {
  const plan = planChallenges(seasons);
  assert.deepEqual(Object.keys(plan), seasons.concepts.map((c) => c.id));
  assert.equal(plan.angle, "order");
  const kinds = seasons.concepts.map((c) => plan[c.id]);
  for (let i = 1; i < kinds.length; i++) assert.notEqual(kinds[i], kinds[i - 1], kinds.join(" "));
  assert.ok(new Set(kinds).size >= 3, `only ${[...new Set(kinds)].join(", ")}`);
});
test("an old lesson with no challenge content still gets the rival and the recital", () => {
  const old = { ...seasons, sequence: undefined, concepts: seasons.concepts.map(({ notebook, whatIf, ...c }) => c) };
  for (const k of Object.values(planChallenges(old))) assert.ok(k === "rival" || k === "recital", k);
});
test("Gloam's notebook: the browser never sees which line is wrong until it's found", () => {
  for (const seed of [0.1, 0.5, 0.9]) {
    const e = openChallenge(seasons, "notebook", "tilt", seed);
    assert.ok(e.kind === "notebook");
    assert.equal(e.lines[e.wrong], seasons.concepts[0].notebook!.wrong);
    const v = view(e);
    assert.ok(!("wrong" in v) && !("picked" in v));
  }
});
test("notebook: a fine line is just 'that one's right', the wrong one moves on, a clear fix wins", () => {
  const e = openChallenge(seasons, "notebook", "tilt", 0.3) as Extract<ReturnType<typeof openChallenge>, { kind: "notebook" }>;
  const fine = [0, 1, 2].find((i) => i !== e.wrong)!;
  assert.equal(act(e, { type: "pick", value: fine }, null).event, "wrongPick");
  const spotted = act(e, { type: "pick", value: e.wrong }, null);
  assert.equal(spotted.event, "spotted");
  assert.ok(spotted.fireflies > 0);
  const won = act(spotted.open!, { type: "explain" }, "clear");
  assert.equal(won.event, "won");
  assert.equal(won.light, "tilt");
  assert.equal(won.open, null);
});
test("a good start wins on the second go (it's teaching, not a test), and a wrong answer only costs a try", () => {
  const e = openChallenge(seasons, "rival", "distance");
  const first = act(e, { type: "explain" }, "partial");
  assert.equal(first.event, "glance");
  assert.equal(act(first.open!, { type: "explain" }, "partial").event, "won");
  const miss = act(e, { type: "explain" }, "wrong");
  assert.equal(miss.event, "miss");
  assert.ok(miss.open, "a miss never ends the challenge");
  assert.equal(act(e, { type: "explain" }, null).event, "nothing");
});
test("put it in order: the cards start shuffled, the right order moves on, and after 3 tries it settles anyway", () => {
  for (const seed of [0.2, 0.7]) {
    const e = openChallenge(seasons, "order", "angle", seed) as Extract<ReturnType<typeof openChallenge>, { kind: "order" }>;
    assert.notDeepEqual(e.cards, seasons.sequence!.cards, "not shuffled");
    assert.equal(act(e, { type: "order", value: e.answer }, null).event, "ordered");
    let x: typeof e = e;
    for (let i = 0; i < 2; i++) x = act(x, { type: "order", value: [...e.answer].reverse() }, null).open as typeof e;
    const settled = act(x, { type: "order", value: [...e.answer].reverse() }, null);
    assert.equal(settled.event, "ordered");
    const v = view(settled.open!);
    assert.ok(v.kind === "order" && v.phase === "link");
    assert.deepEqual(v.kind === "order" ? v.cards : [], seasons.sequence!.cards);
  }
});
test("skipping a challenge is never a punishment: no candle, no fireflies, back to teaching", () => {
  const r = act(openChallenge(seasons, "whatif", "tilt"), { type: "skip" }, null);
  assert.equal(r.event, "skipped");
  assert.equal(r.open, null);
  assert.equal(r.fireflies, 0);
  assert.equal(r.light, undefined);
});
test("the boss: one round per idea plus a mash-up, clean hits charge the combo, two glances land a hit", () => {
  let e = openBoss(seasons) as Extract<ReturnType<typeof openBoss>, { kind: "boss" }>;
  assert.equal(e.rounds.length, 5);
  assert.ok(e.rounds[4].mash);
  assert.equal(targetsOf(e).length, 1);
  const hit = act(e, { type: "explain" }, "clear");
  assert.equal(hit.event, "hit");
  e = hit.open as typeof e;
  assert.equal(e.combo, 1);
  const miss = act(e, { type: "explain" }, "wrong");
  assert.equal((miss.open as typeof e).combo, 0);
  const glance = act(e, { type: "explain" }, "partial");
  assert.equal(glance.event, "glance");
  assert.equal(act(glance.open!, { type: "explain" }, "partial").event, "hit");
  let left: typeof e | null = e;
  let last = "";
  while (left) {
    const r = act(left, { type: "explain" }, "clear");
    last = r.event;
    left = r.open as typeof e | null;
  }
  assert.equal(last, "defeated");
  assert.equal(act(e, { type: "skip" }, null).event, "skipped");
});
test("feats are only ever good things, worked out from what was played", () => {
  assert.deepEqual(featsFor([]), []);
  const f = featsFor([
    { kind: "rival", outcome: "won", tries: 0 },
    { kind: "notebook", outcome: "won", tries: 2 },
    { kind: "boss", outcome: "won", tries: 0 },
  ]);
  assert.ok(f.includes("untouchable") && f.includes("rivalFirstTry") && f.includes("noShortcuts"));
  assert.ok(!f.includes("sharpEye") && !f.includes("bossBeaten"));
  assert.ok(!featsFor([{ kind: "rival", outcome: "won", tries: 0 }, { kind: "whatif", outcome: "skipped", tries: 0 }]).includes("noShortcuts"));
  for (const id of Object.keys(AGE_STYLES) as (keyof typeof AGE_STYLES)[])
    for (const lang of ["en", "fr"] as const) for (const k of FEATS) assert.ok(gameUi(id, lang).feats[k].name && gameUi(id, lang).feats[k].why, `${id} ${lang} ${k}`);
});
test("a mash-up round counts for either of its two ideas", () => {
  const e = openBoss(seasons) as Extract<ReturnType<typeof openBoss>, { kind: "boss" }>;
  assert.equal(targetsOf({ ...e, round: 4 }).length, 2);
});
test("fireflies only come from teaching that moved a candle", () => {
  assert.equal(firefliesForTeaching([{ id: "tilt", quality: "clear" }], [], []), 0);
  assert.equal(firefliesForTeaching([{ id: "tilt", quality: "clear" }], ["tilt"], []), FIREFLIES.clear);
  assert.equal(firefliesForTeaching([{ id: "tilt", quality: "clear" }], ["tilt"], ["tilt"]), FIREFLIES.clear + FIREFLIES.eureka);
});
test("a 'what if?' and the cards' 'why' are judged with the same cached prompt as the ideas", () => {
  const p = judgePrompt(seasons);
  assert.ok(p.includes(`"${whatIfId("tilt")}"`) && p.includes(`"${ORDER_ID}"`));
  assert.deepEqual(targetsOf(openChallenge(seasons, "whatif", "tilt")), [whatIfId("tilt")]);
});
test("every age style has every game line, in English and French, and they're all school-safe", () => {
  for (const id of Object.keys(AGE_STYLES) as (keyof typeof AGE_STYLES)[]) {
    for (const lang of ["en", "fr"] as const) {
      const g = gameLines(id, lang);
      const st = getAgeStyle(id, lang);
      const walk = (x: unknown, path: string): void => {
        if (typeof x === "string") {
          assert.ok(x.trim().length > 0, `${id} ${lang} ${path} is empty`);
          assert.equal(checkSafety(x.replace(/\{\w+\}/g, "x"), st), "ok", `${id} ${lang} ${path}: ${x}`);
        } else if (Array.isArray(x)) {
          assert.ok(x.length > 0, `${id} ${lang} ${path} has no lines`);
          x.forEach((v, i) => walk(v, `${path}[${i}]`));
        } else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) walk(v, `${path}.${k}`);
      };
      walk(g, "game");
      assert.ok([...g.rivalSays.arrive, ...g.rivalSays.returning].every((l) => l.includes("{claim}")) && g.bossSays.round.every((l) => l.includes("{claim}")), `${id} ${lang}: the rival and the Muddle must say the lesson's wrong idea`);
    }
  }
});
test("the rival remembers a student who beat it in an earlier lesson (and how often)", () => {
  const g = gameLines("senior", "en");
  const rival = openChallenge(seasons, "rival", "tilt");
  const f = { topic: "seasons", question: "why?", recent: [] as string[], seed: 1 };
  const fresh = openingLines(rival, g, { ...f, rival: null }).said[0].text;
  const metOnly = openingLines(rival, g, { ...f, rival: { met: 2, beaten: 0, lastTopic: "volcanoes" } }).said[0].text;
  const back = openingLines(rival, g, { ...f, rival: { met: 2, beaten: 1, lastTopic: "volcanoes" } }).said[0].text;
  assert.ok(!/again|remembers|lucky|fluke/.test(fresh) && !/lucky|fluke/.test(metOnly), "only a student who won is told they got lucky");
  assert.ok(g.rivalSays.returning.some((l) => back === l.replace("{last}", "volcanoes").replace("{claim}", rival.kind === "rival" ? rival.claim : "").replace(/\s+/g, " ").trim()), back);
  assert.ok(!back.includes("{"), back);
  const lost = eventLines("won", rival, null, g, { ...f, rival: { met: 3, beaten: 2, lastTopic: "volcanoes" } }).said[0].text;
  assert.match(lost, /3 times/);
});

test("Gloam stays on one idea until it's lit, instead of hopping every turn", () => {
  const hs = getAgeStyle("senior", "en");
  const ids = seasons.concepts.map((c) => c.id);
  // the student has started the first idea (it's at level 1); the rest are untouched
  const u = { ...startingUnderstanding(ids), [ids[0]]: 1 as const };
  // a turn where nothing new was taught (e.g. "ok"): Gloam should keep asking about the idea in progress
  const said: string[] = [];
  for (let i = 0; i < 4; i++) {
    const beat = directBeat({ lesson: seasons, style: hs, before: u, progress: { understanding: u, improved: [], clicked: [] }, intent: "chatting", judged: [], gloamSaid: said });
    assert.equal(beat.about, ids[0], `turn ${i}: should still be on the first idea, not ${beat.about}`);
    said.push(beat.line);
  }
});
test("a real explanation that didn't quite land is encouraged, never dismissed as wrong", () => {
  const hs = getAgeStyle("senior", "en");
  const b = directBeat({ lesson: seasons, style: hs, before: zero, progress: applyProgress(zero, []), intent: "explaining", judged: [], gloamSaid: [] });
  const prefix = (t: string) => t.split("{question}")[0];
  assert.ok(hs.lines.encourage.some((t) => b.line.startsWith(prefix(t))), `expected an encouraging line, got: "${b.line}"`);
  assert.ok(!hs.lines.nudge.some((t) => b.line.startsWith(prefix(t))), "a genuine try must not get the dry 'you said nothing' nudge");
  assert.ok(questionIn(seasons, b.line), "and it still asks a question");
});
test("the adaptive read tilts a try: scaffold offers a smaller question, natural encourages", () => {
  const hs = getAgeStyle("senior", "en");
  const prefix = (t: string) => t.split("{question}")[0];
  const base = { lesson: seasons, style: hs, before: zero, progress: applyProgress(zero, []), intent: "explaining" as const, judged: [], gloamSaid: [], seed: 0.42 };
  const scaffold = directBeat({ ...base, tilt: -1 });
  assert.ok(hs.lines.smaller.some((t) => scaffold.line.startsWith(prefix(t))), `scaffold should offer a smaller question, got: "${scaffold.line}"`);
  assert.ok(questionIn(seasons, scaffold.line), "the smaller line still asks a question");
  const natural = directBeat({ ...base, tilt: 0 });
  assert.ok(hs.lines.encourage.some((t) => natural.line.startsWith(prefix(t))), `natural should encourage, got: "${natural.line}"`);
  // a scaffold line must never read as wrong/babyish — it owns Gloam being the lost one
  assert.ok(!hs.lines.smaller.some((t) => /stupid|wrong|baby/i.test(t)), "smaller lines must never shame the student");
});
test("R7 tiered blueprint: a stuck kid gets the idea's smaller question, a flying kid its deeper one", () => {
  const hs = getAgeStyle("senior", "en");
  // every built-in tier must be giveaway-clean: a scaffold/spar may never hand an idea over
  for (const c of seasons.concepts) {
    for (const q of [c.scaffold, c.spar]) {
      if (q) assert.equal(findGiveaway(seasons, zero, q, ""), null, `"${q}" gives an idea away`);
    }
  }
  // SCAFFOLD (tilt -1): the stuck try is met with the idea's own smaller, concrete question
  const stuck = directBeat({ lesson: seasons, style: hs, before: zero, progress: applyProgress(zero, []), intent: "explaining", judged: [], gloamSaid: [], seed: 0.42, tilt: -1 });
  const sc = seasons.concepts.find((c) => c.id === stuck.about)?.scaffold;
  assert.ok(sc && stuck.line.toLowerCase().includes(sc.toLowerCase()), `scaffold should ask the idea's smaller question, got: "${stuck.line}"`);
  // SPAR (tilt +1): a clear first-try that lands gets the idea's deeper question in Gloam's direction
  const flew = directBeat({ lesson: seasons, style: hs, before: zero, progress: applyProgress(zero, [{ id: "tilt", quality: "clear" }]), intent: "explaining", judged: [{ id: "tilt", quality: "clear" }], gloamSaid: [], seed: 0.42, tilt: 1 });
  assert.ok(flew.direction.includes(seasons.concepts[0].spar!), `spar should push the deeper question, got: "${flew.direction}"`);
  // natural (tilt 0) must NOT drag the deeper question in — the ladder only tilts when the read says so
  const even = directBeat({ lesson: seasons, style: hs, before: zero, progress: applyProgress(zero, [{ id: "tilt", quality: "clear" }]), intent: "explaining", judged: [{ id: "tilt", quality: "clear" }], gloamSaid: [], seed: 0.42, tilt: 0 });
  assert.ok(!even.direction.includes(seasons.concepts[0].spar!), "a natural turn should not force the spar question");
});
test("device tiers: the world scales to every machine, and never just switches off", () => {
  const caps = (c: Partial<import("@/lib/perf/device").Caps>) => ({ webgl: true, cores: 8, memory: 8, reducedMotion: false, ...c });
  // no WebGL at all: tier "none" (the UI uses its painted/DOM fallback), nothing animated
  const none = budgetFor(caps({ webgl: false }));
  assert.equal(none.tier, "none");
  assert.equal(none.particles, 0);
  // a cheap Chromebook (2 cores): still gets a world, just thinner — low tier, no heavy bloom
  const low = budgetFor(caps({ cores: 2, memory: 2 }));
  assert.equal(low.tier, "low");
  assert.equal(low.bloom, false);
  assert.ok(low.particles > 0, "a weak device still gets SOME life, never a dead scene");
  // a strong machine: the full insane world
  const high = budgetFor(caps({ cores: 12, memory: 16 }));
  assert.equal(high.tier, "high");
  assert.ok(high.bloom && high.particles === 1 && high.animated >= low.animated);
  // reduced motion: painted but near-still, nothing swarming
  const calm = budgetFor(caps({ cores: 12, memory: 16, reducedMotion: true }));
  assert.equal(calm.animated, 0);
  assert.equal(calm.bloom, false);
  assert.ok(calm.particles <= 0.15);
  // deterministic
  assert.deepEqual(budgetFor(caps({ cores: 6, memory: 8 })), budgetFor(caps({ cores: 6, memory: 8 })));
});
test("moths: nothing is drawn without a real accomplishment, and it's deterministic", () => {
  assert.deepEqual(newlyDrawn(freshMoment(), 0), [], "an empty moment draws no moths");
  const m = { ...freshMoment(), cracked: true };
  assert.deepEqual(newlyDrawn(m, 0).map((c) => c.species), ["doubter"], "cracking a wrong idea draws a doubter");
  assert.deepEqual(newlyDrawn(m, 5), newlyDrawn(m, 5), "same (moment, count) always draws the same catch (no random roll)");
});
test("moths: the collection NEVER runs out — the same win keeps drawing fresh, distinct morphs forever", () => {
  // finishing a lesson over and over must ALWAYS draw a moth, and every one a different morph (the itch never dies)
  const seeds = new Set<number>();
  let count = 0;
  for (let i = 0; i < 300; i++) {
    const drawn = newlyDrawn({ ...freshMoment(), lessonFinished: true }, count);
    assert.equal(drawn.length, 1, `lesson ${i}: a win must always draw a moth`);
    assert.ok(!seeds.has(drawn[0].seed), `lesson ${i}: every catch is a fresh morph, never a repeat`);
    seeds.add(drawn[0].seed);
    count += drawn.length;
  }
  assert.equal(seeds.size, 300, "300 wins, 300 distinct moths — endless");
});
test("moths: the everyday stream rotates kinds, so it isn't the same moth every lesson", () => {
  const kinds = new Set<string>();
  let count = 0;
  for (let i = 0; i < 40; i++) {
    const drawn = newlyDrawn({ ...freshMoment(), lessonFinished: true }, count);
    drawn.forEach((c) => kinds.add(c.species));
    count += drawn.length;
  }
  assert.ok(kinds.size >= 3, `the common stream should vary its kinds, saw ${[...kinds].join(", ")}`);
});
test("moths: every species can actually be earned (no dead silhouette)", () => {
  const reachable = (id: string): boolean => {
    const tries = [
      { firstEverClear: true }, { cracked: true }, { lessonFinished: true }, { clearFirstTry: true },
      { hardWon: true }, { rivalBeaten: true }, { lessonFinished: true, flawless: true }, { bossBeaten: true },
      { lessonsTaught: 3 },
    ];
    // the common stream reaches the wanderers across many counts; the rest by their own win
    for (let count = 0; count < 60; count++) {
      for (const t of tries) if (newlyDrawn({ ...freshMoment(), ...t }, count).some((c) => c.species === id)) return true;
    }
    return false;
  };
  for (const s of SPECIES) {
    if (s.id === "unproven") continue;
    assert.ok(reachable(s.id), `"${s.id}" can never be earned`);
  }
});
test("moths: the fabled one only appears once nearly every other kind is discovered", () => {
  const others = SPECIES.filter((s) => s.id !== "unproven").map((s) => s.id);
  assert.ok(!newlyDrawn({ ...freshMoment(), bossBeaten: true }, 0).some((c) => c.species === "unproven"), "fabled stays hidden early");
  assert.ok(newlyDrawn({ ...freshMoment(), lessonFinished: true }, 20, others).some((c) => c.species === "unproven"), "fabled appears when all others are discovered");
  assert.ok(!newlyDrawn(freshMoment(), 20, others).some((c) => c.species === "unproven"), "even then it needs a real win");
  // and only once: after it's discovered it never draws again
  assert.ok(!newlyDrawn({ ...freshMoment(), lessonFinished: true }, 20, [...others, "unproven"]).some((c) => c.species === "unproven"), "fabled is a one-time landmark");
});
test("R7 review: a scaffold or spar question that leaks the answer is caught before approval", () => {
  // the built-in tiers pass review clean
  assert.ok(!checkBlueprint(seasons).some((p) => p.field === "scaffold" || p.field === "spar"), "the built-in tiers must pass review");
  // a leaking one is flagged on the exact field, so the teacher can fix it
  const bp = structuredClone(seasons);
  bp.concepts[0].scaffold = "is earth tilted at 23.5 degrees, yes or no?";
  const probs = checkBlueprint(bp);
  assert.ok(probs.some((p) => p.conceptId === "tilt" && p.field === "scaffold"), "a leaking scaffold must be flagged on review");
});
test("a student who answers each question finishes every idea and is never stuck on one", () => {
  const hs = getAgeStyle("senior", "en");
  const ids = seasons.concepts.map((c) => c.id);
  let u = startingUnderstanding(ids);
  const said: string[] = [];
  const visited = new Set<string>();
  let target: string | null = ids[0];
  let turns = 0;
  while (!ids.every((id) => u[id] === 3) && turns < 40) {
    turns++;
    const aim = target ?? ids.find((id) => u[id] < 3)!;
    visited.add(aim);
    const progress = applyProgress(u, [{ id: aim, quality: "clear" }]);
    const beat = directBeat({ lesson: seasons, style: hs, before: u, progress, intent: "explaining", judged: [{ id: aim, quality: "clear" }], gloamSaid: said });
    u = progress.understanding;
    said.push(beat.line);
    if (beat.followUp) said.push(beat.followUp.line);
    // where Gloam points next: its follow-up after a candle lights, else the idea it's still on
    target = beat.followUp?.about ?? beat.about;
  }
  assert.ok(ids.every((id) => u[id] === 3), `not all ideas lit after ${turns} turns: ${JSON.stringify(u)}`);
  assert.equal(visited.size, ids.length, "Gloam should move through every idea, not lock onto one");
  assert.ok(turns <= ids.length * 2 + 1, `took ${turns} turns for ${ids.length} ideas (should be about 2 each)`);
});
test("reaching 'almost' tells the student they're close (the on-the-edge beat)", () => {
  const hs = getAgeStyle("senior", "en");
  const ids = seasons.concepts.map((c) => c.id);
  const before = { ...startingUnderstanding(ids), [ids[0]]: 0 as const };
  const after = { ...before, [ids[0]]: 2 as const }; // a clear explanation just took it to "almost"
  const beat = directBeat({ lesson: seasons, style: hs, before, progress: { understanding: after, improved: [ids[0]], clicked: [] }, intent: "explaining", judged: [{ id: ids[0], quality: "clear" }], gloamSaid: [] });
  assert.equal(beat.about, ids[0]);
  assert.equal(beat.emotion, "excited");
  assert.equal(beat.kind, "perform");
  // its hand-written fallback is one of the "almost there" lines (with the next question in it)
  assert.ok(beat.line.length > 0 && !beat.line.includes("{question}"), beat.line);
});
console.log("voice");
test("high school Gloam is lowercase but keeps SHOUTED words", () => {
  assert.equal(voice("Fine. FINE. You're right. I hate this!!", hs), "fine. FINE. you're right. i hate this!");
});
test("Gloam's memory welcome-back fills the last idea; {last} is otherwise left for the rival to fill", () => {
  // the memory welcome-back fills {last} with the remembered concept name
  assert.equal(pickLine(["you cracked {last} for me."], { topic: "t", question: "", last: "why seasons happen" }), "you cracked why seasons happen for me.");
  // with no last given, {last} is left intact so the rival (lib/game/say.ts) fills its own remembered topic
  assert.equal(pickLine(["you got lucky with {last}."], { topic: "t", question: "" }), "you got lucky with {last}.");
  // senior (EN + FR) has memory lines and every one uses {last}
  assert.ok((AGE_STYLES.senior.lines.welcomeBackMemory?.length ?? 0) > 0 && AGE_STYLES.senior.lines.welcomeBackMemory!.every((l) => l.includes("{last}")));
  assert.ok(getAgeStyle("senior", "fr").lines.welcomeBackMemory!.every((l) => l.includes("{last}")));
});

test("every age style has every line bank filled", () => {
  for (const st of Object.values(AGE_STYLES))
    for (const [k, v] of Object.entries(st.lines)) {
      const filled = typeof v === "string" ? v.length > 0 : Array.isArray(v) ? v.length > 0 : Object.values(v).every((x) => x.length > 0);
      assert.ok(filled, `${st.id}.${k}`);
    }
});

test("lesson deadlines: no deadline is never overdue, and the status matches how close it is", () => {
  const now = new Date(2026, 2, 10, 12, 0, 0).getTime(); // noon, Mar 10 2026 (local)
  const endOf = (y: number, m: number, d: number) => new Date(y, m, d, 23, 59, 59).getTime();
  assert.equal(dueStatus(null, now), "none"); // the default: nothing is ever forced
  assert.equal(dueStatus(now - 1000, now), "overdue"); // one second past the deadline
  assert.equal(dueStatus(endOf(2026, 2, 10), now), "today");
  assert.equal(dueStatus(endOf(2026, 2, 11), now), "soon"); // tomorrow
  assert.equal(dueStatus(endOf(2026, 2, 12), now), "soon"); // in 2 days
  assert.equal(dueStatus(endOf(2026, 2, 15), now), "upcoming"); // in 5 days
  assert.equal(daysUntil(endOf(2026, 2, 11), now), 1);
  assert.equal(daysUntil(endOf(2026, 2, 15), now), 5);
  // the friendly label the student sees (deterministic cases — no weekday/locale)
  assert.equal(dueLabel(now - 1000, now, "en"), "overdue");
  assert.equal(dueLabel(now - 1000, now, "fr"), "en retard");
  assert.equal(dueLabel(endOf(2026, 2, 10), now, "en"), "due today");
  assert.equal(dueLabel(endOf(2026, 2, 11), now, "en"), "due tomorrow");
  assert.equal(dueLabel(endOf(2026, 2, 11), now, "fr"), "à rendre demain");
});

test("a student telling Gloam their name is caught, so Gloam never repeats it", async () => {
  const { sharesName } = await import("@/lib/ai/safety");
  // the exact play-test case and its cousins
  assert.ok(sharesName("my names bob"));
  assert.ok(sharesName("my name is bob"));
  assert.ok(sharesName("my name's Aiden"));
  assert.ok(sharesName("i'm called Sam"));
  assert.ok(sharesName("je m'appelle Thomas"));
  assert.ok(sharesName("mon nom est Léa"));
  // NOT a name-share: ordinary talk and confusion must never trip it
  assert.ok(!sharesName("i'm confused"));
  assert.ok(!sharesName("i am lost tbh"));
  assert.ok(!sharesName("call me crazy but deca is only for business people"));
  assert.ok(!sharesName("what's my name?")); // a question to Gloam, not a share (no name after)
  assert.ok(!sharesName("the name of the contest is deca"));
});

test("a signed-in student never gets into a class with a wrong code, even from their own device", () => {
  const MINE = "class-mine";
  // a code that matches NO class must NOT drop a signed-in student into their existing class — show the error
  assert.equal(signedInGoesToMyGloam({ myClassId: MINE, codeGiven: true, linkedClassId: null, switching: false }), false);
  // no code at all → go to their own Gloam (that's the point of being signed in)
  assert.equal(signedInGoesToMyGloam({ myClassId: MINE, codeGiven: false, linkedClassId: null, switching: false }), true);
  // their own class's real code → their Gloam
  assert.equal(signedInGoesToMyGloam({ myClassId: MINE, codeGiven: true, linkedClassId: MINE, switching: false }), true);
  // a DIFFERENT real class's code → stay on join to switch into it
  assert.equal(signedInGoesToMyGloam({ myClassId: MINE, codeGiven: true, linkedClassId: "class-other", switching: false }), false);
  // ?switch always keeps the join screen (someone else signs in on a shared Chromebook)
  assert.equal(signedInGoesToMyGloam({ myClassId: MINE, codeGiven: false, linkedClassId: null, switching: true }), false);
  // not signed in → always the join screen
  assert.equal(signedInGoesToMyGloam({ myClassId: null, codeGiven: false, linkedClassId: null, switching: false }), false);
});

test("read-aloud picks the most human on-device voice and never a robot or joke voice", () => {
  const local = (name: string, lang: string): VoiceLike => ({ name, lang, localService: true });
  // a typical mixed bag: pick the enhanced human voice over the flat Microsoft one and the Zarvox joke voice
  assert.equal(
    pickBestVoice([local("Microsoft David Desktop", "en-US"), local("Zarvox", "en-US"), local("Samantha (Enhanced)", "en-US"), local("Albert", "en-US")], "en")?.name,
    "Samantha (Enhanced)",
  );
  // when the only human-sounding name is plain "Samantha", still beat the robotic David
  assert.equal(pickBestVoice([local("Microsoft Zira", "en-US"), local("Samantha", "en-US")], "en")?.name, "Samantha");
  // a Canadian voice wins a tie between two equally-good voices (Ontario first)
  assert.equal(pickBestVoice([local("Daniel", "en-GB"), local("Nicky", "en-CA")], "en")?.name, "Nicky");
  // French read-aloud never grabs an English voice; Amélie beats the robotic Hortense
  assert.equal(pickBestVoice([local("Samantha", "en-US"), local("Microsoft Hortense", "fr-FR"), local("Amélie", "fr-CA")], "fr")?.name, "Amélie");
  // online (not on-device) voices are never used, even if they sound great — privacy first
  assert.equal(pickBestVoice([{ name: "Google US English (Natural)", lang: "en-US", localService: false }], "en"), null);
  // a device with only robot voices still reads aloud (a robot beats silence)
  assert.ok(pickBestVoice([local("eSpeak", "en-US"), local("Microsoft Mark", "en-US")], "en"));
});

test("pasted answers ask for the student's own words", () => {
  assert.ok(looksCopied("AI Overview\n\nThe expression \\((-3)^2\\) equals \\(9\\)"));
  assert.ok(looksCopied("anything at all", true));
  assert.ok(!looksCopied("its because the brackets make -3 the base so its -3 times -3"));
  assert.ok(!looksCopied("x^2 times x^3 is x^5 cuz you add them"));
});

console.log("teacher material");
test("the built-in lesson passes every blueprint check", () => assert.deepEqual(checkBlueprint(seasons), []));
test("two ideas that share their words get a warning (that never blocks approving)", () => {
  assert.deepEqual(blueprintWarnings(seasons), [], "the built-in ideas are distinct");
  const twin = structuredClone(seasons);
  twin.concepts[1].evidence = [...twin.concepts[0].evidence.slice(0, 3), ...twin.concepts[1].evidence.slice(0, 1)];
  const w = blueprintWarnings(twin);
  assert.equal(w.length, 1);
  assert.match(w[0].message, /overlap/);
  assert.deepEqual(checkBlueprint(twin), [], "still approvable");
});
test("accents don't hide an overlap (être and etre are the same word)", () => {
  const twin = structuredClone(seasons);
  twin.concepts[0].evidence = ["être", "avoir", "passé", "auxiliaire"];
  twin.concepts[1].evidence = ["etre", "AVOIR", "verbe"];
  assert.equal(blueprintWarnings(twin).length, 1);
});
const piece = (str: string, y: number, h: number, hasEOL = false) => ({ str, transform: [h, 0, 0, h, 0, y], height: h, hasEOL });
test("PDF exponents stay exponents (2³ is not 23)", () => {
  assert.equal(pdfLinesToText([piece("we write 2", 630, 10), piece("5", 635, 8), piece(". done", 630, 10)]), "we write 2⁵. done");
  assert.equal(pdfLinesToText([piece("H", 100, 10), piece("2", 97, 7), piece("O", 100, 10)]), "H₂O");
  assert.equal(pdfLinesToText([piece("a", 100, 10), piece("m + n", 104, 8)]), "a^(m + n)");
});
test("running headers are dropped so each page is named by its own heading", () => {
  const pages = ["Guide Page 1 of 3\nExponents\nAn exponent is...", "Guide Page 2 of 3\nThe Exponent Laws\nThese rules...", "Guide Page 3 of 3\nZero exponents\nAny number..."];
  assert.deepEqual(dropRunningLines(pages).map((p) => p.split("\n")[0]), ["Exponents", "The Exponent Laws", "Zero exponents"]);
});
test("a smaller subtitle under a big title isn't a subscript", () => {
  assert.equal(pdfLinesToText([piece("Exponents", 711, 24, true), piece("A guide", 696, 11)]), "Exponents\nA guide");
});

console.log("the adventure");
test("Gloam's level comes only from what was taught", () => {
  assert.equal(levelFor(0).level, 1);
  assert.equal(levelFor(2).level, 1);
  assert.equal(levelFor(3).level, 2);
  assert.equal(levelFor(3).progress, 0);
  assert.equal(levelFor(500).next, null);
  assert.ok(lanternFor(5).scale > lanternFor(1).scale);
});
test("checkpoints are the ideas lit this turn, in lesson order", () => {
  assert.deepEqual(newlyLit({ a: 2, b: 3, c: 1 }, { a: 3, b: 3, c: 3 }, ["a", "b", "c"]), ["a", "c"]);
  assert.deepEqual(newlyLit({ a: 2 }, { a: 2 }, ["a"]), []);
});
const still = { mood: "curious" as const, typingTick: 0, eurekaTick: 0, talking: false, light: 0.2, walk: 0, lookAt: null, waiting: true, calm: false };
test("Gloam's brain never produces a broken number", () => {
  const b = new GloamBrain();
  for (let i = 0; i < 600; i++) {
    const f = b.update(1 / 60, { ...still, talking: i % 200 < 100, walk: i > 300 ? 1 : 0, typingTick: Math.floor(i / 7), eurekaTick: i > 400 ? 1 : 0 });
    for (const [k, v] of Object.entries(f)) if (typeof v === "number") assert.ok(Number.isFinite(v), `${k} is ${v}`);
  }
});
test("ignored long enough, Gloam sits, then falls asleep; typing wakes it", () => {
  const b = new GloamBrain();
  b.setIdle(BORED.sleep + 1);
  let f = b.update(1 / 60, still);
  for (let i = 0; i < 240; i++) f = b.update(1 / 60, still);
  assert.ok(f.snoring && f.sleep > 0.9, "asleep");
  for (let i = 0; i < 240; i++) f = b.update(1 / 60, { ...still, typingTick: 1 });
  assert.ok(!f.snoring, "awake again");
});
test("a eureka makes Gloam jump with its arms up", () => {
  const b = new GloamBrain();
  for (let i = 0; i < 30; i++) b.update(1 / 60, still);
  let highest = 0;
  let arms = 0;
  for (let i = 0; i < 90; i++) {
    const f = b.update(1 / 60, { ...still, eurekaTick: 1 });
    highest = Math.min(highest, f.y);
    arms = Math.max(arms, f.armL);
  }
  assert.ok(highest < -0.15, `jumped ${highest}`);
  assert.ok(arms > 2, `arms ${arms}`);
});
test("tricks are unlocked by levels: a level 1 Gloam has none, a level 3 Gloam shows them off", () => {
  const trickAfterBoredom = (level: number) => {
    const b = new GloamBrain();
    b.setIdle(BORED.lookAround + 4);
    let seen: string | null = null;
    for (let i = 0; i < 120; i++) seen = b.update(1 / 60, { ...still, level }).trick ?? seen;
    return seen;
  };
  assert.equal(trickAfterBoredom(1), null);
  assert.ok(TRICKS.some((t) => t.name === trickAfterBoredom(3)));
});
test("reduced motion: no hops or eureka jump", () => {
  const b = new GloamBrain();
  let highest = 0;
  for (let i = 0; i < 120; i++) highest = Math.min(highest, b.update(1 / 60, { ...still, calm: true, eurekaTick: i > 10 ? 1 : 0 }).y);
  assert.ok(highest > -0.02, `moved ${highest}`);
});

console.log("ways to play");
test("each age starts with its own defaults: read-aloud and the mic for little kids, off for high school", () => {
  assert.deepEqual([defaultAccess(AGE_STYLES.little).voice, defaultAccess(AGE_STYLES.little).readAloud], [true, "button"]);
  assert.deepEqual([defaultAccess(AGE_STYLES.senior).voice, defaultAccess(AGE_STYLES.senior).readAloud], [false, "off"]);
});
test("saved settings are cleaned: unknown or broken values are dropped, never break a page", () => {
  assert.deepEqual(cleanAccess({ text: 2, contrast: true, reading: "comic sans", voice: "yes", hack: "<script>" }), { text: 2, contrast: true });
  assert.deepEqual(cleanAccess(null), {});
  assert.deepEqual(cleanAccess("text=2"), {});
});
test("a settings change can't carry anything extra", () => {
  assert.ok(AccessPatch.safeParse({ calm: true }).success);
  assert.ok(!AccessPatch.safeParse({ calm: true, nickname: "x" }).success);
  assert.ok(!AccessPatch.safeParse({ text: 7 }).success);
});

console.log("Gloam's place on screen");
test("Gloam stands above the words, under the top bar, and never vanishes", () => {
  const feet = 0.94;
  const free = fitGloam({ vh: 800, groundAt: 0.6, gloamScale: 1, feet });
  assert.equal(free.groundY, 480);
  // words start at 400: the whole box (feet and shadow) ends above them
  const fit = fitGloam({ vh: 800, groundAt: 0.6, gloamScale: 1, feet, floor: 400, ceiling: 80 });
  assert.ok(fit.groundY + fit.gloamH * (1 - feet) <= 400 - 12 + 0.5, JSON.stringify(fit));
  assert.ok(fit.groundY - fit.gloamH * feet >= 80 - 0.5, "head under the top bar");
  // words far below the ground: nothing changes
  assert.deepEqual(fitGloam({ vh: 800, groundAt: 0.6, gloamScale: 1, feet, floor: 700, ceiling: 80 }), free);
  // almost no room: smallest Gloam, still on screen
  const squeezed = fitGloam({ vh: 800, groundAt: 0.6, gloamScale: 1, feet, floor: 150, ceiling: 80 });
  assert.equal(squeezed.gloamH, 110);
  assert.ok(squeezed.groundY > 0);
  // stacked layouts: it stands right on the words, even when they start lower than its usual ground
  const stood = fitGloam({ vh: 1000, groundAt: 0.4, gloamScale: 0.55, feet, floor: 620, ceiling: 100, stand: true });
  assert.ok(Math.abs(stood.groundY + stood.gloamH * (1 - feet) - (620 - 12)) < 1, JSON.stringify(stood));
});

console.log("français");
const fr = getAgeStyle("senior", "fr");
test("French: swears (Québec ones too) are blocked, accents or not", () => {
  for (const m of ["c'est de la merde", "putain", "t'es un enculé", "TABARNAK", "calisse", "fdp"]) assert.equal(checkSafety(m, fr), "blocked", m);
});
test("French: a student in distress gets care", () => {
  for (const m of ["j'ai envie de mourir", "je veux me suicider", "je veux en finir", "je vais me faire du mal"]) assert.equal(checkSafety(m, fr), "care", m);
});
test("French: insults get a comeback, normal science passes", () => {
  for (const m of ["t'es nul", "ta gueule", "c'est nul", "je te déteste"]) assert.equal(checkSafety(m, fr), "insulted", m);
  for (const m of ["la Terre est inclinée", "le soleil est plus haut en été", "les jours sont plus longs", "une bouchée de pain", "a bite of my sandwich"]) assert.equal(checkSafety(m, fr), "ok", m);
});
test("French: stuck, asking for the answer, and chit-chat are understood", () => {
  for (const m of ["jsp", "je sais pas", "j'sais pas trop", "aucune idée", "je comprends pas", "je bloque"]) assert.equal(quickIntent(m), "stuck", m);
  for (const m of ["dis-moi la réponse", "donne moi la reponse stp", "c'est quoi la réponse", "explique-moi", "juste dis-le"]) assert.equal(quickIntent(m), "asking_for_answer", m);
  for (const m of ["ouais", "ok", "mdr", "d'accord", "salut"]) assert.equal(quickIntent(m), "chatting", m);
});
test("French: accents no longer break English detection (nothing changed there)", () => {
  assert.equal(quickIntent("idk"), "stuck");
  assert.equal(quickIntent("just tell me the answer"), "asking_for_answer");
});
test("every French profile has every word and line, and Gloam is told to speak French", () => {
  for (const id of ["little", "junior", "middle", "senior"] as const) {
    const s = getAgeStyle(id, "fr");
    assert.equal(s.language, "fr");
    assert.ok(s.voice.rules.some((r) => r.includes("french")), id);
    assert.ok(s.copy.home.hello("Renard").length > 0);
    assert.ok(Object.values(s.lines).every((l) => (Array.isArray(l) ? l.length > 0 : !!l)), id);
    assert.equal(getAgeStyle(id, "fr"), s, "the same object every time (screens don't redraw)");
  }
  assert.equal(getAgeStyle("senior", "fr").look.world?.travel[0], "on marche. trop bien pour moi.");
  assert.equal(getAgeStyle("senior").copy.titleCta, "Start teaching", "English is untouched");
});
test("a lesson's language is guessed from the teacher's notes", () => {
  assert.equal(detectLanguage("Les saisons sont causées par l'inclinaison de la Terre. Quand l'hémisphère nord est penché vers le Soleil, c'est l'été."), "fr");
  assert.equal(detectLanguage("Seasons happen because the Earth is tilted. When the north is tilted toward the Sun, it is summer."), "en");
  assert.equal(detectLanguage("French verbs: être and avoir are the two helper verbs used in the passé composé. Most verbs use avoir."), "en", "a lesson ABOUT French, written in English");
});

console.log("\nlong notes into lessons");
const para = (n: number, word = "photosynthesis") => `${`Plants use ${word} to turn light into food. `.repeat(Math.ceil(n / 46))}`.slice(0, n);
test("short notes stay one lesson", () => {
  const parts = splitPlainText("# Seasons\n\n" + para(1200) + "\n\n## Day length\n\n" + para(900));
  assert.deepEqual(planBreaks(parts), [0]);
  assert.equal(lessonsFrom(parts, [0]).length, 1);
});
test("a whole unit becomes lessons that each fit what Gloam can read", () => {
  const notes = Array.from({ length: 9 }, (_, i) => `# Topic ${i + 1}\n\n${para(2200)}\n\n## Detail ${i + 1}\n\n${para(1600)}`).join("\n\n");
  const parts = splitLong(splitPlainText(notes));
  const lessons = lessonsFrom(parts, planBreaks(parts));
  assert.ok(lessons.length >= 5, `${lessons.length} lessons`);
  for (const l of lessons) assert.ok(l.chars <= MAX_SOURCE_CHARS, `"${l.title}" is ${l.chars} characters`);
  // every word of the notes is in exactly one lesson, in order
  assert.equal(lessons.flatMap((l) => l.parts.map((p) => p.id)).join(), parts.map((p) => p.id).join());
});
test("lessons start at big headings, not in the middle of a topic", () => {
  const notes = ["# Cells", para(1800), "## Organelles", para(1800), "# Energy", para(1800), "## Respiration", para(1800)].join("\n\n");
  const parts = splitPlainText(notes);
  const titles = lessonsFrom(parts, planBreaks(parts)).map((l) => l.title);
  assert.deepEqual(titles, ["Cells", "Energy"]);
});
test("one huge section is cut at paragraph breaks into pieces that fit", () => {
  const huge = Array.from({ length: 30 }, () => para(700)).join("\n\n");
  const parts = splitLong([{ id: "p1", title: "Chapter 4", text: huge }]);
  assert.ok(parts.length >= 4, `${parts.length} pieces`);
  for (const p of parts) assert.ok(p.text.length <= MAX_SOURCE_CHARS * 0.6, `${p.text.length} characters`);
  assert.equal(parts[1].title, "Chapter 4 (continued)");
  assert.equal(parts.map((p) => p.text).join("").replace(/\s/g, ""), huge.replace(/\s/g, ""), "nothing lost");
  const solid = splitLong([{ id: "p2", title: "No breaks", text: "x".repeat(20000) }]);
  assert.ok(solid.every((p) => p.text.length <= MAX_SOURCE_CHARS * 0.6) && solid.map((p) => p.text).join("").length === 20000, "even text with no sentences");
});
test("a tiny last lesson joins the one before it", () => {
  const parts = splitPlainText(["# A", para(3000), "# B", para(2000), "# C", para(300)].join("\n\n"));
  assert.deepEqual(lessonsFrom(parts, planBreaks(parts)).map((l) => l.title), ["A", "B"]);
});
test("a short topic under its own big heading stays its own lesson", () => {
  const parts = splitPlainText(["# A", para(3000), "# B", para(2000), "# C", para(1100)].join("\n\n"));
  assert.deepEqual(lessonsFrom(parts, planBreaks(parts)).map((l) => l.title), ["A", "B", "C"]);
});
test("the teacher's unticked parts are left out, and a lesson left empty disappears", () => {
  const parts = splitPlainText(["# A", para(3000), "# B", para(3000)].join("\n\n"));
  const lessons = lessonsFrom(parts, [0, 1], new Set([parts[1].id]));
  assert.deepEqual(lessons.map((l) => l.title), ["A"]);
  assert.equal(lessonSource(lessons[0]), parts[0].text);
});

console.log("\njoining at /j (protegedu.com/j)");
test("a class code is read however it's typed", () => {
  for (const typed of ["GLOW-42", "glow 42", "Glow42", " glow - 42 ", "glow-42-K7Q2"]) assert.equal(classCode(typed), "GLOW-42", typed);
  for (const typed of ["hello", "42", "GLOW-4", ""]) assert.equal(classCode(typed), null, typed);
});

// ---- the AI line (async, so it runs last) ----
void (async () => {
  console.log("the AI line");
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const at = async (name: string, fn: () => Promise<void>) => {
    try {
      await fn();
      passed++;
      console.log(`  ok  ${name}`);
    } catch (e) {
      console.error(`  FAIL ${name}\n       ${(e as Error).message}`);
      process.exitCode = 1;
    }
  };
  await at("never more than AI_CONCURRENCY calls at once, and nobody is dropped", async () => {
    let now = 0;
    let most = 0;
    const job = async () => {
      now++;
      most = Math.max(most, now);
      await wait(5);
      now--;
      return 1;
    };
    const results = await Promise.all(Array.from({ length: 30 }, () => inLine(job)));
    assert.equal(results.length, 30);
    assert.ok(most <= aiConfig.concurrency, `ran ${most} at once`);
    assert.equal(queueStats().active, 0);
  });
  await at("students go before lesson drafting, and drafting always leaves a slot free", async () => {
    const order: string[] = [];
    let drafting = 0;
    let most = 0;
    const job = (name: string, ms: number, bg = false) => async () => {
      if (bg) most = Math.max(most, ++drafting);
      await wait(ms);
      if (bg) drafting--;
      order.push(name);
    };
    await Promise.all([
      inLine(job("draft1", 30, true), { priority: "background" }),
      inLine(job("draft2", 30, true), { priority: "background" }),
      inLine(job("draft3", 30, true), { priority: "background" }),
      inLine(job("student1", 5)),
      inLine(job("student2", 5)),
    ]);
    assert.ok(most <= Math.max(1, Math.floor(aiConfig.concurrency / 2)), `${most} drafts at once`);
    assert.ok(order.indexOf("student2") < order.indexOf("draft3"), order.join(","));
  });
  await at("everyone waiting hears their place in line, counting down to 'next'", async () => {
    const heard: number[] = [];
    const slow = () => wait(10);
    const busy = Array.from({ length: aiConfig.concurrency + 2 }, () => inLine(slow));
    await inLine(slow, { onWait: (ahead) => heard.push(ahead) });
    await Promise.all(busy);
    assert.deepEqual(heard, [...heard].sort((x, y) => y - x), "only ever moves forward");
    assert.equal(heard[heard.length - 1], 0);
    assert.equal(heard[0], 2);
  });

  console.log(`\n${passed} passed${process.exitCode ? ", some FAILED" : ""}`);
})();
