"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { TAKES, TAG_LABEL, type StyleTag, type Take } from "@/lib/tell/takes";
import { TellCard } from "./TellCard";

const DISPLAY = { fontFamily: "var(--font-fraunces)" } as const;
const BODY = { fontFamily: "var(--font-atkinson)" } as const;
const GOLD = "#f4b740";

interface Reaction {
  cracked: boolean;
  roasted: boolean;
  emotion: string;
  line: string;
  styleTag: StyleTag;
  tagReason: string;
}

type Phase = "angle" | "argue" | "reacting" | "result";

/** THE TELL — the public, no-login daily. Gloam holds a silly opinion; you get 2 swings to break it in one line. */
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
  const [conviction, setConviction] = useState(100);
  const [error, setError] = useState<string | null>(null);
  const [sentWords, setSentWords] = useState(0); // length of the line that landed, for the redacted card
  const [showCard, setShowCard] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const angle = useMemo(() => take.angles.find((a) => a.id === angleId) ?? null, [take, angleId]);
  const done = reaction?.cracked || (phase === "result" && swingsLeft <= 0);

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
      // the conviction meter drops a beat after the line lands
      setTimeout(() => setConviction(r.cracked ? (r.roasted ? 8 : 0) : 72), reduce ? 0 : 500);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      setPhase("argue");
    }
  }, [argument, angle, take.id, reduce]);

  const again = useCallback(() => {
    setReaction(null);
    setAngleId(null);
    setArgument("");
    setConviction(100); // it steels back up for the next swing
    setPhase("angle");
  }, []);

  const cracked = reaction?.cracked ?? false;

  return (
    <div data-age-style="senior" style={BODY} className="relative min-h-dvh w-full overflow-hidden bg-[#070611] text-[#ece7f5]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(130%_90%_at_50%_-5%,rgb(244_183_64/0.10),transparent_55%)]" />
      <div className="relative mx-auto flex min-h-dvh max-w-[560px] flex-col px-5 py-6">
        {/* header */}
        <div className="flex items-baseline justify-between">
          <span style={DISPLAY} className="text-[22px] font-semibold text-[#f6efff]">the tell</span>
          <span className="text-[12px] tracking-wide text-[#6f669a]">today&rsquo;s take</span>
        </div>

        {/* Gloam */}
        <div className="mt-6 flex flex-col items-center text-center">
          <Gloam cracked={cracked} reacting={phase === "reacting"} reduce={!!reduce} />
          <AnimatePresence mode="wait">
            <motion.p
              key={phase === "result" && reaction ? reaction.line : take.intro}
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              style={DISPLAY}
              className="mt-4 min-h-[3.2em] max-w-[42ch] text-[19px] leading-snug text-[#f1ecff]"
            >
              {phase === "result" && reaction ? reaction.line : take.intro}
            </motion.p>
          </AnimatePresence>
        </div>

        {/* conviction meter */}
        <div className="mx-auto mt-5 w-full max-w-[320px]">
          <div className="mb-1 flex items-center justify-between text-[11px] tracking-wide text-[#8a7fb8]">
            <span>gloam&rsquo;s conviction</span>
            <span className="tabular-nums">{Math.round(conviction)}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[#1c1730]">
            <motion.div
              className="h-full rounded-full"
              style={{ background: cracked ? "#7a6f9c" : GOLD }}
              animate={{ width: `${conviction}%` }}
              transition={{ type: "spring", stiffness: 120, damping: 18 }}
            />
          </div>
        </div>

        <div className="flex-1" />

        {/* controls */}
        <div className="pb-2">
          {phase === "angle" && (
            <>
              <p className="mb-2 text-center text-[13px] text-[#9a90c0]">pick your angle — then break it in one sentence</p>
              <div className="grid grid-cols-3 gap-2.5">
                {take.angles.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => pick(a.id)}
                    className="flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-2 py-4 text-center transition-colors hover:border-[#f4b740]/45 hover:bg-white/[0.06]"
                  >
                    <span className="text-[24px]" style={{ color: GOLD }}>{a.glyph}</span>
                    <span className="text-[12px] leading-tight text-[#d8d2ef]">{a.label}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {phase === "argue" && angle && (
            <div>
              <p className="mb-2 text-center text-[13px] text-[#9a90c0]">
                angle: <span className="text-[#ffe6a8]">{angle.label}</span> · {swingsLeft} {swingsLeft === 1 ? "swing" : "swings"} left
              </p>
              <div className="flex items-end gap-2">
                <textarea
                  ref={inputRef}
                  value={argument}
                  onChange={(e) => setArgument(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                  rows={2}
                  maxLength={280}
                  placeholder="one sentence. make it count."
                  className="min-h-12 flex-1 resize-none rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[15px] text-[#ece7f5] placeholder:text-[#5d577e] focus:border-[#f4b740]/50 focus:outline-none"
                />
                <button
                  onClick={send}
                  disabled={!argument.trim()}
                  className="rounded-xl px-5 py-2.5 text-[15px] font-semibold text-[#20160a] transition-transform hover:scale-[1.03] disabled:opacity-30"
                  style={{ background: GOLD }}
                >
                  say it
                </button>
              </div>
              {error && <p className="mt-1.5 text-center text-[12px] text-[#e0a08f]">{error}</p>}
            </div>
          )}

          {phase === "reacting" && <p className="text-center text-[14px] text-[#9a90c0]">gloam is thinking…</p>}

          {phase === "result" && reaction && (
            <div className="text-center">
              <AnimatePresence>
                <motion.div
                  key="tag"
                  initial={reduce ? false : { opacity: 0, scale: 0.8, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ type: "spring", stiffness: 300, damping: 20, delay: reduce ? 0 : 0.6 }}
                >
                  <p className="text-[13px] text-[#8a7fb8]">
                    {cracked ? (reaction.roasted ? "you cracked gloam — and it roasted you back" : "you cracked gloam") : "gloam held firm"}
                  </p>
                  <p className="mt-1 text-[15px]">
                    gloam calls you <span className="font-semibold" style={{ color: GOLD, ...DISPLAY }}>{TAG_LABEL[reaction.styleTag]}</span>
                  </p>
                  <p className="mx-auto mt-0.5 max-w-[40ch] text-[12px] text-[#7d7399]">&ldquo;{reaction.tagReason}&rdquo;</p>
                </motion.div>
              </AnimatePresence>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                {!done && (
                  <button onClick={again} className="rounded-full border border-white/15 px-5 py-2 text-[15px] font-semibold text-[#e7e1ff] transition-colors hover:border-[#f4b740]/50 hover:bg-white/[0.04]">
                    try another angle
                  </button>
                )}
                <button onClick={() => setShowCard(true)} className="rounded-full px-6 py-2 text-[15px] font-semibold text-[#20160a] transition-transform hover:scale-[1.03]" style={{ background: GOLD }}>
                  make your card
                </button>
              </div>
              {done && <p className="mt-3 text-[13px] text-[#9a90c0]">new take tomorrow · same one for everyone</p>}
            </div>
          )}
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
            conviction,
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

/** A clean, expressive Gloam for the slice: a round creature lit by its lantern. The lantern flares gold when it
 *  cracks; the face goes from smug (holding) to wide-eyed (cracked / reacting). Painterly rig comes in a later pass. */
function Gloam({ cracked, reacting, reduce }: { cracked: boolean; reacting: boolean; reduce: boolean }) {
  const open = cracked || reacting;
  return (
    <motion.svg
      width="150"
      height="150"
      viewBox="0 0 150 150"
      animate={reduce ? {} : { y: [0, -4, 0] }}
      transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
      aria-hidden="true"
    >
      {/* lantern glow */}
      <motion.circle cx="108" cy="40" r="30" fill={GOLD} animate={{ opacity: cracked ? 0.6 : 0.16 }} transition={{ duration: 0.6 }} style={{ filter: "blur(8px)" }} />
      {/* lantern */}
      <line x1="92" y1="46" x2="100" y2="34" stroke="#7c6f4a" strokeWidth="2.5" strokeLinecap="round" />
      <rect x="96" y="28" width="22" height="26" rx="5" fill="#2b2a1e" stroke="#8c7d52" strokeWidth="1.5" />
      <motion.rect x="102" y="34" width="10" height="14" rx="2" animate={{ fill: cracked ? "#fff0c2" : "#6a6350" }} transition={{ duration: 0.5 }} />
      {/* body */}
      <ellipse cx="66" cy="96" rx="44" ry="42" fill="#e9772f" />
      <ellipse cx="66" cy="104" rx="30" ry="28" fill="#f7f1e2" />
      {/* eyes */}
      {open ? (
        <>
          <circle cx="52" cy="84" r="7" fill="#1c130a" />
          <circle cx="80" cy="84" r="7" fill="#1c130a" />
          <circle cx="54" cy="82" r="2" fill="#fff" />
          <circle cx="82" cy="82" r="2" fill="#fff" />
        </>
      ) : (
        <>
          {/* smug half-lids */}
          <path d="M45 85 Q52 80 59 85" fill="none" stroke="#1c130a" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M73 85 Q80 80 87 85" fill="none" stroke="#1c130a" strokeWidth="3.5" strokeLinecap="round" />
        </>
      )}
      {/* mouth */}
      {cracked ? (
        <ellipse cx="66" cy="100" rx="6" ry="8" fill="#5c2a16" />
      ) : (
        <path d="M58 98 Q66 102 74 97" fill="none" stroke="#3a2412" strokeWidth="3" strokeLinecap="round" />
      )}
    </motion.svg>
  );
}
