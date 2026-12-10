"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Gloam } from "@/components/gloam/Gloam";
import { Diorama } from "@/components/scene/Diorama";
import type { GloamMood } from "@/components/gloam/poses";
import { TAKES, TAG_LABEL, type StyleTag, type Take } from "@/lib/tell/takes";
import { TellCard } from "./TellCard";

interface Reaction {
  cracked: boolean;
  roasted: boolean;
  emotion: GloamMood;
  line: string;
  styleTag: StyleTag;
  tagReason: string;
}

type Phase = "angle" | "argue" | "reacting" | "result";

/** THE TELL — the public, no-login daily. Gloam holds a dumb opinion with a bright, smug lantern; you get two
 *  swings to break it in one line. When you crack it, its certainty guts out and the whole valley blooms — you
 *  took the light out of its smugness and spread it across the world. The light IS the meter. Never a bar. */
export function TheTell() {
  const reduce = useReducedMotion();
  // today's take, same for everyone that day — chosen at mount to dodge the hydration trap
  const [take, setTake] = useState<Take>(TAKES[0]);
  /* eslint-disable react-hooks/set-state-in-effect -- one-time client-only daily pick */
  useEffect(() => {
    const day = Math.floor(Date.now() / 86_400_000);
    setTake(TAKES[((day % TAKES.length) + TAKES.length) % TAKES.length]);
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
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const angle = useMemo(() => take.angles.find((a) => a.id === angleId) ?? null, [take, angleId]);
  const cracked = reaction?.cracked ?? false;
  const done = cracked || (phase === "result" && swingsLeft <= 0);

  // light-as-meter: Gloam's lantern is its conviction (bright + smug → guttered when you crack it),
  // and the valley blooms the moment its certainty breaks (your win spreads across the world)
  const gloamLight = phase === "result" ? (cracked ? 0.1 : 0.95) : phase === "reacting" ? 0.72 : 0.92;
  const valleyLight = phase === "result" && cracked ? 0.92 : 0.26;

  const mood: GloamMood =
    phase === "result" && reaction ? reaction.emotion : phase === "reacting" ? "thinking" : phase === "argue" ? "listening" : "proud";

  const caption = phase === "result" && reaction ? reaction.line : take.intro;

  const pick = useCallback((id: string) => {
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
      if (r.cracked) setEurekaTick((n) => n + 1); // the "you got me" jolt
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      setPhase("argue");
    }
  }, [argument, angle, take.id]);

  const again = useCallback(() => {
    setReaction(null);
    setAngleId(null);
    setArgument("");
    setPhase("angle");
  }, []);

  return (
    <div
      data-age-style="senior"
      className="relative min-h-dvh w-full overflow-hidden bg-bg text-ink"
      style={{ fontFamily: "var(--font-body)" }}
    >
      <Diorama brightness={valleyLight} />
      {/* legibility scrims — a touch of dark top and bottom so words read over the valley */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/45 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/60 to-transparent" />

      <div className="relative mx-auto flex min-h-dvh max-w-[620px] flex-col px-5 py-5">
        {/* header */}
        <div className="flex items-baseline justify-between">
          <span style={{ fontFamily: "var(--font-title)" }} className="text-[22px] font-semibold tracking-tight text-ink">
            the tell
          </span>
          <span className="text-[12px] text-ink-dim">a new take every day</span>
        </div>

        {/* Gloam in the valley, with its line floating beneath */}
        <div className="mt-1 flex flex-1 flex-col items-center justify-center">
          <div className="h-[clamp(190px,36dvh,330px)]" style={{ aspectRatio: "260 / 312" }}>
            <Gloam mood={mood} brightness={gloamLight} typingTick={typingTick} eurekaTick={eurekaTick} className="h-full w-full" />
          </div>

          <AnimatePresence mode="wait">
            <motion.p
              key={caption}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.45 }}
              style={{ fontFamily: "var(--font-voice)" }}
              className="mt-3 min-h-[3.6em] max-w-[30ch] text-center text-[20px] leading-snug text-ink sm:text-[22px]"
            >
              {caption}
            </motion.p>
          </AnimatePresence>
        </div>

        {/* controls */}
        <div className="pb-1">
          <AnimatePresence mode="wait">
            {phase === "angle" && (
              <motion.div key="angle" initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <p className="mb-3 text-center text-[13px] text-ink-dim">pick how you&rsquo;ll come at it</p>
                <div className="flex flex-col gap-px overflow-hidden rounded-2xl border border-line/60">
                  {take.angles.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => pick(a.id)}
                      className="group flex items-center gap-4 bg-[rgb(255_255_255/0.02)] px-5 py-4 text-left transition-colors hover:bg-[rgb(244_183_64/0.08)]"
                    >
                      <span className="text-[22px] text-[var(--color-lantern)] transition-transform group-hover:scale-110" aria-hidden>
                        {a.glyph}
                      </span>
                      <span className="text-[16px] text-ink">{a.label}</span>
                      <span className="ml-auto text-ink-dim opacity-0 transition-opacity group-hover:opacity-100" aria-hidden>
                        break it
                      </span>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}

            {phase === "argue" && angle && (
              <motion.div key="argue" initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <p className="mb-2.5 text-center text-[13px] text-ink-dim">
                  <span className="text-[var(--color-lantern)]">{angle.label}</span> · {swingsLeft} {swingsLeft === 1 ? "swing" : "swings"} left
                </p>
                <div className="flex items-end gap-2 rounded-2xl border border-line/70 bg-[rgb(0_0_0/0.25)] p-2 focus-within:border-[var(--color-lantern)]/60">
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
                    className="min-h-11 rounded-xl px-5 text-[15px] font-semibold text-[#1c0b06] transition-transform hover:scale-[1.03] disabled:opacity-30"
                    style={{ background: "var(--color-lantern)" }}
                  >
                    say it
                  </button>
                </div>
                {error && <p className="mt-2 text-center text-[12px] text-[var(--color-rosehip)]">{error}</p>}
              </motion.div>
            )}

            {phase === "reacting" && (
              <motion.p key="reacting" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-center text-[14px] text-ink-dim">
                gloam is chewing on that…
              </motion.p>
            )}

            {phase === "result" && reaction && (
              <motion.div key="result" initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-center">
                <p className="text-[12px] tracking-wide text-ink-dim">
                  {cracked ? (reaction.roasted ? "you cracked gloam — it roasted you back" : "you cracked gloam") : "gloam held firm"}
                </p>
                <motion.p
                  initial={reduce ? false : { opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: "spring", stiffness: 300, damping: 18, delay: reduce ? 0 : 0.35 }}
                  className="mt-1.5 text-[15px] text-ink"
                >
                  gloam calls you{" "}
                  <span className="font-semibold text-[var(--color-lantern)]" style={{ fontFamily: "var(--font-title)" }}>
                    {TAG_LABEL[reaction.styleTag]}
                  </span>
                </motion.p>
                <p className="mx-auto mt-0.5 max-w-[40ch] text-[12px] text-ink-dim">&ldquo;{reaction.tagReason}&rdquo;</p>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                  {!done && (
                    <button
                      onClick={again}
                      className="min-h-11 rounded-full border border-line px-5 text-[15px] font-semibold text-ink transition-colors hover:border-[var(--color-lantern)]/50 hover:bg-[rgb(244_183_64/0.06)]"
                    >
                      try another angle
                    </button>
                  )}
                  <button
                    onClick={() => setShowCard(true)}
                    className="min-h-11 rounded-full px-6 text-[15px] font-semibold text-[#1c0b06] transition-transform hover:scale-[1.03]"
                    style={{ background: "var(--color-lantern)" }}
                  >
                    make your card
                  </button>
                </div>
                {done && <p className="mt-3 text-[12px] text-ink-dim">new take tomorrow · same one for everyone</p>}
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
            tagLabel: TAG_LABEL[reaction.styleTag],
            wordCount: sentWords,
            angleGlyphs: take.angles.map((a) => a.glyph),
            chosenIndex: Math.max(0, take.angles.findIndex((a) => a.id === angle.id)),
          }}
        />
      )}
    </div>
  );
}
