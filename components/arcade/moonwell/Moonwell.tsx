"use client";

import { GloamCheers } from "../GloamCheers";
import { NeedLight } from "../NeedLight";
import { spendPlay } from "@/lib/arcade/charms-client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { loadMeta, recordRun, rankFor, type Meta } from "./meta";
import { makeGame, type GameApi, type HudEvent, TIER_NAMES, TIER_COLORS } from "./game";

const DISPLAY = { fontFamily: "var(--font-fraunces)" } as const;
const BODY = { fontFamily: "var(--font-atkinson)" } as const;

type Phase = "start" | "playing" | "over";
const DEFAULT_META: Meta = { bestScore: 0, bestTier: 0, runs: 0 };

export function Moonwell() {
  const reduce = useReducedMotion();
  const host = useRef<HTMLDivElement | null>(null);
  const api = useRef<GameApi | null>(null);

  const [meta, setMeta] = useState<Meta>(DEFAULT_META);
  const metaRef = useRef(meta);
  useEffect(() => {
    metaRef.current = meta;
  }, [meta]);

  const [phase, setPhase] = useState<Phase>("start");
  const [score, setScore] = useState(0);
  const [current, setCurrent] = useState(0);
  const [next, setNext] = useState(0);
  const [danger, setDanger] = useState(false);
  const [chain, setChain] = useState(0);
  const chainT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [result, setResult] = useState<{ score: number; tier: number; newBest: boolean } | null>(null);
  const [needLight, setNeedLight] = useState<string | null>(null);
  const maxTier = useRef(0);
  const bump = useRef(0); // merge pulse key for the score

  /* eslint-disable react-hooks/set-state-in-effect -- one-time client read of saved best */
  useEffect(() => {
    setMeta(loadMeta());
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const [mergeKey, setMergeKey] = useState(0);
  const onEvent = useCallback((e: HudEvent) => {
    if (e.t === "hud") {
      setScore(e.score);
    } else if (e.t === "next") {
      setCurrent(e.current);
      setNext(e.next);
    } else if (e.t === "merge") {
      if (e.tier > maxTier.current) maxTier.current = e.tier;
      bump.current += 1;
      setMergeKey(bump.current);
    } else if (e.t === "chain") {
      setChain(e.n);
      if (chainT.current) clearTimeout(chainT.current);
      chainT.current = setTimeout(() => setChain(0), 850);
    } else if (e.t === "danger") {
      setDanger(e.on);
    } else if (e.t === "over") {
      const { meta: nextMeta, newBest } = recordRun(metaRef.current, e.score, maxTier.current);
      setMeta(nextMeta);
      setResult({ score: e.score, tier: maxTier.current, newBest });
      setDanger(false);
      setPhase("over");
    }
  }, []);

  const teardown = useCallback(() => {
    api.current?.destroy();
    api.current = null;
  }, []);
  useEffect(() => () => teardown(), [teardown]);

  const begin = useCallback(async () => {
    teardown();
    if (!host.current) return;
    const gate = await spendPlay("moonwell"); // a run costs a spark of teaching-light
    if (!gate.ok) return setNeedLight(gate.error ?? "Teach Gloam for more light to play.");
    setScore(0);
    setDanger(false);
    setChain(0);
    setResult(null);
    maxTier.current = 0;
    const game = await makeGame({ host: host.current, reduced: !!reduce, onEvent });
    api.current = game;
    setPhase("playing");
    game.start();
  }, [teardown, reduce, onEvent]);

  const rank = rankFor(meta.bestScore);

  return (
    <div data-age-style="senior" style={BODY} className="relative h-dvh w-full overflow-hidden bg-[#05060d] text-[#e8e4f0] select-none">
      <div ref={host} className="absolute inset-0 [touch-action:none]" />
      <GloamCheers />
      {needLight && <NeedLight message={needLight} onClose={() => setNeedLight(null)} />}

      {phase === "playing" && (
        <>
          {/* score — a quiet tally that pulses on each merge */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between p-4">
            <motion.div key={mergeKey} initial={reduce ? false : { scale: 1.18 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 16 }}>
              <div style={DISPLAY} className="text-[34px] leading-none font-bold tabular-nums text-[#f6efff]">{score.toLocaleString()}</div>
              <div className="mt-1 text-[12px] text-[#8a82a8] tabular-nums">best {meta.bestScore.toLocaleString()}</div>
            </motion.div>

            {/* what's coming: the mote in hand, then on deck */}
            <div className="flex items-center gap-3">
              <Pip tier={current} big label="in hand" />
              <Pip tier={next} label="next" />
            </div>
          </div>

          <AnimatePresence>
            {danger && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="pointer-events-none absolute inset-x-0 top-[72px] z-10 text-center"
              >
                <motion.span
                  animate={reduce ? undefined : { opacity: [1, 0.5, 1] }}
                  transition={{ duration: 0.8, repeat: Infinity }}
                  style={DISPLAY}
                  className="text-[18px] font-semibold text-[#ff8a7a]"
                >
                  the well is brimming — merge, fast
                </motion.span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* cascade callout — one placement that sets off a run of merges */}
          <AnimatePresence>
            {chain >= 2 && (
              <motion.div
                key={`${mergeKey}-${chain}`}
                initial={{ opacity: 0, scale: reduce ? 1 : 0.6, y: 0 }}
                animate={{ opacity: 1, scale: 1, y: -6 }}
                exit={{ opacity: 0, y: -18 }}
                transition={{ type: "spring", stiffness: 520, damping: 17 }}
                className="pointer-events-none absolute inset-x-0 top-[34%] z-10 text-center"
              >
                <span
                  style={{ ...DISPLAY, fontSize: `${Math.min(26 + chain * 5, 60)}px`, color: chain >= 5 ? "#f6d79a" : chain >= 3 ? "#ff9ad1" : "#9fd8ff" }}
                  className="font-semibold tabular-nums drop-shadow-[0_0_18px_rgba(246,215,154,0.5)]"
                >
                  cascade ×{chain}
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          <p className="pointer-events-none absolute inset-x-0 bottom-2 z-10 text-center text-[11px] text-[#6f669a]">
            move to aim · tap or space to drop · same lights merge
          </p>
        </>
      )}

      {phase === "start" && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-6 bg-[#05060d]/55 px-6 text-center">
          <div>
            <h1 style={DISPLAY} className="text-[56px] leading-none font-semibold text-[#f6efff]">Moonwell</h1>
            <p className="mt-3 max-w-[46ch] text-[15px] leading-relaxed text-[#b3abce]">
              Drop motes of light into the well. When two of the same kind touch, they merge into something bigger and
              brighter — spark to ember to flame, on and on. Let the pile crest the line and it spills over. Chase the moon.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {TIER_NAMES.map((n, i) => (
              <span key={n} className="flex items-center gap-2">
                <span className="inline-block rounded-full" style={{ width: 8 + i * 3, height: 8 + i * 3, background: TIER_COLORS[i], boxShadow: `0 0 ${6 + i * 2}px ${TIER_COLORS[i]}` }} />
                {i < TIER_NAMES.length - 1 && <span className="text-[#4c4766]">·</span>}
              </span>
            ))}
          </div>
          <button onClick={begin} className="rounded-full bg-[#f6d79a] px-10 py-3 text-[18px] font-semibold text-[#2a1e08] transition-transform hover:scale-[1.03]">
            tend the well
          </button>
          <p className="text-[13px] text-[#6f669a]">best {meta.bestScore.toLocaleString()} · {rank}</p>
          <Link href="/arcade" className="text-[13px] text-[#8a82a8] underline-offset-4 hover:text-[#cfc7e6] hover:underline">
            ← back to the arcade
          </Link>
        </div>
      )}

      <AnimatePresence>
        {phase === "over" && result && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-5 bg-[#05060d]/78 px-6 text-center">
            <h2 style={DISPLAY} className="text-[32px] font-semibold text-[#f6efff]">the well spilled over</h2>
            <div className="flex items-end gap-10">
              <Stat label="light gathered" value={result.score.toLocaleString()} />
              <Stat label="highest" value={TIER_NAMES[result.tier] ?? "—"} color={TIER_COLORS[result.tier]} />
            </div>
            <div style={DISPLAY} className="text-[20px] text-[#f6d79a]">{rankFor(result.score)}</div>
            {result.newBest && result.score > 0 && <div className="text-[13px] text-[#d6ee8a]">new best!</div>}
            <div className="mt-2 flex gap-3">
              <button onClick={begin} className="rounded-full bg-[#f6d79a] px-6 py-2 text-[15px] font-semibold text-[#2a1e08] hover:scale-[1.03]">
                again
              </button>
              <Link href="/arcade" className="rounded-full border border-white/15 px-5 py-2 text-[14px] text-[#cfc7e6] hover:bg-white/5">
                back to the arcade
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Pip({ tier, label, big }: { tier: number; label: string; big?: boolean }) {
  const d = big ? 34 : 24;
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="flex items-center justify-center rounded-full" style={{ width: 40, height: 40 }}>
        <span className="rounded-full" style={{ width: d, height: d, background: TIER_COLORS[tier], boxShadow: `0 0 14px ${TIER_COLORS[tier]}` }} />
      </div>
      <span className="text-[10px] tracking-wide text-[#8a82a8]">{label}</span>
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex flex-col items-center">
      <span style={{ ...DISPLAY, color: color ?? "#e8e4f0" }} className="text-[28px] font-semibold tabular-nums">{value}</span>
      <span className="text-[12px] text-[#8a82a8]">{label}</span>
    </div>
  );
}
