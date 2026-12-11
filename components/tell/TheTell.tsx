"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Stage } from "@/components/game/Stage";
import type { GloamMood } from "@/components/gloam/poses";
import { getAgeStyle } from "@/lib/age-styles";
import * as sfx from "@/components/codex/sound";
import { TAKES, type Take } from "@/lib/tell/takes";
import { callbackFor, greetingFor, lastTitle, loadTellMemory, recordTell, streakOf, titleCount, today, type TellMemory } from "@/lib/tell/memory";
import { TellCard } from "./TellCard";

interface Reaction {
  cracked: boolean;
  roasted: boolean;
  emotion: GloamMood;
  line: string;
  title: string;
  titleReason: string;
}

type Phase = "angle" | "argue" | "reacting" | "result";

/** THE TELL — the public, no-login daily. The real painted valley and the real GPU Gloam rig. Gloam holds a dumb
 *  opinion with a bright, smug lantern; you get two swings to break it in one line. When you crack it, the screen
 *  flares, embers burst up, its lantern guts out, and the whole valley blooms — you took the light out of its
 *  smugness and spread it across the world. The light IS the meter. Never a bar. */
export function TheTell() {
  const reduce = useReducedMotion();
  const style = useMemo(() => getAgeStyle("senior"), []);

  // today's take, same for everyone that day — chosen at mount to dodge the hydration trap
  const [take, setTake] = useState<Take>(TAKES[0]);
  const [memory, setMemory] = useState<TellMemory>({ days: [] });
  const [greeting, setGreeting] = useState<string | null>(null);
  const [callback, setCallback] = useState<string | null>(null);
  const [nowDay, setNowDay] = useState<number | null>(null); // today's index, set client-side (keeps Date.now() out of prerender)
  /* eslint-disable react-hooks/set-state-in-effect -- one-time client-only daily pick + device memory */
  useEffect(() => {
    const day = Math.floor(Date.now() / 86_400_000);
    setNowDay(day);
    setTake(TAKES[((day % TAKES.length) + TAKES.length) % TAKES.length]);
    const mem = loadTellMemory();
    setMemory(mem);
    setGreeting(greetingFor(mem, day));
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const [phase, setPhase] = useState<Phase>("angle");
  const [angleId, setAngleId] = useState<string | null>(null);
  const [argument, setArgument] = useState("");
  const [swingsLeft, setSwingsLeft] = useState(2);
  const [reaction, setReaction] = useState<Reaction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sentWords, setSentWords] = useState(0);
  const [showCard, setShowCard] = useState(false);
  const [typingTick, setTypingTick] = useState(0);
  const [eurekaTick, setEurekaTick] = useState(0);
  const [crackFx, setCrackFx] = useState(0); // bumps on a crack, to fire the flash + ember burst
  const [muted, setMuted] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    sfx.setMuted(muted);
  }, [muted]);

  const angle = useMemo(() => take.angles.find((a) => a.id === angleId) ?? null, [take, angleId]);
  const cracked = reaction?.cracked ?? false;
  const done = cracked || (phase === "result" && swingsLeft <= 0);
  const streak = nowDay != null ? streakOf(memory, nowDay) : 0;
  const recentTitle = lastTitle(memory);
  const count = titleCount(memory);

  // light-as-meter: Gloam's lantern is its conviction (bright + smug → guttered when you crack it), and the valley
  // blooms (dawn) the moment its certainty breaks — your win spreads across the world
  const light = phase === "result" ? (cracked ? 0.06 : 0.75) : phase === "reacting" ? 0.5 : 0.72;
  const dawn = phase === "result" && cracked ? 0.9 : 0.08;

  const mood: GloamMood =
    phase === "result" && reaction ? reaction.emotion : phase === "reacting" ? "thinking" : phase === "argue" ? "listening" : "proud";

  const caption = phase === "result" && reaction ? reaction.line : take.intro;

  const pick = useCallback((id: string) => {
    sfx.pageTurn();
    setAngleId(id);
    setArgument("");
    setError(null);
    setPhase("argue");
  }, []);

  useEffect(() => {
    if (phase === "argue") inputRef.current?.focus();
  }, [phase]);

  const send = useCallback(async () => {
    const arg = argument.trim();
    if (!arg || !angle) return;
    sfx.strike();
    setPhase("reacting");
    setError(null);
    try {
      const res = await fetch("/api/tell", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ takeId: take.id, angleId: angle.id, argument: arg }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Gloam didn't catch that. Try again.");
      }
      const r = (await res.json()) as Reaction;
      setReaction(r);
      setSentWords(arg.split(/\s+/).filter(Boolean).length);
      setSwingsLeft((n) => n - 1);
      setPhase("result");
      // the device memory: Gloam remembers the titles it crowned you with, and references them next time
      const now = today();
      setCallback(callbackFor(memory, now));
      setMemory((m) => recordTell(m, { day: now, takeId: take.id, title: r.title, cracked: r.cracked }));
      if (r.cracked) {
        setEurekaTick((n) => n + 1); // the light wave rolls out across the valley
        setCrackFx((n) => n + 1); // flash + embers
        sfx.flare();
        window.setTimeout(() => sfx.resolve(), 220);
      } else {
        sfx.miss(); // Gloam, completely unbothered
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      setPhase("argue");
    }
  }, [argument, angle, take.id, memory]);

  const again = useCallback(() => {
    setReaction(null);
    setAngleId(null);
    setArgument("");
    setPhase("angle");
  }, []);

  return (
    <div data-age-style={style.id} className="relative min-h-dvh w-full overflow-hidden bg-bg text-ink" style={{ fontFamily: "var(--font-body)" }}>
      {/* the real painted world + the GPU Gloam rig */}
      <div className="absolute inset-0">
        <Stage
          style={style}
          mood={mood}
          brightness={light}
          dawn={dawn}
          concepts={[]}
          understanding={{}}
          flash={null}
          typingTick={typingTick}
          eurekaTick={eurekaTick}
          focus={0.5}
          groundAt={0.68}
          showCandles={false}
          journey={{ talking: phase === "reacting", waiting: phase === "angle" || phase === "argue", level: 0, levels: [], stop: 0 }}
        />
      </div>

      {/* legibility scrims — the bottom one is tall + strong so the controls always read over the lit Gloam */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-black/60 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[26rem] bg-gradient-to-t from-black/90 via-black/55 to-transparent" />

      {/* the crack cinematic: a gold flash + a burst of embers rising off Gloam */}
      <CrackFx key={crackFx} fire={crackFx > 0} reduce={!!reduce} />

      <div className="relative z-10 mx-auto flex min-h-dvh max-w-[620px] flex-col px-5 py-5">
        {/* header */}
        <div className="flex items-baseline justify-between">
          <span style={{ fontFamily: "var(--font-title)" }} className="text-[22px] font-semibold tracking-tight text-ink">
            the tell
          </span>
          <div className="flex items-center gap-3">
            <span className="text-[12px] text-ink-dim">a new take every day</span>
            <button
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? "turn sound on" : "turn sound off"}
              className="text-ink-dim transition-colors hover:text-ink"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" stroke="none" />
                {muted ? <path d="M17 9l4 6M21 9l-4 6" /> : <><path d="M16 8.5a5 5 0 0 1 0 7" /><path d="M18.5 6a8 8 0 0 1 0 12" /></>}
              </svg>
            </button>
          </div>
        </div>

        {/* the device memory ribbon: your streak + the last title Gloam crowned you with */}
        {(streak > 0 || recentTitle) && (
          <div className="mt-2 flex items-center justify-between gap-3 text-[11px] text-ink-dim [text-shadow:0_1px_6px_rgba(0,0,0,0.8)]">
            <span className="flex shrink-0 items-center gap-1.5">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--color-lantern)]/80 shadow-[0_0_6px_rgba(244,183,64,0.7)]" />
              {streak > 0 ? `day ${streak}` : "first tell"}
            </span>
            {recentTitle && (
              <span className="flex min-w-0 items-center gap-2">
                {count > 1 && <span className="shrink-0 text-ink-dim/70">{count} titles</span>}
                <span className="min-w-0 truncate rounded-full border border-[var(--color-lantern)]/25 px-2 py-0.5 text-[10px] text-[var(--color-lantern)]/80">{recentTitle}</span>
              </span>
            )}
          </div>
        )}

        {/* Gloam's line, set in a feathered halo so it reads over the lit rig without a boxy card */}
        <div className="mt-5 flex flex-col items-center">
          {phase === "angle" && greeting && (
            <motion.p
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              style={{ fontFamily: "var(--font-voice)" }}
              className="mb-2 max-w-[32ch] text-center text-[14px] italic text-[var(--color-lantern)]/85 [text-shadow:0_1px_10px_rgba(0,0,0,0.9)]"
            >
              {greeting}
            </motion.p>
          )}
          <AnimatePresence mode="wait">
            <motion.p
              key={caption}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.45 }}
              style={{ fontFamily: "var(--font-voice)", background: "radial-gradient(ellipse at center, rgba(6,10,8,0.92) 52%, transparent 84%)" }}
              className={`max-w-[34ch] px-10 py-5 text-center leading-snug text-ink [text-shadow:0_2px_12px_rgba(0,0,0,0.95)] ${caption.length > 170 ? "text-[16px] sm:text-[18px]" : "text-[20px] sm:text-[23px]"}`}
            >
              {caption}
            </motion.p>
          </AnimatePresence>
        </div>

        <div className="flex-1" />

        {/* controls */}
        <div className="pb-1">
          <AnimatePresence mode="wait">
            {phase === "angle" && (
              <motion.div key="angle" initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <p className="mb-3 text-center text-[13px] text-ink-dim [text-shadow:0_1px_8px_rgba(0,0,0,0.8)]">pick how you&rsquo;ll come at it</p>
                <div className="flex flex-col">
                  {take.angles.map((a, i) => (
                    <button
                      key={a.id}
                      onClick={() => pick(a.id)}
                      className={`group relative flex items-center gap-4 py-4 text-left transition-colors hover:bg-[rgb(244_183_64/0.07)] ${i > 0 ? "border-t border-line/40" : ""}`}
                    >
                      {/* a lantern-lit ring around the glyph that warms on hover */}
                      <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[var(--color-lantern)]/25 transition-all group-hover:border-[var(--color-lantern)]/70 group-hover:shadow-[0_0_20px_rgba(244,183,64,0.35)]">
                        <span className="text-[20px] text-[var(--color-lantern)] transition-transform group-hover:scale-110" aria-hidden>
                          {a.glyph}
                        </span>
                      </span>
                      <span className="text-[16px] text-ink [text-shadow:0_1px_8px_rgba(0,0,0,0.8)]">{a.label}</span>
                      <span className="ml-auto text-[12px] text-[var(--color-lantern)]/0 transition-colors group-hover:text-[var(--color-lantern)]/80" aria-hidden>
                        break it →
                      </span>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}

            {phase === "argue" && angle && (
              <motion.div key="argue" initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <p className="mb-2.5 text-center text-[13px] text-ink-dim [text-shadow:0_1px_8px_rgba(0,0,0,0.8)]">
                  <span className="text-[var(--color-lantern)]">{angle.label}</span> · {swingsLeft} {swingsLeft === 1 ? "swing" : "swings"} left
                </p>
                <div className="flex items-end gap-2 rounded-2xl border border-line/70 bg-[rgb(13_18_15/0.62)] p-2 shadow-[0_8px_40px_rgba(0,0,0,0.4)] backdrop-blur-sm transition-colors focus-within:border-[var(--color-lantern)]/60 focus-within:shadow-[0_0_30px_rgba(244,183,64,0.2)]">
                  <textarea
                    ref={inputRef}
                    value={argument}
                    onChange={(e) => {
                      setArgument(e.target.value);
                      setTypingTick((n) => n + 1);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void send();
                      }
                    }}
                    rows={2}
                    maxLength={280}
                    placeholder="one sentence. make it land."
                    className="min-h-11 flex-1 resize-none bg-transparent px-2 py-1.5 text-[16px] text-ink placeholder:text-ink-dim/70 focus:outline-none"
                  />
                  <button
                    onClick={send}
                    disabled={!argument.trim()}
                    className="min-h-11 rounded-xl px-5 text-[15px] font-semibold text-[#1c0b06] shadow-[0_0_24px_rgba(244,183,64,0.4)] transition-transform hover:scale-[1.03] disabled:opacity-30 disabled:shadow-none"
                    style={{ background: "var(--color-lantern)" }}
                  >
                    say it
                  </button>
                </div>
                {error && <p className="mt-2 text-center text-[12px] text-[var(--color-rosehip)]">{error}</p>}
              </motion.div>
            )}

            {phase === "reacting" && (
              <motion.p key="reacting" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-center text-[14px] text-ink-dim [text-shadow:0_1px_8px_rgba(0,0,0,0.8)]">
                gloam is chewing on that…
              </motion.p>
            )}

            {phase === "result" && reaction && (
              <motion.div key="result" initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-center">
                <p className="text-[12px] tracking-wide text-ink-dim [text-shadow:0_1px_8px_rgba(0,0,0,0.9)]">
                  {cracked ? (reaction.roasted ? "you cracked gloam — it roasted you back" : "you cracked gloam") : "gloam held firm"}
                </p>

                {/* the identity tag lands like a struck seal */}
                <motion.div
                  initial={reduce ? false : { opacity: 0, scale: 0.6, rotate: -4 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  transition={{ type: "spring", stiffness: 420, damping: 16, delay: reduce ? 0 : 0.3 }}
                  className="mt-1.5"
                >
                  <p className="text-[13px] uppercase tracking-wide text-ink-dim [text-shadow:0_1px_8px_rgba(0,0,0,0.9)]">gloam crowns you</p>
                  <p className="mx-auto mt-0.5 max-w-[22ch] text-[24px] font-semibold leading-tight text-[var(--color-lantern)] [text-shadow:0_0_26px_rgba(244,183,64,0.55)]" style={{ fontFamily: "var(--font-title)" }}>
                    {reaction.title}
                  </p>
                  <motion.div
                    initial={reduce ? false : { scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.5, delay: reduce ? 0 : 0.5, ease: "easeOut" }}
                    className="mx-auto mt-1 h-px w-28 bg-gradient-to-r from-transparent via-[var(--color-lantern)] to-transparent"
                  />
                </motion.div>
                {callback && (
                  <motion.p
                    initial={reduce ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: reduce ? 0 : 0.8 }}
                    className="mx-auto mt-2 max-w-[40ch] text-[13px] italic text-[var(--color-lantern)]/85 [text-shadow:0_1px_10px_rgba(0,0,0,0.9)]"
                  >
                    {callback}
                  </motion.p>
                )}
                <p className="mx-auto mt-1.5 max-w-[40ch] text-[12px] text-ink-dim [text-shadow:0_1px_8px_rgba(0,0,0,0.9)]">&ldquo;{reaction.titleReason}&rdquo;</p>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                  {!done && (
                    <button
                      onClick={again}
                      className="min-h-11 rounded-full border border-line bg-[rgb(13_18_15/0.5)] px-5 text-[15px] font-semibold text-ink backdrop-blur-sm transition-colors hover:border-[var(--color-lantern)]/50 hover:bg-[rgb(244_183_64/0.08)]"
                    >
                      try another angle
                    </button>
                  )}
                  <button
                    onClick={() => setShowCard(true)}
                    className="min-h-11 rounded-full px-6 text-[15px] font-semibold text-[#1c0b06] shadow-[0_0_24px_rgba(244,183,64,0.4)] transition-transform hover:scale-[1.03]"
                    style={{ background: "var(--color-lantern)" }}
                  >
                    make your card
                  </button>
                </div>
                {done && <p className="mt-3 text-[12px] text-ink-dim [text-shadow:0_1px_8px_rgba(0,0,0,0.8)]">new take tomorrow · same one for everyone</p>}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {showCard && reaction && angle && (
        <TellCard
          onClose={() => setShowCard(false)}
          data={{
            claim: take.claim,
            dayLabel: new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" }),
            cracked: reaction.cracked,
            roasted: reaction.roasted,
            title: reaction.title,
            wordCount: sentWords,
            angleGlyphs: take.angles.map((a) => a.glyph),
            chosenIndex: Math.max(0, take.angles.findIndex((a) => a.id === angle.id)),
          }}
        />
      )}
    </div>
  );
}

/** The crack moment: a quick gold flash washes the screen, and a burst of embers rises off Gloam and fades. */
function CrackFx({ fire, reduce }: { fire: boolean; reduce: boolean }) {
  if (!fire || reduce) return null;
  const embers = Array.from({ length: 16 }, (_, i) => i);
  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      <motion.div
        initial={{ opacity: 0.85 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="absolute inset-0"
        style={{ background: "radial-gradient(60% 50% at 50% 52%, rgba(255,238,190,0.9), rgba(244,183,64,0.25) 45%, transparent 72%)" }}
      />
      {embers.map((i) => {
        const dx = (((i * 73) % 100) - 50) * 3.4; // spread left/right, deterministic
        const delay = (i % 5) * 0.045;
        const size = 4 + (i % 4) * 2;
        return (
          <motion.span
            key={i}
            className="absolute rounded-full"
            style={{ left: "50%", top: "52%", width: size, height: size, background: i % 3 === 0 ? "#ffe9b0" : "var(--color-lantern)", boxShadow: "0 0 10px rgba(244,183,64,0.8)" }}
            initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
            animate={{ x: dx, y: -140 - (i % 6) * 40, opacity: 0, scale: 0.4 }}
            transition={{ duration: 1.1 + (i % 4) * 0.2, delay, ease: "easeOut" }}
          />
        );
      })}
    </div>
  );
}
