"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { BossMoments } from "@/components/encounters/BossMoments";
import { ClassBossMark } from "@/components/encounters/ClassBossMark";
import { Jar } from "@/components/encounters/Jar";
import { LanternMoths } from "@/components/moth/LanternMoths";
import { Rival } from "@/components/encounters/Rival";
import { EurekaMoment } from "@/components/scene/EurekaMoment";
import { getAgeStyle, pickLine } from "@/lib/age-styles";
import { step } from "@/lib/sound";
import { adoptAccess, forgetAccount } from "@/lib/access/store";
import type { AccessPatch } from "@/lib/access/settings";
import { WaysToPlay } from "@/components/access/WaysToPlay";
import { useTestMode } from "@/lib/testMode";
import { TestPanel } from "./TestPanel";
import { TrailMap } from "./TrailMap";
import { useCalmMotion } from "@/lib/useCalmMotion";
import { useRem, useWordsTop } from "@/lib/useWordsTop";
import type { ClientLesson } from "@/lib/lesson/types";
import type { Reward } from "@/lib/teacher/rewards";
import { DialogueBand, IntroBand } from "./DialogueBand";
import { EndingPanel, HelpDialog, LogDrawer, PauseMenu, StoryCaption, TitleScreen, TopBar, type Account } from "./Overlays";
import { ChapterCard, LevelUpCard, RecallCharm, TravelQuip } from "./JourneyMoments";
import { Stage, type GloamBox } from "./Stage";
import { FilmGrain } from "@/components/ui/FilmGrain";
import { useTeachSession } from "./useTeachSession";

type Overlay = null | "pause" | "help" | "log" | "map" | "access";

const WIDE = "(min-width: 56rem)";
function useWide() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(WIDE);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}

/**
 * The whole game: title → intro → teaching → ending, plus pause, help and the conversation log.
 * Everything visual and every word comes from the lesson's age style.
 */
export function GameScreen({ lesson, account = "preview", access = null, reward = null, scripted = false }: { lesson: ClientLesson; account?: Account; access?: { own: AccessPatch | null; accommodations: AccessPatch | null } | null; reward?: Reward | null; scripted?: boolean }) {
  const router = useRouter();
  const style = getAgeStyle(lesson.ageStyle, lesson.language);
  const test = useTestMode();
  const s = useTeachSession(lesson, style, test);
  const [dozeTick, setDozeTick] = useState(0);
  const wide = useWide();
  const calm = useCalmMotion();
  // Screen readers hear a candle grow ("the tilt: flickering"), the way sighted students see it
  const [heard, setHeard] = useState("");
  const before = useRef(s.shown);
  useEffect(() => {
    const was = before.current;
    before.current = s.shown;
    const grew = lesson.concepts.filter((c) => (s.shown[c.id] ?? 0) > (was[c.id] ?? 0));
    if (grew.length) void Promise.resolve().then(() => setHeard(grew.map((c) => `${c.name}: ${style.copy.levelWords[s.shown[c.id] ?? 0]}`).join(". ")));
  }, [s.shown, lesson.concepts, style]);
  // a signed-in student's Ways to play come from their account; practice and previews keep this device's
  useEffect(() => (account === "student" ? adoptAccess(access) : forgetAccount()), [account, access]);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [caption, setCaption] = useState<string | null>(null);
  const [gloamBox, setGloamBox] = useState<GloamBox | null>(null);
  const litCount = lesson.concepts.filter((c) => s.shown[c.id] === 3).length;

  // ---- the adventure ----
  const world = style.look.world;
  // one shrine per idea, in lesson order. Gloam waits at the first idea it doesn't get yet,
  // and only sets off for it once the "I get it" moment has played
  const levels = lesson.concepts.map((c) => s.shown[c.id] ?? 0);
  const firstUnlit = levels.findIndex((l) => l < 3);
  const nextStop = firstUnlit === -1 ? levels.length : firstUnlit;
  const [walkLit, setWalkLit] = useState(nextStop);
  useEffect(() => {
    if (s.moment) return;
    const t = setTimeout(() => setWalkLit(nextStop), 0);
    return () => clearTimeout(t);
  }, [nextStop, s.moment]);
  const [quip, setQuip] = useState<string | null>(null);
  // Gloam is walking between shrines (reactive, for the one-thing-at-a-time sequencer): while it walks it mutters
  // its travel quip, so its (now-stale) reply bubble yields the near-Gloam zone until it arrives and speaks again
  const [walking, setWalking] = useState(false);
  // the finale: Gloam walks to the overlook first, then the journal opens
  const [finaleArrived, setFinaleArrived] = useState(false);
  const walkingNow = useRef(false);
  const stepTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => void (stepTimer.current && clearInterval(stepTimer.current)), []);
  // The finale journal is driven by Gloam's REAL arrival at the overlook (onWalking(false) → finaleArrived
  // below). This effect is only the backstop: if Gloam is already there (a finished lesson reopened, or
  // reduced-motion snapped it in place) arrival never fires, so open soon; the walking branch is pure insurance
  // in case an arrival callback is ever lost — kept well above the longest finale walk, but never a long freeze.
  useEffect(() => {
    if (s.phase !== "ending" || finaleArrived) return;
    const t = setTimeout(() => setFinaleArrived(true), walkingNow.current ? 3500 : 1400);
    return () => clearTimeout(t);
  }, [s.phase, finaleArrived]);
  const [chapter, setChapter] = useState<number | null>(null);
  const saidQuips = useRef<string[]>([]);
  const arrivedAt = useRef(walkLit);
  const onWalking = useCallback(
    (walking: boolean) => {
      if (!world) return;
      walkingNow.current = walking;
      setWalking(walking);
      // soft footsteps while Gloam walks (only if sound is on)
      if (stepTimer.current) clearInterval(stepTimer.current);
      if (walking && s.sound) stepTimer.current = setInterval(step, 340);
      if (walking) {
        const line = pickLine(world.travel, { topic: lesson.topic, question: "" }, saidQuips.current);
        saidQuips.current = [...saidQuips.current.slice(-3), line];
        setQuip(line);
        return;
      }
      setTimeout(() => setQuip(null), 1800);
      if (walkLit >= lesson.concepts.length) setTimeout(() => setFinaleArrived(true), 900);
      // arrived at a new shrine: a new chapter — a quick cinematic title flash, then it clears so Gloam's words
      // have the stage to themselves (used to linger 5.2s and overlap the speech bubble = clutter)
      if (walkLit > arrivedAt.current && walkLit < lesson.concepts.length) {
        setChapter(walkLit + 1);
        setTimeout(() => setChapter(null), 3200);
      }
      arrivedAt.current = walkLit;
    },
    [world, lesson.topic, lesson.concepts.length, walkLit, s.sound],
  );
  const beat = lesson.storyBeats[Math.min(lesson.storyBeats.length - 1, Math.round((walkLit / Math.max(1, lesson.concepts.length)) * (lesson.storyBeats.length - 1)))];
  // each level gets its own line (no randomness while rendering)
  const levelLine = style.lines.levelUp[(s.levelUp?.level ?? 0) % style.lines.levelUp.length];

  // ---- one-thing-at-a-time sequencer (presentation only; never touches the turn/progress state machine) ----
  // At the lantern-light beat, several journey overlays can fire together (the eureka, the level-up card, a new
  // chapter's title, Gloam's reply bubble, its walking quip). They are choreographed into a single order so only
  // ONE shows at a time, each clearing before the next: eureka → level-up → chapter title → Gloam speaks.
  const showMoment = !!s.moment; // the eureka cinematic owns the stage
  const showLevelUp = !!s.levelUp && !showMoment; // then the lantern-grew card has its own beat
  const showChapter = chapter !== null && !showMoment && !showLevelUp; // then the chapter title flashes alone
  // Gloam's speech bubble waits behind all of the above (and behind an open challenge's card), so it lands last.
  // While Gloam is walking between shrines it mutters its quip instead, so the stale reply bubble yields the
  // near-Gloam zone (no bubble + quip stacked) and fades back in once Gloam arrives and speaks.
  const showQuip = s.phase === "teach" && !showChapter && !showLevelUp && !s.moment && (walking || !s.talking) ? quip : null;
  const holdSpeech = world ? showChapter || showLevelUp || (chapter !== null && !s.encounter) || (walking && !s.encounter) : false;
  // The opening shot: the camera starts on the sky and cranes down into the valley
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setOpened(true), 350);
    return () => clearTimeout(t);
  }, []);
  const steps = useMemo(() => style.copy.intro(lesson.topic, lesson.concepts.length), [style, lesson.topic, lesson.concepts.length]);

  // The camera, per shot. focus = where Gloam stands across the screen, groundAt = where the ground sits down it.
  const shot =
    s.phase === "title" || s.phase === "loading"
      ? { focus: wide ? 0.66 : 0.5, groundAt: !opened ? 1.05 : wide ? 0.8 : 0.56, scale: wide ? 0.9 : 0.7 }
      : s.phase === "ending"
        ? { focus: wide ? 0.29 : 0.5, groundAt: wide ? 0.74 : 0.5, scale: 1 }
        : // the boss fight: Gloam steps left to face the Muddle across the valley
          s.encounter?.kind === "boss" && wide
          ? { focus: 0.3, groundAt: 0.6, scale: 1 }
          : { focus: 0.5, groundAt: wide ? 0.6 : 0.5, scale: 1 };
  const focus = shot.focus;
  // where the words below Gloam start (the teach box, the intro, the recap; the title on narrow screens):
  // Gloam stands above them, and under the top bar while teaching
  const [wordsRef, wordsTop] = useWordsTop();
  const rem = useRem();
  const ceiling = s.phase === "teach" || s.phase === "intro" ? rem * 5 : 12;

  // Story beats float over the scene for a few seconds. Keyed on the entry's stable id + text, NOT the entry
  // object: other turns remap the entries array (e.g. flipping `fresh`), which makes a new object for the same
  // logical entry — keying on identity would re-fire this and reset the 6.5s timer mid-caption.
  const lastEntry = s.entries[s.entries.length - 1];
  const storyText = lastEntry?.kind === "story" ? lastEntry.text : null;
  const storyId = lastEntry?.kind === "story" ? lastEntry.id : null;
  useEffect(() => {
    if (s.phase !== "teach" || storyText == null) return;
    const show = setTimeout(() => setCaption(storyText), 0);
    const hide = setTimeout(() => setCaption(null), 6500);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [storyId, storyText, s.phase]);

  // Escape pauses while teaching
  useEffect(() => {
    if (s.phase !== "teach" || overlay || s.moment) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOverlay("pause");
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [s.phase, overlay, s.moment]);

  // a student in a class goes back to their Gloam's home; everyone else to the title screen
  const toTitle = () => {
    setOverlay(null);
    if (account === "student") return router.push("/me");
    s.setPhase("title");
  };

  // Gloam keeps its eyes on the student while they teach — looking down toward the composer, so it reads as
  // genuinely listening (the rig already leans in; with no target it just glances at the sky). Chromebook-safe:
  // this only changes when Gloam moves or the turn flips, never per keystroke.
  const gazeAt =
    s.phase === "teach" && !s.moment && s.status === "ready" && gloamBox
      ? { x: Math.max(-1, Math.min(1, ((gloamBox.stageW * 0.5 - gloamBox.cx) / gloamBox.stageW) * 1.1)), y: 0.6 }
      : null;

  // the pre-verbal "oh—" fires on the judge (before the reply), then the real kinded flare on the reply.
  // whichever is newer drives the one impact channel; the pre-verbal is a small nudge-perk.
  const preKey = s.preverbal?.key ?? 0;
  const impKey = s.impact?.key ?? 0;
  const preWins = preKey > impKey;
  const impactTick = Math.max(preKey, impKey);
  const impactStrength = preWins ? 0.32 : s.impact?.strength ?? 0;
  const impactKind = preWins ? "nudge" : s.impact?.kind ?? "nudge";
  const impactConcept = preWins ? -1 : s.impact?.concept ?? -1;

  return (
    <div
      data-age-style={style.id}
      lang={style.language ?? "en"}
      data-screen={s.moment ? "moment" : s.status}
      data-phase={s.phase}
      className="relative h-dvh overflow-hidden bg-bg text-ink"
    >
      <div className="absolute inset-0">
        <Stage
          style={style}
          mood={s.mood}
          brightness={s.light}
          concepts={lesson.concepts}
          understanding={s.shown}
          flash={s.flash}
          typingTick={s.typingTick}
          eurekaTick={s.eurekaTick}
          impactTick={impactTick}
          impactStrength={impactStrength}
          impactKind={impactKind}
          impactConcept={impactConcept}
          missReactTick={s.missReact?.key ?? 0}
          alarmTick={s.alarm?.key ?? 0}
          lookAt={gazeAt}
          focus={focus}
          groundAt={shot.groundAt}
          gloamScale={shot.scale}
          showCandles={s.phase !== "title" && s.phase !== "loading"}
          onGloamBox={setGloamBox}
          floor={opened ? wordsTop : null}
          ceiling={ceiling}
          stand={!wide}
          journey={{
            talking: s.talking,
            waiting: s.phase === "teach" && s.status === "ready" && !s.moment,
            level: s.gloam.level,
            levels,
            stop: walkLit,
            onWalking,
            dozeTick,
            outfit: s.dressed,
            // the boss fight: the Muddle gathers in the valley, and shrinks with every wrong idea cleared
            boss: {
              on: s.encounter?.kind === "boss",
              left: s.encounter?.kind === "boss" ? 1 - s.encounter.round / Math.max(1, s.encounter.rounds) : 0,
              hitTick: s.bossTicks.hit,
              missTick: s.bossTicks.miss,
              combo: s.encounter?.kind === "boss" ? s.encounter.combo : 0,
            },
          }}
        >
          {(s.phase === "teach" || s.phase === "intro") && <TopBar
              style={style}
              lesson={lesson}
              levels={levels}
              current={world ? walkLit : litCount}
              onPause={() => setOverlay("pause")}
              // the game layer: Gloam's jar (only once there's a firefly in it)
              // and the whole-class boss, while the teacher has it on the projector
              jar={
                s.fireflies > 0 || s.classBoss ? (
                  <>
                    {s.classBoss && <ClassBossMark style={style} boss={s.classBoss} news={s.classNews} />}
                    {s.fireflies > 0 && <Jar style={style} count={s.fireflies} caught={s.caught} gloam={gloamBox} />}
                  </>
                ) : undefined
              }
            />}
          {/* non-world story caption waits for the eureka to clear, so it never stacks on top of the cinematic */}
          <StoryCaption text={s.phase === "teach" && !world && !showMoment ? caption : null} />
          {world && <TravelQuip text={showQuip} gloam={gloamBox} />}
          {world && <ChapterCard style={style} chapter={s.phase === "teach" && showChapter ? chapter : null} total={lesson.concepts.length} beat={beat} episode={chapter ? lesson.concepts[chapter - 1]?.chapter : undefined} />}
          <LevelUpCard style={style} level={showLevelUp ? s.levelUp!.level : null} line={levelLine} onDone={s.clearLevelUp} />
          {/* the moths this lesson's teaching has drawn in: they fly up and perch at Gloam's lantern, and stay */}
          {s.phase === "teach" && <LanternMoths moths={s.perched} gloam={gloamBox} lowercase={style.voice.lowercase} />}
          {/* THE MOAT: Gloam recalled an idea they taught it in an earlier lesson — their brass charm lights up */}
          {s.phase === "teach" && <RecallCharm recalled={s.recalled} lowercase={style.voice.lowercase} />}
          {/* the game layer: the rival, in the world beside Gloam */}
          {s.phase === "teach" && <Rival s={s} style={style} gloam={gloamBox} />}
          <EurekaMoment moment={s.moment} style={style} x={focus} onPeak={s.onPeak} onDone={s.onMomentDone} />
          <AnimatePresence>
            {s.phase === "title" && <TitleScreen
                key="title"
                style={style}
                lesson={lesson}
                resumable={s.resumable}
                account={account}
                onStart={s.start}
                onHelp={() => setOverlay("help")}
                onGo={(href) => router.push(href)}
                gloam={gloamBox}
                scripted={scripted}
                wordsRef={wide ? undefined : wordsRef}
              />}
          </AnimatePresence>
          {s.phase === "ending" && s.recap && (!world || finaleArrived) && (
            <EndingPanel
              style={style}
              recap={s.recap}
              feats={s.feats}
              gloam={s.gloam}
              // coding-centre: offer the printable parent note only on coding lessons (school lessons unchanged)
              lessonTitle={lesson.subject?.startsWith("Coding") ? lesson.title : undefined}
              // coding-centre rewards: a big "you earned it" screen for a centre ninja when rewards are on (null otherwise)
              reward={reward}
              onKeepTalking={() => s.setPhase("teach")}
              onTeachAgain={s.startOver}
              onNightfall={account === "student" ? () => router.push("/dream") : undefined}
              onTitle={toTitle}
              titleLabel={account === "student" ? style.copy.toMyGloam : undefined}
              wordsRef={wide ? undefined : wordsRef}
            />
          )}
        </Stage>
      </div>

      {/* the painted frame: grain + vignette over the valley, so teaching feels like a hand-painted scene */}
      <FilmGrain />

      {s.phase === "intro" && <IntroBand s={s} style={style} steps={steps} gloam={gloamBox} wide={wide} wordsRef={wordsRef} />}
      {s.phase === "teach" && (
        <DialogueBand
          s={s}
          style={style}
          gloam={gloamBox}
          wide={wide}
          onOpenLog={() => setOverlay("log")}
          wordsRef={wordsRef}
          dockTop={wordsTop}
          // one thing at a time: while the level-up card or a new chapter's title is on screen (and there's no
          // challenge open), hold Gloam's speech bubble so each lands cleanly, then the bubble fades in after
          holdSpeech={holdSpeech}
        />
      )}
      {/* the boss fight's title and hit flashes, over everything (Gloam's speech panel too) */}
      {s.phase === "teach" && <BossMoments s={s} style={style} />}
      {test && s.phase === "teach" && (
        <TestPanel onNext={() => void s.skipAhead(false)} onAll={() => void s.skipAhead(true)} onDoze={() => setDozeTick((t) => t + 1)} disabled={s.status !== "ready" || !!s.moment || s.finished} />
      )}

      <p className="sr-only" aria-live="polite">
        {heard}
      </p>

      {/* fade in from black, like the start of a film */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-50 bg-black"
        initial={{ opacity: calm ? 0 : 1 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 2.4, ease: [0.4, 0, 0.2, 1], delay: 0.2 }}
      />

      <AnimatePresence>
        {overlay === "pause" && (
          <PauseMenu
            key="pause"
            style={style}
            onResume={() => setOverlay(null)}
            onHelp={() => setOverlay("help")}
            onLog={() => setOverlay("log")}
            onAccess={() => setOverlay("access")}
            onStartOver={() => {
              setOverlay(null);
              void s.startOver();
            }}
            onTitle={toTitle}
            titleLabel={account === "student" ? style.copy.toMyGloam : undefined}
            canSeeRecap={s.finished && !!s.recap}
            onRecap={() => {
              setOverlay(null);
              s.setPhase("ending");
            }}
            onMap={world ? () => setOverlay("map") : undefined}
          />
        )}
        {overlay === "access" && <WaysToPlay key="access" style={style} onClose={() => setOverlay("pause")} />}
        {overlay === "help" && <HelpDialog key="help" style={style} lesson={lesson} scripted={scripted} onClose={() => setOverlay(null)} />}
        {overlay === "log" && <LogDrawer key="log" style={style} entries={s.entries} onClose={() => setOverlay(null)} />}
        {overlay === "map" && world && <TrailMap key="map" style={style} world={world} concepts={lesson.concepts} levels={levels} stop={walkLit} onClose={() => setOverlay(null)} />}
      </AnimatePresence>
    </div>
  );
}
