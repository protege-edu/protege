"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { POSES, type GloamMood } from "@/components/gloam/poses";
import type { Moment } from "@/components/scene/EurekaMoment";
import { pickLine, type AgeStyle } from "@/lib/age-styles";
import type { Emotion } from "@/lib/ai/schemas";
import { levelFor, type GloamLevel } from "@/lib/companion/level";
import { brightness, type Understanding } from "@/lib/companion/progress";
import type { ClientSession as SessionState } from "@/lib/companion/session";
import type { ClientLesson, RecapItem } from "@/lib/lesson/types";
import * as sfx from "@/lib/sound";
import { chime, pip } from "@/lib/sound";
import { setAccess, useAccess } from "@/lib/access/store";
import type { GameEvent } from "@/lib/game/engine";
import type { Said } from "@/lib/game/say";
import type { Feat } from "@/lib/game/feats";
import type { Action, EncounterView } from "@/lib/game/types";
import type { ClassBossView } from "@/lib/game/class-boss";
import { gameUi } from "@/lib/age-styles/game-ui";

export type Phase = "loading" | "title" | "intro" | "teach" | "ending";
/** paused: the teacher paused the class (Gloam sleeps until they wake it) */
export type Status = "loading" | "ready" | "thinking" | "offline" | "paused";

export type Entry =
  | { id: string; kind: "gloam"; text: string; emotion: GloamMood; fresh: boolean }
  | { id: string; kind: "student"; text: string }
  | { id: string; kind: "story"; text: string }
  /** the game layer: the rival and the Muddle say their own lines */
  | { id: string; kind: "rival" | "muddle"; text: string };

// Each lesson remembers its own session, so switching lessons never resumes the wrong one
const sessionKey = (lessonId: string) => `protege.session.${lessonId}`;
// The browser's practice student (a random id, nickname "Test Pilot"), so Gloam keeps growing across lessons
const STUDENT_KEY = "protege.student";
// Story beats appear when the valley reaches these brightness levels
const BEAT_AT = [0, 0.2, 0.45, 0.7, 1];

let uid = 0;
const nextId = () => `e${++uid}`;

function safeStorage<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

const checkHealth = () =>
  fetch("/api/health")
    .then((r) => r.json() as Promise<{ online: boolean }>)
    .catch(() => ({ online: false }));

// Only dedupes loads that overlap in time (React runs the mount effect twice in development). Once a load
// settles it's dropped, so RE-mounting — e.g. pausing to the home page, then "keep going" — fetches the
// session fresh and shows the progress saved so far, instead of replaying the first, now-stale load.
const sessionLoads = new Map<string, Promise<SessionState | null>>();
function loadSession(lessonId: string, fresh = false): Promise<SessionState | null> {
  if (fresh) sessionLoads.delete(lessonId);
  const existing = sessionLoads.get(lessonId);
  if (existing) return existing;
  const load = (async () => {
    const saved = fresh ? null : safeStorage(() => localStorage.getItem(sessionKey(lessonId)), null);
    if (saved) {
      const r = await fetch(`/api/session?id=${encodeURIComponent(saved)}`).catch(() => null);
      if (r?.ok) return (await r.json()) as SessionState;
    }
    const studentId = safeStorage(() => localStorage.getItem(STUDENT_KEY), null) ?? undefined;
    const r = await fetch("/api/session", { method: "POST", body: JSON.stringify({ lessonId, studentId, fresh }) }).catch(() => null);
    return r?.ok ? ((await r.json()) as SessionState) : null;
  })();
  sessionLoads.set(lessonId, load);
  // drop it once settled so the next mount re-fetches the latest saved progress, not this cached result
  void load.finally(() => {
    if (sessionLoads.get(lessonId) === load) sessionLoads.delete(lessonId);
  });
  return load;
}

/**
 * Everything about one student teaching one lesson: the session, the conversation,
 * Gloam's mood, the candles, the big moments. Layouts (game screen, storybook) only draw it.
 */
interface ReplyEvent {
  reply: string;
  emotion: Emotion;
  understanding: Understanding;
  /** ideas whose candle went up this turn (so a rise is felt even before it's fully lit) */
  improved: string[];
  clicked: string[];
  /** a genuine on-topic teaching attempt that moved no candle: play Gloam's gentle "hm, not quite" slump */
  miss?: boolean;
  /** how this turn's flare feels: crack = broke a confidently-wrong idea, edge = one push from lit, nudge = a plain rise */
  impactKind?: "crack" | "edge" | "nudge";
  finished: boolean;
  /** a care/safety turn (danger/self-harm/abuse/bullying): the valley darkens and cools, the lantern dims, Gloam looks scared */
  concern?: boolean;
  /** where the reply came from; "safety" + concern is the care moment */
  source?: string;
  checkpoints?: string[];
  recap?: RecapItem[];
  gloam?: GloamLevel;
  levelUp?: boolean;
  /** Straight after a candle lights: Gloam's next question (said once the moment is over) */
  followUp?: string;
  /** THE MOAT: Gloam brought back an idea this student taught it in an EARLIER lesson — its name, and the brass
   *  charm it forged (so the browser can glow their actual keepsake). Absent on almost every turn. */
  recalled?: string | null;
  recalledSeed?: number;
  /** the game layer: the challenge or boss fight now (null: none), who said what, and what comes after the big moment */
  game?: { event?: GameEvent; view: EncounterView | null; said: Said[]; after?: Said[] };
  fireflies?: number;
  /** moths drawn to the lantern this turn (the reveal): a species + a morph seed each */
  caught?: { species: string; seed: number }[];
  /** the whole-class boss (if the teacher has one on): how it is now, whether this turn hit it, and fireflies for helping beat it */
  classBoss?: (ClassBossView & { hit: boolean; reward: number }) | null;
  /** the lesson's feats, once it's finished */
  feats?: Feat[];
}

/** The game layer's sounds (only with Gloam's sound on): what just happened, and what was open when it did */
function playGame(game: NonNullable<ReplyEvent["game"]>, was: EncounterView["kind"] | null) {
  // the boss arrives after a challenge's big moment (in "after"): its drone plays when it shows up
  if (game.after?.some((l) => l.who === "muddle")) setTimeout(sfx.bossArrive, 2600);
  const now = game.view?.kind ?? null;
  if (now && now !== was && !game.after) {
    if (now === "boss") return sfx.bossArrive();
    if (now === "rival") return sfx.rivalArrives();
  }
  switch (game.event) {
    case "hit":
      return sfx.bossHit(game.view?.kind === "boss" ? game.view.combo : 1);
    case "defeated":
      sfx.bossHit(4);
      return sfx.bossDefeated();
    case "miss":
      return was === "boss" ? sfx.bossMiss() : sfx.glance();
    case "glance":
      return sfx.glance();
    case "spotted":
      return sfx.scribble();
    case "wrongPick":
    case "misordered":
      return sfx.tap();
    case "ordered":
      return sfx.cards();
    case "stopped":
      return sfx.stopped();
    case "won":
      if (was === "rival" || was === "recital") sfx.rivalLeaves();
      return;
  }
}

export function useTeachSession(lesson: ClientLesson, style: AgeStyle, test = false) {
  const [phase, setPhase] = useState<Phase>("loading");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [resumable, setResumable] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [shown, setShown] = useState<Understanding>(() => Object.fromEntries(lesson.concepts.map((c) => [c.id, 0])));
  const [status, setStatus] = useState<Status>("loading");
  const [offlineTries, setOfflineTries] = useState(0);
  const [emotion, setEmotion] = useState<GloamMood>("asleep");
  const [thinking, setThinking] = useState<string | null>(null);
  const [moment, setMoment] = useState<Moment | null>(null);
  const [eurekaTick, setEurekaTick] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);
  // sound is one of the student's Ways to play (lib/access)
  const sound = useAccess(style).sound;
  const [finished, setFinished] = useState(false);
  const [recap, setRecap] = useState<RecapItem[] | null>(null);
  const [feats, setFeats] = useState<Feat[]>([]);
  const [typingTick, setTypingTick] = useState(0);
  const [listening, setListening] = useState(false);
  const [checkpoints, setCheckpoints] = useState<string[]>([]);
  const [gloam, setGloam] = useState<GloamLevel>(() => levelFor(0));
  const [levelUp, setLevelUp] = useState<GloamLevel | null>(null);
  const [talking, setTalking] = useState(false);
  const talkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<{ reply: string; emotion: Emotion; understanding: Understanding; checkpoints?: string[]; followUp?: string; after?: Said[]; recalled?: string | null; recalledSeed?: number } | null>(null);
  // THE MOAT: Gloam just recalled an idea this student taught it in an earlier lesson — their actual brass charm
  // rises and glows by the lantern with "you taught me that". Transient; clears itself.
  const [recalled, setRecalled] = useState<{ concept: string; seed: number; key: number } | null>(null);
  // the game layer: the open challenge (or boss fight), the jar, and the last thing that happened (for its animation)
  const [encounter, setEncounter] = useState<EncounterView | null>(null);
  // (the encounter a reply happened in, for its sound: state would be a render behind)
  const encounterRef = useRef<EncounterView | null>(null);
  const [fireflies, setFireflies] = useState(0);
  const [dressed, setDressed] = useState<string[]>([]);
  const [caught, setCaught] = useState<{ n: number; key: number } | null>(null);
  // moths drawn to the lantern THIS lesson: they fly in and perch there. Persisted per lesson (localStorage), so
  // a refresh keeps them flapping at the lantern for the rest of the lesson; a DIFFERENT lesson starts fresh (its
  // own key), and the permanent collection lives on the board on /me.
  const perchKey = `protege.perched.${lesson.id}`;
  const [perched, setPerched] = useState<{ species: string; seed: number }[]>(() =>
    safeStorage(() => {
      const raw = localStorage.getItem(perchKey);
      return raw ? (JSON.parse(raw) as { species: string; seed: number }[]) : [];
    }, []),
  );
  useEffect(() => {
    safeStorage(() => localStorage.setItem(perchKey, JSON.stringify(perched)), undefined);
  }, [perched, perchKey]);
  // every real step of understanding fires a flare in the world, scaled to how much it moved (0..1), and KINDED:
  // a "crack" (broke a confidently-wrong idea) tears the fog over that candle — categorically different from a nudge
  const [impact, setImpact] = useState<{ strength: number; kind: "crack" | "edge" | "nudge"; concept: number; key: number } | null>(null);
  // a care/safety moment: the valley goes dark and cold, Gloam's lantern dims and it looks scared. Set ONLY on
  // a concern+safety turn, so the lantern's gold is never overloaded — this is a distinct alarm, not understanding.
  const [alarm, setAlarm] = useState<{ key: number } | null>(null);
  // a real on-topic try that moved no candle: a brief, gentle slump (never shaming)
  const [missReact, setMissReact] = useState<{ key: number } | null>(null);
  // the pre-verbal "oh—": the instant the judge sees real progress (before Gloam has words), a tiny perk-up so
  // you can SEE it start to get it. A small nudge-perk; the real kinded flare follows when the reply lands.
  const [preverbal, setPreverbal] = useState<{ key: number } | null>(null);
  const [gameEvent, setGameEvent] = useState<{ event: GameEvent; key: number } | null>(null);
  // the boss fight in the world: a tick for every hit and every miss (the Muddle reacts to each)
  const [bossTicks, setBossTicks] = useState({ hit: 0, miss: 0 });
  // the whole-class boss on the projector, and the last thing it did here (a hit, the class winning, it arriving)
  const [classBoss, setClassBoss] = useState<ClassBossView | null>(null);
  const classBossRef = useRef<ClassBossView | null>(null);
  const [classNews, setClassNews] = useState<{ text: string; key: number } | null>(null);
  const classNewsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tellClass = useCallback((text: string, ms = 3500) => {
    setClassNews({ text, key: Date.now() });
    if (classNewsTimer.current) clearTimeout(classNewsTimer.current);
    classNewsTimer.current = setTimeout(() => setClassNews(null), ms);
  }, []);
  const followTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastMessage = useRef<{ text: string; pasted: boolean } | null>(null);
  const beatShown = useRef(0);
  // the question Gloam is on when a returning student is welcomed back (so it asks without them typing first)
  const resumeQ = useRef<string | null>(null);
  // the last idea this student taught Gloam across the year: it greets them remembering it (null = none yet)
  const lastConceptRef = useRef<string | null>(null);
  const shownRef = useRef(shown);
  const listenTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    shownRef.current = shown;
  }, [shown]);

  // the recalled-charm cue clears itself after it's had its moment
  useEffect(() => {
    if (!recalled) return;
    const t = setTimeout(() => setRecalled(null), 4600);
    return () => clearTimeout(t);
  }, [recalled]);

  const light = brightness(shown);
  const gloamSaid = useMemo(() => entries.filter((e) => e.kind === "gloam").map((e) => e.text), [entries]);
  const fill = useMemo(() => ({ topic: lesson.topic, question: "" }), [lesson.topic]);

  const beatsFor = useCallback(
    (u: Understanding) => {
      const b = brightness(u);
      const out: Entry[] = [];
      while (beatShown.current + 1 < BEAT_AT.length && b >= BEAT_AT[beatShown.current + 1] - 1e-9) {
        beatShown.current++;
        out.push({ id: nextId(), kind: "story", text: lesson.storyBeats[beatShown.current] });
      }
      return out;
    },
    [lesson.storyBeats],
  );

  // ---------- load ----------
  const applySession = useCallback(
    (session: SessionState) => {
      safeStorage(() => localStorage.setItem(sessionKey(session.lessonId), session.id), undefined);
      safeStorage(() => localStorage.setItem(STUDENT_KEY, session.studentId), undefined);
      setCheckpoints(session.checkpoints ?? []);
      setEncounter(session.encounter ?? null);
      encounterRef.current = session.encounter ?? null;
      setFireflies(session.fireflies ?? 0);
      setDressed(session.dressed ?? []);
      classBossRef.current = session.classBoss?.on ? session.classBoss : null;
      setClassBoss(classBossRef.current);
      // (arriving while the class is fighting one: say what it is)
      if (classBossRef.current) tellClass(gameUi(style.id, style.language).classBossHint, 6000);
      if (session.gloam) setGloam(session.gloam);
      setSessionId(session.id);
      setFinished(session.finished);
      resumeQ.current = session.resumeQuestion ?? null;
      lastConceptRef.current = session.lastConcept ?? null;
      setRecap(session.recap ?? null);
      setFeats(session.feats ?? []);
      setShown(session.understanding);
      beatShown.current = BEAT_AT.filter((t) => brightness(session.understanding) >= t - 1e-9).length - 1;
      const restored: Entry[] = [{ id: nextId(), kind: "story", text: lesson.storyBeats[0] }];
      for (const m of session.messages) {
        restored.push(
          m.from === "gloam"
            ? { id: nextId(), kind: "gloam", text: m.text, emotion: (m.emotion as Emotion) ?? "curious", fresh: false }
            : m.from === "student"
              ? { id: nextId(), kind: "student", text: m.text }
              : { id: nextId(), kind: m.from, text: m.text },
        );
      }
      setEntries(restored);
      const resumed = session.messages.length > 1;
      setResumable(resumed);
      const last = [...session.messages].reverse().find((m) => m.from === "gloam");
      setEmotion(resumed ? ((last?.emotion as Emotion) ?? "curious") : "asleep");
    },
    [lesson.storyBeats, style.id, style.language, tellClass],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve();
      const healthP = checkHealth();
      const session = await loadSession(lesson.id);
      if (cancelled) return;
      if (session) applySession(session);
      setPhase("title");
      const health = await healthP;
      if (cancelled) return;
      setStatus(health.online && session ? "ready" : "offline");
    })();
    return () => {
      cancelled = true;
    };
  }, [lesson.id, applySession]);

  // Rotate the thinking lines while the AI works (only while an ordinary one is showing). A re-arming timeout
  // keyed on the current line (not a fixed-cadence interval), so every line gets its full beat and the countdown
  // resets whenever the line changes — a line set mid-cycle (or an escalation just before the reply) never flickers
  // away after a fraction of a second. Clicking/almost lines are left alone (they stay until the reply lands).
  useEffect(() => {
    if (status !== "thinking" || thinking === null || style.lines.clicking.includes(thinking) || style.lines.almost.includes(thinking)) return;
    const t = setTimeout(() => setThinking(pickLine(style.lines.thinking, fill, [thinking])), 2600);
    return () => clearTimeout(t);
  }, [status, style, fill, thinking]);

  // ---------- flow ----------
  const start = useCallback(() => {
    if (resumable) {
      setPhase(finished ? "ending" : "teach");
      // Gloam waited at its checkpoint: it says hi (a hand-written line, not saved)
      if (!finished) {
        // greet, then ask the question Gloam was on, so the student can answer right away.
        // lowercase styles keep the question lowercase too, so it matches Gloam's voice (like every other line)
        const raw = resumeQ.current;
        const q = raw && style.voice.lowercase ? raw.replace(/\b[A-Za-z][a-z'’]*\b|\bI\b/g, (w) => w.toLowerCase()) : raw;
        // if Gloam remembers the last idea this student taught it, it greets them about it (the {last} name is only
        // ever slotted into a hand-written line, never sent to the AI); otherwise the ordinary welcome-back
        const last = lastConceptRef.current;
        const greet =
          last && style.lines.welcomeBackMemory?.length
            ? pickLine(style.lines.welcomeBackMemory, { ...fill, last }, [])
            : pickLine(style.lines.welcomeBack, fill, []);
        const line = greet + (q ? ` ${q}` : "");
        setEmotion("sheepish");
        setEntries((xs) => [...xs, { id: nextId(), kind: "gloam", text: line, emotion: "sheepish", fresh: true }]);
      }
      return;
    }
    setPhase("intro");
  }, [resumable, finished, style, fill]);

  const finishIntro = useCallback(() => {
    setPhase("teach");
    setEmotion("proud");
    setEntries((xs) =>
      xs.some((x) => x.kind === "gloam") ? xs.map((x) => (x.kind === "gloam" ? { ...x, fresh: true } : x)) : [...xs, { id: nextId(), kind: "gloam", text: lesson.opener, emotion: "proud", fresh: true }],
    );
  }, [lesson.opener]);

  const showReply = useCallback(
    (reply: string, emo: Emotion, u: Understanding, cps?: string[]) => {
      setShown(u);
      setEmotion(emo);
      if (cps) setCheckpoints(cps);
      // Gloam's mouth moves while its line types out (TypedLine types ~1 character per 24ms)
      setTalking(true);
      if (talkTimer.current) clearTimeout(talkTimer.current);
      talkTimer.current = setTimeout(() => setTalking(false), Math.min(6000, reply.length * 24 + 200));
      setEntries((xs) => [...xs, { id: nextId(), kind: "gloam", text: reply, emotion: emo, fresh: true }, ...beatsFor(u)]);
    },
    [beatsFor],
  );

  /** The game's lines as conversation entries: Gloam's in its mood, the rival's and the Muddle's as themselves */
  const saidEntries = useCallback(
    (said: Said[], emo: Emotion): Entry[] => said.map((l) => (l.who === "gloam" ? { id: nextId(), kind: "gloam", text: l.text, emotion: emo, fresh: true } : { id: nextId(), kind: l.who, text: l.text })),
    [],
  );

  // What happens when Gloam answers (a real turn, or a test-mode shortcut)
  const onReply = useCallback(
    (ev: ReplyEvent) => {
      // a care/safety turn: fire the alarm (dark cold valley, dimmed lantern, scared Gloam) no matter which
      // branch handles the reply below — this also covers the pure-care turn with no candles and no game
      if (ev.concern && ev.source === "safety") setAlarm({ key: Date.now() });
      if (ev.game) {
        if (sound) playGame(ev.game, encounterRef.current?.kind ?? null);
        encounterRef.current = ev.game.view;
        setEncounter(ev.game.view);
        if (ev.game.event) setGameEvent({ event: ev.game.event, key: Date.now() });
        const hit = ev.game.event === "hit" || ev.game.event === "defeated";
        if (hit || ev.game.event === "miss") setBossTicks((b) => (hit ? { ...b, hit: Date.now() } : { ...b, miss: Date.now() }));
      }
      // the fight's over (ended by the teacher, or won a while ago): the class Muddle leaves the top bar
      if (ev.classBoss === null && classBossRef.current) {
        classBossRef.current = null;
        setClassBoss(null);
      }
      if (ev.classBoss) {
        const cb = ev.classBoss;
        const ui = gameUi(style.id, style.language);
        if (cb.reward) tellClass(ui.classBossBeaten(cb.reward), 6000);
        else if (cb.on && !classBossRef.current) tellClass(ui.classBossHint, 6000);
        else if (cb.hit) tellClass(ui.classBossHit);
        classBossRef.current = cb.on || cb.reward ? { left: cb.left, beaten: cb.beaten, on: cb.on } : null;
        setClassBoss(classBossRef.current);
        if (sound && cb.hit) sfx.bossHit(1);
      }
      if (ev.fireflies) {
        if (sound) sfx.caughtFireflies(ev.fireflies);
        setFireflies((n) => n + ev.fireflies!);
        setCaught({ n: ev.fireflies, key: Date.now() });
      }
      if (ev.caught?.length) setPerched((p) => [...p, ...ev.caught!]);
      // the rival storming off, the Muddle's hit: said before Gloam's own line (or instead of it)
      const said = ev.game?.said ?? [];
      const gloamSaysIt = said.some((l) => l.who === "gloam" && l.text === ev.reply);
      if (said.length && !ev.clicked.length && (gloamSaysIt || !ev.reply)) {
        setThinking(null);
        setFinished(ev.finished);
        setShown(ev.understanding);
        setEmotion(ev.emotion);
        if (ev.checkpoints) setCheckpoints(ev.checkpoints);
        setTalking(true);
        if (talkTimer.current) clearTimeout(talkTimer.current);
        talkTimer.current = setTimeout(() => setTalking(false), Math.min(6000, said.map((l) => l.text).join(" ").length * 24 + 200));
        setEntries((xs) => [...xs, ...saidEntries(said, ev.emotion), ...beatsFor(ev.understanding)]);
        if (sound) pip();
        setStatus("ready");
        if (ev.finished) setPhase("ending");
        return;
      }
      if (said.length) setEntries((xs) => [...xs, ...saidEntries(said.filter((l) => l.who !== "gloam"), ev.emotion)]);
      // During a big moment, keep Gloam's "oh no." showing until its line lands at the peak
      setThinking(ev.clicked.length ? pickLine(style.lines.clicking, fill, []) : null);
      setFinished(ev.finished);
      if (ev.recap) setRecap(ev.recap);
      if (ev.feats) setFeats(ev.feats);
      if (ev.gloam) setGloam(ev.gloam);
      if (ev.levelUp && ev.gloam) {
        setLevelUp(ev.gloam);
        // a beat after the eureka chime, Gloam's level-up fanfare lands — two moments, not one muddled one
        if (sound) setTimeout(() => sfx.levelUp(), 450);
      }
      if (ev.clicked.length) {
        const concept = lesson.concepts.find((c) => c.id === ev.clicked[0]);
        const firstEver = lesson.concepts.every((c) => (shownRef.current[c.id] ?? 0) < 3);
        pending.current = { reply: ev.reply, emotion: ev.emotion, understanding: ev.understanding, checkpoints: ev.checkpoints, followUp: ev.followUp, after: ev.game?.after, recalled: ev.recalled, recalledSeed: ev.recalledSeed };
        setFlash(ev.clicked[0]);
        setMoment({
          key: Date.now(),
          conceptName: concept?.name ?? "something new",
          size: firstEver || ev.finished ? "full" : "short",
          final: ev.finished,
        });
      } else {
        showReply(ev.reply, ev.emotion, ev.understanding, ev.checkpoints);
        // the moat: a real cross-lesson callback just landed — glow their charm a beat after the words start
        if (ev.recalled) {
          setTimeout(() => setRecalled({ concept: ev.recalled!, seed: ev.recalledSeed ?? 0, key: Date.now() }), 650);
          if (sound) sfx.swish();
        }
        if (ev.game?.after?.length) setEntries((xs) => [...xs, ...saidEntries(ev.game!.after!, "confused")]);
        // a candle rose but didn't fully light: a brief flash AND a flare across the world, scaled to how much
        // it moved — so every real step of understanding lands as a moment, not a quiet tick
        const risen = (ev.improved ?? []).filter((id) => (ev.understanding[id] ?? 0) < 3);
        const rose = risen[0];
        if (rose) {
          setFlash(rose);
          setImpact({
            strength: Math.min(0.8, 0.45 + risen.length * 0.15),
            kind: ev.impactKind ?? "nudge",
            concept: lesson.concepts.findIndex((c) => c.id === rose),
            key: Date.now(),
          });
          setTimeout(() => setFlash((f) => (f === rose ? null : f)), 1100);
        } else if (ev.miss) {
          // a real on-topic try that moved no candle: Gloam slumps gently ("hm, not quite"). ev.miss is only true
          // for on-topic explaining with no candle movement, so this never fires on chatter/off-topic/paste/safety.
          setMissReact({ key: Date.now() });
        }
        if (sound) pip();
        setStatus("ready");
      }
    },
    [lesson.concepts, showReply, sound, style, fill, saidEntries, beatsFor, tellClass],
  );

  const send = useCallback(
    async (text: string, pasted = false, action?: Action) => {
      if (!sessionId) return;
      lastMessage.current = { text, pasted };
      setStatus("thinking");
      setThinking(pickLine(style.lines.thinking, fill, []));

      let gotReply = false;
      try {
        const res = await fetch("/api/companion", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          // in test mode, pasted answers are allowed to teach Gloam (only works while developing)
          body: JSON.stringify({ sessionId, message: text, pasted: test ? false : pasted, test, ...(action ? { action } : {}) }),
        });
        if (res.status === 423) {
          setThinking(null);
          setStatus("paused");
          return;
        }
        if (res.status === 429) {
          // far too many messages, far too fast: Gloam asks for one at a time (nothing is lost)
          setThinking(null);
          setEntries((xs) => [...xs, { id: nextId(), kind: "gloam", text: style.copy.slowDown, emotion: "sheepish", fresh: true }]);
          setStatus("ready");
          return;
        }
        if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let nl: number;
          while ((nl = buffer.indexOf("\n")) >= 0) {
            const line = buffer.slice(0, nl).trim();
            buffer = buffer.slice(nl + 1);
            if (!line) continue;
            const ev = JSON.parse(line);
            if (ev.type === "queued") {
              // a busy class: Gloam says where it is in line, in its own voice
              setThinking(style.copy.queued(ev.ahead));
            } else if (ev.type === "judged") {
              // Gloam reacts before it has the words: you can SEE it start to get it
              if (ev.clicked.length) setThinking(pickLine(style.lines.clicking, fill, []));
              else if (ev.improved.length) setThinking(pickLine(style.lines.almost, fill, []));
              // the pre-verbal "oh—": a tiny perk the instant the judge sees progress, before the reply text
              if (ev.clicked.length || ev.improved.length) {
                setPreverbal({ key: Date.now() });
                if (sound) sfx.swish();
              }
            } else if (ev.type === "reply") {
              gotReply = true;
              onReply(ev);
            } else if (ev.type === "offline") {
              throw new Error("offline");
            }
          }
        }
        if (!gotReply) throw new Error("no reply");
      } catch {
        setThinking(null);
        setStatus("offline");
        setEmotion("asleep");
      }
    },
    [sessionId, style, fill, onReply, test, sound],
  );

  /** TEST MODE: teach the next idea (or everything) instantly, through the real save path */
  const skipAhead = useCallback(
    async (all: boolean) => {
      if (!sessionId || status !== "ready" || moment) return;
      setStatus("thinking");
      const r = await fetch("/api/dev/teach", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessionId, all }) }).catch(() => null);
      if (!r?.ok) return setStatus("ready");
      setEntries((xs) => [...xs, { id: nextId(), kind: "student", text: all ? "(test mode: taught everything)" : "(test mode: taught the next idea)" }]);
      onReply(await r.json());
    },
    [sessionId, status, moment, onReply],
  );

  const teach = useCallback(
    (text: string, pasted = false) => {
      const clean = text.trim();
      if (!clean || status !== "ready") return false;
      setEntries((xs) => [...xs, { id: nextId(), kind: "student", text: clean }]);
      void send(clean, pasted);
      return true;
    },
    [status, send],
  );

  /** A move in a challenge that isn't typing: tap a notebook line, put the cards in order, stop Gloam, skip it. `said` is how it reads in the conversation. */
  const act = useCallback(
    (action: Action, said: string) => {
      if (status !== "ready" || moment) return false;
      setEntries((xs) => [...xs, { id: nextId(), kind: "student", text: said }]);
      void send(said, false, action);
      return true;
    },
    [status, moment, send],
  );

  const retry = useCallback(async () => {
    const health = await checkHealth();
    if (!health.online) {
      setOfflineTries((n) => n + 1);
      return;
    }
    setOfflineTries(0);
    setEmotion("curious");
    const last = entries[entries.length - 1];
    if (last?.kind === "student" && lastMessage.current) void send(lastMessage.current.text, lastMessage.current.pasted);
    else setStatus("ready");
  }, [entries, send]);

  // The peak of a eureka moment: light the candle and let Gloam speak
  const onPeak = useCallback(() => {
    const p = pending.current;
    if (!p) return;
    setEurekaTick((t) => t + 1);
    setThinking(null);
    if (sound) chime(finished);
    showReply(p.reply, p.emotion, p.understanding, p.checkpoints);
    // the moat, at the peak: their brass charm rises beside Gloam as it says the callback out loud (z-40, above the
    // cinematic). A beat after the word lands, so the eye goes word → charm.
    if (p.recalled) {
      const concept = p.recalled;
      const seed = p.recalledSeed ?? 0;
      setTimeout(() => {
        setRecalled({ concept, seed, key: Date.now() });
        if (sound) sfx.swish();
      }, 700);
    }
  }, [showReply, sound, finished]);

  const onMomentDone = useCallback(() => {
    const wasFinal = moment?.final;
    const followUp = pending.current?.followUp;
    const after = pending.current?.after;
    // (the recalled charm is raised at the eureka peak in onPeak, synced with Gloam's spoken callback)
    // after the big moment: the Muddle arrives for the boss fight
    if (after?.length) {
      pending.current = null;
      setMoment(null);
      setFlash(null);
      setEmotion("confused");
      if (followTimer.current) clearTimeout(followTimer.current);
      followTimer.current = setTimeout(() => {
        setEntries((xs) => [...xs, ...saidEntries(after, "confused")]);
        setStatus("ready");
      }, 900);
      return;
    }
    pending.current = null;
    setMoment(null);
    setFlash(null);
    setEmotion("proud");
    if (wasFinal) setPhase("ending");
    if (!followUp || wasFinal) return setStatus("ready");
    // a beat to enjoy the light, then Gloam's straight on to the next thing it's confused about (no waiting)
    if (followTimer.current) clearTimeout(followTimer.current);
    followTimer.current = setTimeout(() => {
      setEmotion("curious");
      setTalking(true);
      if (talkTimer.current) clearTimeout(talkTimer.current);
      talkTimer.current = setTimeout(() => setTalking(false), Math.min(6000, followUp.length * 24 + 200));
      setEntries((xs) => [...xs, { id: nextId(), kind: "gloam", text: followUp, emotion: "curious", fresh: true }]);
      setStatus("ready");
    }, 900);
  }, [moment, saidEntries]);

  const typed = useCallback(() => {
    setTypingTick((t) => t + 1);
    setListening(true);
    if (listenTimer.current) clearTimeout(listenTimer.current);
    listenTimer.current = setTimeout(() => setListening(false), 2200);
  }, []);

  const startOver = useCallback(async () => {
    safeStorage(() => localStorage.removeItem(sessionKey(lesson.id)), undefined);
    const session = await loadSession(lesson.id, true);
    if (!session) return;
    setMoment(null);
    setRecap(null);
    applySession(session);
    setPhase("intro");
  }, [lesson.id, applySession]);

  const toggleSound = useCallback(() => {
    setAccess({ sound: !sound });
    if (!sound) pip();
  }, [sound]);

  // "still here", for the teacher's live view (only does anything for a student signed in to a class)
  useEffect(() => {
    const ping = () => void fetch("/api/me?ping").catch(() => undefined);
    ping();
    const t = setInterval(ping, 45_000);
    return () => clearInterval(t);
  }, []);

  // ---------- Gloam's mood right now ----------
  const mood: GloamMood = useMemo(() => {
    if ((status === "offline" || status === "paused") && phase !== "title") return "asleep";
    if (phase === "title") return resumable ? "proud" : "asleep";
    if (status === "thinking" && !moment) {
      if (thinking && (style.lines.clicking.includes(thinking) || style.lines.almost.includes(thinking))) return "curious";
      return "thinking";
    }
    if (listening && status === "ready" && phase === "teach") return "listening";
    return emotion;
  }, [status, phase, resumable, moment, thinking, listening, emotion, style]);

  return {
    phase,
    setPhase,
    status,
    offlineTries,
    entries,
    shown,
    light,
    mood,
    setEmotion,
    thinking,
    moment,
    eurekaTick,
    flash,
    sound,
    finished,
    recap,
    feats,
    resumable,
    typingTick,
    impact,
    preverbal,
    alarm,
    missReact,
    recalled,
    gloamSaid,
    checkpoints,
    gloam,
    levelUp,
    clearLevelUp: () => setLevelUp(null),
    skipAhead,
    talking,
    bounce: POSES[mood].bounce,
    start,
    finishIntro,
    teach,
    act,
    encounter,
    fireflies,
    dressed,
    classBoss,
    classNews,
    caught,
    perched,
    gameEvent,
    bossTicks,
    typed,
    retry,
    onPeak,
    onMomentDone,
    startOver,
    toggleSound,
  };
}

export type TeachSession = ReturnType<typeof useTeachSession>;
