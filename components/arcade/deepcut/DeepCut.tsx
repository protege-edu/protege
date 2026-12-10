"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { spendPlay } from "@/lib/arcade/charms-client";
import { NeedLight } from "../NeedLight";
import { loadMeta, recordRun, type Meta } from "./meta";
import { buildShareRow, DEPTH_NAMES, forwardLine, MAX_TIER, TODAY, tierForTyped, titleFor } from "./content";

const DISPLAY = { fontFamily: "var(--font-fraunces)" } as const;
const BODY = { fontFamily: "var(--font-atkinson)" } as const;
const ACCENT = "#ffcf7a";
const TOTAL_DIVES = 4; // 3 dives + one "push deeper"
const SINK_MS = 950;

type Phase = "start" | "diving" | "result";
const DEFAULT_META: Meta = { bestTier: 0, runs: 0 };

export function DeepCut() {
  const reduce = useReducedMotion();
  const [meta, setMeta] = useState<Meta>(DEFAULT_META);
  const [phase, setPhase] = useState<Phase>("start");
  const [needLight, setNeedLight] = useState<string | null>(null);

  const [deepest, setDeepest] = useState(0);
  const deepestRef = useRef(0);
  const [divesLeft, setDivesLeft] = useState(TOTAL_DIVES);
  const [diveNum, setDiveNum] = useState(0);
  const divesAtDeepest = useRef(0);
  const [used, setUsed] = useState<Set<number>>(new Set());
  const [reaction, setReaction] = useState<string>("");
  const [mote, setMote] = useState<{ key: number; tier: number; label: string } | null>(null);
  const [animating, setAnimating] = useState(false);
  const [typed, setTyped] = useState("");
  const [nudge, setNudge] = useState<string | null>(null);
  const [result, setResult] = useState<{ tier: number; dives: number; newBest: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* eslint-disable react-hooks/set-state-in-effect -- one-time client read of saved best */
  useEffect(() => {
    setMeta(loadMeta());
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const begin = useCallback(async () => {
    const gate = await spendPlay("deepcut");
    if (!gate.ok) return setNeedLight(gate.error ?? "Teach Gloam for more light to dive.");
    deepestRef.current = 0;
    divesAtDeepest.current = 0;
    setDeepest(0);
    setDivesLeft(TOTAL_DIVES);
    setDiveNum(0);
    setUsed(new Set());
    setReaction("i used to know this place... help me remember what's DOWN there.");
    setMote(null);
    setTyped("");
    setNudge(null);
    setResult(null);
    setCopied(false);
    setPhase("diving");
  }, []);

  const finish = useCallback((tier: number) => {
    const n = divesAtDeepest.current || 1;
    const { meta: next, newBest } = recordRun(loadMeta(), tier);
    setMeta(next);
    setResult({ tier, dives: n, newBest });
    setPhase("result");
  }, []);

  const dive = useCallback(
    (tier: number, label: string, factIndex?: number) => {
      if (phase !== "diving" || divesLeft <= 0 || animating) return;
      setNudge(null);
      if (factIndex !== undefined) setUsed((s) => new Set(s).add(factIndex));
      const nextDiveNum = diveNum + 1;
      setDiveNum(nextDiveNum);
      setMote({ key: Date.now(), tier, label });
      setAnimating(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(
        () => {
          if (tier > deepestRef.current) {
            deepestRef.current = tier;
            divesAtDeepest.current = nextDiveNum;
            setDeepest(tier);
          }
          setReaction(TODAY.reactions[tier] ?? "");
          const left = divesLeft - 1;
          setDivesLeft(left);
          setAnimating(false);
          if (left <= 0) timer.current = setTimeout(() => finish(deepestRef.current), 1400);
        },
        reduce ? 120 : SINK_MS,
      );
    },
    [phase, divesLeft, animating, diveNum, reduce, finish],
  );

  const sendTyped = useCallback(() => {
    const clue = typed.trim();
    if (!clue || animating) return;
    const tier = tierForTyped(clue);
    if (tier === 0) {
      setNudge("hmm — i don't follow yet. what does it actually DO? say a bit more.");
      return;
    }
    setTyped("");
    dive(tier, clue);
  }, [typed, animating, dive]);

  const share = useCallback(async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(buildShareRow(result.tier, result.dives));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  }, [result]);

  const lantern = deepest / MAX_TIER; // 0..1 brightness

  return (
    <div data-age-style="senior" style={BODY} className="relative h-dvh w-full overflow-hidden bg-[#05040b] text-[#e8e4f0] select-none">
      {/* the trench: a dark shaft, lit a little deeper the better you explain */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_-10%,rgb(255_207_122/0.10),transparent_55%)]" />
      {needLight && <NeedLight message={needLight} onClose={() => setNeedLight(null)} />}

      {phase === "start" && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-6 px-6 text-center">
          <div>
            <h1 style={DISPLAY} className="text-[56px] leading-none font-semibold text-[#f6efff]">Deep Cut</h1>
            <p className="mt-3 max-w-[46ch] text-[15px] leading-relaxed text-[#b3abce]">
              One idea a day. Gloam has forgotten a corner of the valley — the obvious answer is already sunk to the shallows.
              Your job is to dive <span className="text-[#ffe6a8]">past</span> it: explain the mechanism, then the <span className="text-[#ffe6a8]">why</span>.
              The deeper you explain, the deeper your lantern reaches into the dark.
            </p>
          </div>
          <button onClick={begin} className="rounded-full px-10 py-3 text-[18px] font-semibold text-[#1a1026] transition-transform hover:scale-[1.03]" style={{ background: ACCENT }}>
            today&rsquo;s dive
          </button>
          <p className="text-[13px] text-[#6f669a]">deepest ever · {DEPTH_NAMES[meta.bestTier]}</p>
          <Link href="/arcade" className="text-[13px] text-[#8a82a8] underline-offset-4 hover:text-[#cfc7e6] hover:underline">
            ← back to the arcade
          </Link>
        </div>
      )}

      {phase === "diving" && (
        <div className="absolute inset-0 z-20 mx-auto flex h-full max-w-[560px] flex-col px-5 pt-5 pb-4">
          {/* the idea + Gloam at the mouth of the trench */}
          <div className="text-center">
            <div className="mx-auto h-10 w-10 rounded-full" style={{ background: `radial-gradient(circle, ${ACCENT} 0%, rgba(255,207,122,${0.15 + lantern * 0.55}) 45%, transparent 72%)`, boxShadow: `0 0 ${12 + lantern * 40}px ${6 + lantern * 18}px rgba(255,207,122,${0.12 + lantern * 0.35})` }} />
            <h2 style={DISPLAY} className="mt-2 text-[22px] font-semibold text-[#f6efff]">{TODAY.idea}</h2>
            <p className="mt-1 min-h-[2.4em] px-2 text-[14px] leading-snug text-[#c7bdf0]">{reaction}</p>
          </div>

          {/* the trench wall: candle ledges, lit down to your deepest dive */}
          <div className="relative my-3 flex-1">
            <div className="absolute inset-y-1 left-1/2 w-px -translate-x-1/2 bg-[linear-gradient(180deg,rgba(255,207,122,0.35),rgba(255,207,122,0.04))]" />
            <div className="relative flex h-full flex-col justify-between py-1">
              {Array.from({ length: MAX_TIER }, (_, i) => i + 1).map((t) => {
                const lit = t <= deepest;
                const isFloor = t === deepest;
                return (
                  <div key={t} className="flex items-center gap-3">
                    <div className="w-1/2 text-right text-[11px] tracking-wide" style={{ color: lit ? "#ffdf9e" : "#4b4668" }}>
                      {t === MAX_TIER ? DEPTH_NAMES[t] : ""}
                    </div>
                    <div
                      className="h-2.5 w-2.5 shrink-0 rounded-full transition-all duration-500"
                      style={{
                        background: lit ? ACCENT : "#241f3a",
                        boxShadow: lit ? `0 0 ${isFloor ? 16 : 8}px ${isFloor ? 6 : 2}px rgba(255,207,122,${isFloor ? 0.7 : 0.4})` : "none",
                      }}
                    />
                    <div className="w-1/2 text-left text-[11px] tracking-wide" style={{ color: lit ? "#8a7fb8" : "#39345180" }}>
                      {DEPTH_NAMES[t]}
                    </div>
                  </div>
                );
              })}
            </div>
            {/* the sinking mote */}
            <AnimatePresence>
              {mote && (
                <motion.div
                  key={mote.key}
                  initial={{ top: "0%", opacity: 0, scale: 0.6 }}
                  animate={{ top: `${(mote.tier / (MAX_TIER + 0.3)) * 100}%`, opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: reduce ? 0.12 : SINK_MS / 1000, ease: [0.4, 0, 0.3, 1] }}
                  className="pointer-events-none absolute left-1/2 z-10 -translate-x-1/2"
                >
                  <div className="h-3.5 w-3.5 rounded-full" style={{ background: ACCENT, boxShadow: `0 0 20px 8px rgba(255,207,122,0.6)` }} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* the two obvious answers, already sunk */}
          <div className="mb-2 flex flex-wrap justify-center gap-2">
            {TODAY.shallows.map((s) => (
              <span key={s} className="rounded-full border border-white/5 bg-white/[0.02] px-3 py-1 text-[12px] text-[#5d577e] line-through">
                {s}
              </span>
            ))}
          </div>

          {/* dives left */}
          <div className="mb-2 flex items-center justify-center gap-1.5">
            {Array.from({ length: TOTAL_DIVES }, (_, i) => (
              <span key={i} className="h-1.5 w-1.5 rounded-full" style={{ background: i < divesLeft ? ACCENT : "#2b2644" }} />
            ))}
            <span className="ml-2 text-[11px] text-[#6f669a]">{divesLeft} {divesLeft === 1 ? "dive" : "dives"} left</span>
          </div>

          {/* tappable candidate facts — the instant default */}
          <div className="flex flex-wrap justify-center gap-2">
            {TODAY.facts.map((f, i) => (
              <button
                key={i}
                disabled={used.has(i) || animating || divesLeft <= 0}
                onClick={() => dive(f.tier, f.text, i)}
                className="max-w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-left text-[13px] leading-snug text-[#d8d2ef] transition-colors hover:border-[#ffcf7a]/40 hover:bg-white/[0.07] disabled:opacity-30"
              >
                {f.text}
              </button>
            ))}
          </div>

          {/* ...or type your own — the flex */}
          <div className="mt-3">
            <div className="flex items-end gap-2">
              <textarea
                value={typed}
                onChange={(e) => {
                  setTyped(e.target.value);
                  setNudge(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendTyped();
                  }
                }}
                rows={1}
                placeholder="…or cut your own, in your words"
                disabled={animating || divesLeft <= 0}
                className="min-h-10 flex-1 resize-none rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[14px] text-[#e8e4f0] placeholder:text-[#5d577e] focus:border-[#ffcf7a]/50 focus:outline-none"
              />
              <button
                onClick={sendTyped}
                disabled={!typed.trim() || animating || divesLeft <= 0}
                className="rounded-xl px-4 py-2 text-[14px] font-semibold text-[#1a1026] transition-transform hover:scale-[1.03] disabled:opacity-30"
                style={{ background: ACCENT }}
              >
                dive
              </button>
            </div>
            {nudge && <p className="mt-1.5 text-[12px] text-[#e0a08f]">{nudge}</p>}
          </div>

          {deepest > 0 && divesLeft > 0 && (
            <button onClick={() => finish(deepest)} className="mx-auto mt-3 text-[12px] text-[#8a82a8] underline-offset-4 hover:text-[#cfc7e6] hover:underline">
              that&rsquo;s my dive — surface
            </button>
          )}
        </div>
      )}

      <AnimatePresence>
        {phase === "result" && result && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-[#05040b]/80 px-6 text-center">
            <p className="text-[13px] tracking-wide text-[#8a82a8]">you relit a corner of the valley</p>
            <div className="text-[40px] leading-none font-semibold" style={{ color: ACCENT, ...DISPLAY }}>
              {DEPTH_NAMES[result.tier]}
            </div>
            <div className="text-[22px] tracking-[0.15em]">
              {"\u{1F56F}\u{FE0F}".repeat(result.tier)}
              <span className="opacity-30">{"◦".repeat(MAX_TIER - result.tier)}</span>
            </div>
            {titleFor(result.tier) ? (
              <p className="text-[15px] text-[#ffe6a8]">Gloam calls you <span style={DISPLAY} className="font-semibold">{titleFor(result.tier)}</span></p>
            ) : (
              <p className="max-w-[40ch] text-[14px] text-[#c7bdf0]">{forwardLine(result.tier)}</p>
            )}
            {result.newBest && result.tier > 0 && <p className="text-[12px] text-[#d6ee8a]">your deepest dive yet</p>}

            <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
              <button onClick={share} className="rounded-full px-6 py-2 text-[15px] font-semibold text-[#1a1026] transition-transform hover:scale-[1.03]" style={{ background: ACCENT }}>
                {copied ? "copied" : "copy my row"}
              </button>
              <button onClick={() => setPhase("start")} className="rounded-full border border-white/15 px-5 py-2 text-[14px] text-[#cfc7e6] hover:bg-white/5">
                again
              </button>
              <Link href="/arcade" className="rounded-full border border-white/15 px-5 py-2 text-[14px] text-[#cfc7e6] hover:bg-white/5">
                arcade
              </Link>
            </div>
            <p className="mt-1 text-[11px] text-[#6f669a]">new idea tomorrow</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
