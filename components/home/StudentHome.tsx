"use client";

import { gameUi } from "@/lib/age-styles/game-ui";
import { Props, StashDrawer } from "./Stash";
import { MothBoard } from "./MothBoard";
import { KeepsakeCord } from "./KeepsakeCord";
import { ClassQuest } from "./ClassQuest";
import { ArcadeGate } from "./ArcadeGate";
import { MarkOnGloam } from "./MarkOnGloam";
import { MarkDetail } from "./MarkDetail";
import { GloamCard } from "./GloamCard";
import { useRem, useWordsTop } from "@/lib/useWordsTop";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { WaysToPlayButton } from "@/components/access/WaysToPlay";
import { TravelQuip } from "@/components/game/JourneyMoments";
import { Stage, type GloamBox } from "@/components/game/Stage";
import { InkButton } from "@/components/ui/InkButton";
import { Sheet } from "@/components/ui/Sheet";
import { Wordmark } from "@/components/ui/Logo";
import { FilmGrain } from "@/components/ui/FilmGrain";
import { adoptAccess } from "@/lib/access/store";
import { getAgeStyle, type AgeStyleId } from "@/lib/age-styles";
import type { StudentHome as Home } from "@/lib/student/home";
import { dueLabel, dueStatus } from "@/lib/lesson/deadline";
import { useCalmMotion } from "@/lib/useCalmMotion";

/**
 * "Your Gloam": the student's home in their class. Gloam stands in the valley at its level
 * (its lantern grows with everything this student has taught it, and it shows off its tricks when idle),
 * the lessons their teacher gave them, and Gloam's journal of every idea they've taught it, all year.
 */
export function StudentHome({ home }: { home: Home }) {
  const style = getAgeStyle(home.ageStyle as AgeStyleId, home.language);
  const t = style.copy.home;
  const calm = useCalmMotion();
  const router = useRouter();
  const [gloamBox, setGloamBox] = useState<GloamBox | null>(null);
  const [wide, setWide] = useState(true);
  const [wordsRef, wordsTop] = useWordsTop();
  const rem = useRem();
  const [journal, setJournal] = useState(false);
  const [markOpen, setMarkOpen] = useState(false);
  const [showCard, setShowCard] = useState(false);
  const [mothsOpen, setMothsOpen] = useState(false);
  // Gloam's stash: what's bought and placed (it changes here, without a reload), and the newest, which drops in
  const [stash, setStash] = useState(home.stash);
  const [stashOpen, setStashOpen] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);
  const [line, setLine] = useState<string | null>(null);
  const level = home.gloam.level;
  const taught = home.journal.reduce((n, j) => n + j.ideas.length, 0);
  // the home wakes in sequence: each block catches light a beat after the last (stilled under reduced motion)
  const riseAt = (delay: number) =>
    calm ? {} : ({ initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] } } as const);
  // read the clock once after mount (null on the server) so a deadline label never differs between renders
  const [now, setNow] = useState<number | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time client-time read; no cascade
  useEffect(() => setNow(Date.now()), []);
  // a lesson past its deadline that this student never finished: Gloam has been waiting in the dark
  const behind = now != null && home.lessons.some((l) => !l.finished && l.dueAt != null && dueStatus(l.dueAt, now) === "overdue");

  // the header's height (it wraps with longer words or bigger text): Gloam's hello stays below it
  const header = useRef<HTMLElement>(null);
  const [headerH, setHeaderH] = useState(64);
  useEffect(() => {
    const el = header.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeaderH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // their Ways to play follow them from their account, whatever this Chromebook had before
  useEffect(() => adoptAccess(home.access), [home.access]);

  useEffect(() => {
    // the same breakpoint as the game: side by side with Gloam only when there's room (not a tablet held upright)
    const mq = window.matchMedia("(min-width: 56rem)");
    const update = () => setWide(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Gloam says hello (picked by level, so it changes as Gloam grows), then goes quiet.
  // if a lesson's deadline slipped by unfinished, Gloam says so instead — gently, and it stays up longer
  useEffect(() => {
    const over = home.lessons.some((l) => !l.finished && l.dueAt != null && dueStatus(l.dueAt, Date.now()) === "overdue");
    const hellos = t.hello(home.nickname);
    // the memory hook: Gloam greets by an idea this student taught it — rotating through its WHOLE year of
    // keepsakes, not just the last one, so a month-6 Gloam recalls a month-1 idea. A companion with history,
    // the one thing a mass-market game can't personalise. Falls back to the last concept, then the level hello.
    const memory = home.keepsakes.map((k) => k.concept).filter(Boolean);
    const recalled = memory.length ? memory[(level + taught) % memory.length] : home.lastConcept;
    const greeting = over
      ? t.overdue
      : recalled && home.metGloam && t.helloMemory
        ? t.helloMemory(home.nickname, recalled)
        : hellos[level % hellos.length];
    // stay up long enough to actually READ (and for read-aloud to finish speaking) — the memory-hook greeting is a
    // whole sentence, so scale the on-screen time to its length (gentle reading pace) with a floor that keeps a
    // short level-hello feeling exactly as unhurried as before. Overdue lines linger a little longer still.
    const showDelay = calm ? 0 : 1200;
    const readMs = Math.max(over ? 9800 : 5800, greeting.length * 65);
    const show = setTimeout(() => setLine(home.paused ? null : greeting), showDelay);
    const hide = setTimeout(() => setLine(null), showDelay + readMs);
    if (!home.metGloam) void fetch("/api/me", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ metGloam: true }) });
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [t, home.nickname, home.paused, home.metGloam, home.lessons, home.lastConcept, home.keepsakes, taught, level, calm]);

  const signOut = async () => {
    await fetch("/api/me", { method: "DELETE" });
    window.location.replace("/join");
  };

  return (
    <div data-age-style={style.id} lang={style.language ?? "en"} className="relative h-dvh overflow-hidden bg-bg text-ink">
      <div className="absolute inset-0">
        <Stage
          style={style}
          mood={home.paused ? "asleep" : behind ? "sheepish" : "curious"}
          // the lantern only ever shows understanding: it glows with what this student has taught it
          brightness={taught ? Math.min(0.9, 0.25 + level * 0.08) : 0}
          // the valley itself: a faint dawn that keeps growing with EVERYTHING taught all year (not the meter) —
          // the world this student has slowly been waking. Plus a smaller, shared layer from the WHOLE class's
          // light: one valley everyone lights together. Personal stays the bigger part; both cap gently.
          dawn={Math.min(0.28, Math.sqrt(taught) * 0.05) + Math.min(0.1, Math.sqrt(home.classLight.ideas) * 0.015)}
          concepts={[]}
          understanding={{}}
          flash={null}
          typingTick={0}
          eurekaTick={0}
          focus={wide ? 0.74 : 0.5}
          // on a phone, Gloam stands a little lower, so its hello has room under the header
          groundAt={wide ? 0.8 : 0.42}
          // (with things from its stash around it, Gloam stands a step back so they all fit)
          gloamScale={wide ? Math.max(0.66, 0.9 - stash.placed.length * 0.08) : Math.max(0.4, 0.5 - stash.placed.length * 0.02)}
          floor={wide ? null : wordsTop}
          ceiling={headerH + rem * 3.5}
          stand
          showCandles={false}
          onGloamBox={setGloamBox}
          journey={{ talking: !!line, waiting: !home.paused, level, levels: [], stop: 0, outfit: stash.dressed }}
        >
          <TravelQuip text={line} gloam={gloamBox} ceiling={headerH + 8} />
          {/* (on a wide screen the page's words are on the left: the things stay in the valley beside them) */}
          <Props placed={stash.placed} age={style.id} gloam={gloamBox} fresh={fresh} minX={wide && gloamBox ? Math.min(620, gloamBox.stageW * 0.52) : 0} />
        </Stage>
      </div>
      {/* the painted frame: fine grain + a soft vignette over the valley, so the scene reads hand-painted */}
      <FilmGrain />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgb(var(--t-scrim)/calc(0.92_+_var(--scrim-boost)))_0%,rgb(var(--t-scrim)/calc(0.75_+_var(--scrim-boost)))_42%,transparent_66%)] max-[56rem]:bg-[linear-gradient(180deg,transparent_0,transparent_calc(var(--words)-3rem),rgb(var(--t-scrim)/calc(0.85_+_var(--scrim-boost)))_calc(var(--words)-0.5rem),rgb(var(--t-scrim)/calc(0.96_+_var(--scrim-boost)))_100%)]"
        // narrow screens: the shading starts where the words do, so Gloam above them stays clear
        style={{ ["--words" as string]: `${wordsTop ?? 0.45 * 800}px` }}
      />

      {/* a soft top scrim so content scrolling up vanishes UNDER the header instead of colliding with the wordmark */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-10 h-24 bg-[linear-gradient(180deg,rgb(var(--t-scrim)/0.97)_0%,rgb(var(--t-scrim)/0.92)_44%,rgb(var(--t-scrim)/0.5)_66%,transparent_100%)]" />
      <header ref={header} className="absolute inset-x-0 top-0 z-10 flex flex-wrap items-center justify-between gap-x-3 px-5 py-3 min-[56rem]:px-[5vw]">
        <span className="text-lg text-ink">
          <Wordmark tone={style.look.tone} mark={false} />
        </span>
        <span className="flex flex-wrap items-center justify-end gap-1">
          <WaysToPlayButton style={style} />
          <InkButton variant="ghost" onClick={() => void signOut()}>
            {t.signOut}
          </InkButton>
        </span>
      </header>

      <main className="relative flex h-full flex-col justify-end-safe overflow-y-auto scroll-pt-24 px-5 pt-24 pb-8 max-[56rem]:absolute max-[56rem]:inset-x-0 max-[56rem]:top-[max(40dvh,calc(var(--head)+12rem))] max-[56rem]:bottom-0 max-[56rem]:h-auto max-[56rem]:pt-2 min-[56rem]:w-[min(620px,52vw)] min-[56rem]:justify-center-safe min-[56rem]:px-[5vw] min-[56rem]:pb-0"
        // (narrow screens: the scrolling box starts under the header, Gloam's hello and Gloam)
        style={{ ["--head" as string]: `${headerH}px` }}
      >
        <div ref={wide ? undefined : wordsRef}>
          <motion.div {...riseAt(0.08)}>
            <p className="text-sm font-bold text-ink-dim">{home.className}</p>
            <h1 className="mt-1 text-xl font-bold text-ink md:text-2xl">{t.title(home.nickname)}</h1>
            <p className="voice mt-2 text-md text-ink" style={{ ["--casual" as string]: 1, ["--slant" as string]: -6 }}>
              {t.level(level)}
            </p>
            <p className="mt-1 max-w-[44ch] text-sm text-ink-dim">{t.levelHint}</p>
          </motion.div>

          <motion.div {...riseAt(0.16)}>
            <MarkOnGloam style={style} taught={taught} calm={calm} onOpen={() => setMarkOpen(true)} />
            {home.classLight.classmates >= 2 && (
              <ClassQuest style={style} ideas={home.classLight.ideas} lit={home.classLight.lit} classmates={home.classLight.classmates} classmateLights={home.classLight.classmateLights} mostTaught={home.classLight.mostTaught} centre={home.centre} calm={calm} />
            )}
          </motion.div>

          {/* the way into The Long Dream: Gloam murmurs that it dreamed your ideas crooked — not a button, its voice */}
          {taught > 0 && t.dreamInvite && (
            <motion.div {...riseAt(0.2)}>
              <a
                href="/dream"
                className="voice mt-5 inline-block max-w-[42ch] text-md text-ink underline-offset-4 hover:underline"
                style={{ ["--casual" as string]: 1, ["--slant" as string]: -5 }}
              >
                {t.dreamInvite}
              </a>
            </motion.div>
          )}

          {home.paused && (
            <p role="status" className="mt-5 max-w-[44ch] rounded-md border border-dashed border-line px-4 py-3 text-sm font-bold text-ink">
              {t.paused}
            </p>
          )}

          <motion.div {...riseAt(0.24)}>
          <section aria-labelledby="lessons-title" className="mt-9">
            <h2 id="lessons-title" className="text-md font-bold text-ink">
              {t.lessonsTitle}
            </h2>
            {home.lessons.length === 0 ? (
              <p className="mt-2 max-w-[44ch] text-sm text-ink-dim">{t.noLessons}</p>
            ) : (
              <ul className="mt-2 divide-y divide-dashed divide-line border-y border-dashed border-line">
                {home.lessons.map((l) => (
                  <li key={l.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 py-4">
                    <div className="min-w-48 flex-1">
                      <p className="text-md font-bold text-ink">{l.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <Wicks lit={l.lit} total={l.ideas} />
                        <span className="text-sm text-ink-dim">{!l.started ? t.lessonNew : l.finished ? t.lessonDone : t.lessonProgress(l.lit, l.ideas)}</span>
                        {now != null && !l.finished && l.dueAt != null && <DueChip dueAt={l.dueAt} now={now} lang={style.language ?? "en"} />}
                      </div>
                    </div>
                    {home.paused ? null : (
                      <InkButton variant={l.finished ? "quiet" : "primary"} onClick={() => router.push(`/play/${encodeURIComponent(l.id)}`)}>
                        {!l.started ? t.start : l.finished ? t.visit : t.keepGoing}
                      </InkButton>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
          </motion.div>

          <motion.div {...riseAt(0.32)}>
          <section aria-labelledby="tricks-title" className="mt-6">
            <h2 id="tricks-title" className="text-md font-bold text-ink">
              {t.tricksTitle}
            </h2>
            {home.gloam.tricks.length ? (
              <ul className="mt-2 flex flex-wrap gap-2">
                {home.gloam.tricks.map((k) => (
                  <li
                    key={k}
                    className="voice rounded-full border border-line/70 bg-[color-mix(in_srgb,var(--t-chip)_42%,transparent)] px-3.5 py-1.5 text-sm text-ink shadow-[inset_0_1px_0_rgb(255_246_226/0.12),0_1px_2px_rgb(0_0_0/0.25)]"
                    style={{ ["--casual" as string]: 1 }}
                  >
                    {t.trickNames[k]}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 max-w-[44ch] text-sm text-ink-dim">{t.noTricks}</p>
            )}
          </section>
          </motion.div>

          <motion.div {...riseAt(0.4)}>
          <KeepsakeCord keepsakes={home.keepsakes} lowercase={style.voice.lowercase} />

          <div className="mt-8 flex flex-wrap gap-2.5">
            {/* the arcade doesn't open from a plain button: Gloam makes you do a secret lantern knock (randomized every time) */}
            <ArcadeGate label={t.arcade} jar={stash.jar} />
            <InkButton variant="quiet" onClick={() => setJournal(true)}>
              {t.journalTitle}
            </InkButton>
            <InkButton variant="quiet" onClick={() => setStashOpen(true)}>
              {gameUi(style.id, style.language).stashTitle}
            </InkButton>
            <InkButton variant="quiet" onClick={() => setMothsOpen(true)}>
              {style.voice.lowercase ? "moths" : "Moths"}
              {home.moths.length > 0 && <span className="ml-1.5 text-ink-dim">{home.moths.length}</span>}
            </InkButton>
            {taught > 0 && (
              <InkButton variant="quiet" onClick={() => setShowCard(true)}>
                {t.cardButton}
              </InkButton>
            )}
          </div>
          </motion.div>
        </div>
      </main>

      <AnimatePresence>{journal && <Journal key="journal" home={home} onClose={() => setJournal(false)} />}</AnimatePresence>
      <AnimatePresence>{markOpen && <MarkDetail key="mark" home={home} taught={taught} onClose={() => setMarkOpen(false)} onOpenCard={() => { setMarkOpen(false); setShowCard(true); }} />}</AnimatePresence>
      <AnimatePresence>{showCard && <GloamCard key="card" style={style} home={home} taught={taught} onClose={() => setShowCard(false)} />}</AnimatePresence>
      <AnimatePresence>{mothsOpen && <MothBoard key="moths" moths={home.moths} lowercase={style.voice.lowercase} onClose={() => setMothsOpen(false)} />}</AnimatePresence>
      <AnimatePresence>
        {stashOpen && (
          <StashDrawer
            key="stash"
            style={style}
            stash={stash}
            onChange={(next, bought) => {
              // something new to wear: Gloam puts it on (and has opinions about it)
              const wore = next.dressed.filter((d) => !stash.dressed.includes(d));
              setStash(next);
              // a new thing: close the drawer so it can be seen dropping in next to Gloam
              if (bought && next.placed.includes(bought)) {
                setFresh(bought);
                setStashOpen(false);
              }
              if (wore.length) {
                const lines = gameUi(style.id, style.language).wore;
                setStashOpen(false);
                setLine(lines[next.dressed.length % lines.length]);
                setTimeout(() => setLine(null), 5000);
              }
            }}
            onClose={() => setStashOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/** A small deadline tag on a lesson: calm when it's coming up, a warm warn colour once it's overdue. Never gold. */
function DueChip({ dueAt, now, lang }: { dueAt: number; now: number; lang: "en" | "fr" }) {
  const over = dueStatus(dueAt, now) === "overdue";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-bold ${over ? "bg-[var(--t-warn)]/15 text-[var(--t-warn)]" : "text-ink-dim"}`}
    >
      {dueLabel(dueAt, now, lang)}
    </span>
  );
}

/** One small candle per idea in a lesson: lit ones glow (gold = understanding), the rest wait.
 *  The SAME GPU-painted candle used on the teacher trail/dashboard (candle-body.webp + flame.webp, layer trick),
 *  so a student sees the exact candle their teacher does — never a separate hand-drawn SVG. */
function Wicks({ lit, total }: { lit: number; total: number }) {
  return (
    <span className="flex items-end gap-1" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => {
        const isLit = i < lit;
        return (
          <span key={i} className="relative inline-block" style={{ width: 11, height: 18 }}>
            {/* the painted wax candle; dim + grey until the idea has been taught */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/art/fx/candle-body.webp" alt="" draggable={false} className="absolute bottom-0 left-1/2 h-[62%] w-auto -translate-x-1/2 select-none" style={{ filter: isLit ? "none" : "grayscale(0.75) brightness(0.9)", opacity: isLit ? 1 : 0.75 }} />
            {isLit && (
              <span className="absolute left-1/2" style={{ bottom: "58%", height: "48%", transform: "translateX(-50%)", transformOrigin: "bottom center" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/art/fx/flame.webp" alt="" draggable={false} className="candle-flame block h-full w-auto select-none" />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

/** Gloam's journal: every idea this student has taught it, newest lesson first, in the blueprint's own words */
function Journal({ home, onClose }: { home: Home; onClose: () => void }) {
  const style = getAgeStyle(home.ageStyle as AgeStyleId, home.language);
  const t = style.copy.home;
  const calm = useCalmMotion();
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    close.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus?.({ preventScroll: true });
    };
  }, [onClose]);
  return (
    <motion.div className="fixed inset-0 z-30" role="dialog" aria-modal="true" aria-labelledby="journal-title">
      <motion.div className="absolute inset-0 bg-black/40" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
      <motion.section
        className="absolute inset-y-0 right-0 flex w-full flex-col p-3 min-[56rem]:w-[min(520px,44vw)]"
        initial={calm ? false : { x: 60, opacity: 0, rotate: 1.5 }}
        animate={{ x: 0, opacity: 1, rotate: 0 }}
        exit={calm ? undefined : { x: 40, opacity: 0, transition: { duration: 0.2 } }}
        transition={{ type: "spring", stiffness: 140, damping: 20 }}
      >
        <Sheet seed="home-journal" tone="slate" radius={22} className="flex min-h-0 flex-1 flex-col">
          <div className="flex h-[calc(100dvh-24px)] flex-col">
            <div className="flex-1 overflow-y-auto bg-[repeating-linear-gradient(180deg,transparent_0,transparent_31px,rgb(211_221_214/0.07)_31px,rgb(211_221_214/0.07)_32px)] px-6 pt-8 pb-4 md:px-8">
              <h2 id="journal-title" className="voice text-xl text-ink" style={{ ["--casual" as string]: 1, ["--voice-weight" as string]: 800, ["--slant" as string]: -4 }}>
                {style.voice.lowercase ? t.journalTitle.toLowerCase() : t.journalTitle}
              </h2>
              {home.journal.length === 0 && <p className="mt-4 text-sm text-ink-dim">{t.journalEmpty}</p>}
              {home.journal.map((j) => (
                <div key={j.lesson} className="mt-7">
                  <h3 className="text-sm font-bold text-ink-dim">{j.lesson}</h3>
                  <ul className="mt-3 space-y-4">
                    {j.ideas.map((idea) => (
                      <li key={idea.name} className="flex gap-3">
                        <Wicks lit={1} total={1} />
                        <span>
                          <span className="block text-sm font-bold text-ink">{idea.name}</span>
                          <span className="text-sm text-ink-dim">{idea.recap}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className="border-t border-dashed border-line px-6 py-4 md:px-8">
              <InkButton ref={close} onClick={onClose}>
                {style.copy.close}
              </InkButton>
            </div>
          </div>
        </Sheet>
      </motion.section>
    </motion.div>
  );
}
