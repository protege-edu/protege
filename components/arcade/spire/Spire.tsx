"use client";

import { GloamCheers } from "../GloamCheers";
import { NeedLight } from "../NeedLight";
import { spendPlay } from "@/lib/arcade/charms-client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { loadMeta, recordRun, rankFor, type Meta } from "./meta";
import { makeGame, type GameApi, type HudEvent } from "./game";

const DISPLAY = { fontFamily: "var(--font-fraunces)" } as const;
const BODY = { fontFamily: "var(--font-atkinson)" } as const;

type Phase = "start" | "playing" | "over";
const DEFAULT_META: Meta = { bestHeight: 0, bestScore: 0, runs: 0 };

export function Spire() {
  const reduce = useReducedMotion();
  const host = useRef<HTMLDivElement | null>(null);
  const api = useRef<GameApi | null>(null);

  const [meta, setMeta] = useState<Meta>(DEFAULT_META);
  const metaRef = useRef(meta);
  useEffect(() => {
    metaRef.current = meta;
  }, [meta]);

  const [phase, setPhase] = useState<Phase>("start");
  const [height, setHeight] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [flash, setFlash] = useState(false);
  const [result, setResult] = useState<{ height: number; score: number; newBest: boolean } | null>(null);
  const flashT = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* eslint-disable react-hooks/set-state-in-effect -- one-time client read of saved best */
  useEffect(() => {
    setMeta(loadMeta());
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const onEvent = useCallback((e: HudEvent) => {
    if (e.t === "hud") {
      setHeight(e.height);
      setScore(e.score);
      setCombo(e.combo);
      if (e.perfect) {
        setFlash(true);
        if (flashT.current) clearTimeout(flashT.current);
        flashT.current = setTimeout(() => setFlash(false), 500);
      }
    } else if (e.t === "over") {
      const { meta: next, newBest } = recordRun(metaRef.current, e.height, e.score);
      setMeta(next);
      setResult({ height: e.height, score: e.score, newBest });
      setPhase("over");
    }
  }, []);

  const teardown = useCallback(() => {
    api.current?.destroy();
    api.current = null;
  }, []);
  useEffect(() => () => teardown(), [teardown]);

  const [needLight, setNeedLight] = useState<string | null>(null);

  const begin = useCallback(async () => {
    teardown();
    if (!host.current) return;
    const gate = await spendPlay("spire");
    if (!gate.ok) return setNeedLight(gate.error ?? "Teach Gloam for more light to play.");
    setHeight(0);
    setScore(0);
    setCombo(0);
    setResult(null);
    const game = await makeGame({ host: host.current, reduced: !!reduce, onEvent });
    api.current = game;
    setPhase("playing");
    await game.start();
  }, [teardown, reduce, onEvent]);

  const rank = rankFor(meta.bestHeight);

  return (
    <div data-age-style="senior" style={BODY} className="relative h-dvh w-full overflow-hidden bg-[#070912] text-[#e8e4f0] select-none">
      <div ref={host} className="absolute inset-0" />
      <GloamCheers />
      {needLight && <NeedLight message={needLight} onClose={() => setNeedLight(null)} />}

      {phase === "playing" && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between p-5">
            <div>
              <div style={DISPLAY} className="text-[40px] leading-none font-bold tabular-nums text-[#e8e4f0]">{height}</div>
              <div className="mt-1 text-[13px] text-[#9fb2cc]">height · {score.toLocaleString()} pts</div>
            </div>
            {combo >= 2 && <div className="text-[15px] font-bold text-[#ffd27a] tabular-nums">×{combo} streak</div>}
          </div>

          <AnimatePresence>
            {flash && (
              <motion.div key={combo} initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="pointer-events-none absolute inset-x-0 top-[26%] z-10 text-center">
                <span style={DISPLAY} className="text-[28px] font-semibold text-[#ffe6a8] drop-shadow-[0_0_16px_rgb(255_210_122/0.5)]">perfect</span>
              </motion.div>
            )}
          </AnimatePresence>

          <p className="pointer-events-none absolute inset-x-0 bottom-6 z-10 text-center text-[13px] text-[#8a82a8]">tap anywhere (or space) to drop</p>
        </>
      )}

      {phase === "start" && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-6 bg-[#070912]/50 px-6 text-center">
          <div>
            <h1 style={DISPLAY} className="text-[56px] leading-none font-semibold text-[#f6efff]">Spire</h1>
            <p className="mt-2 max-w-[42ch] text-[15px] text-[#b3abce]">
              A slab of light slides across the top. Drop it square on the one below — nail the centre and it keeps its width, miss and it narrows. Build as high into the night as you dare.
            </p>
          </div>
          <button onClick={begin} className="rounded-full bg-[#9fd8ff] px-10 py-3 text-[18px] font-semibold text-[#0a1826] transition-transform hover:scale-[1.03]">
            play
          </button>
          <p className="text-[13px] text-[#6f669a]">tap anywhere or press space to drop · best {meta.bestHeight} high · {rank}</p>
          <Link href="/arcade" className="text-[13px] text-[#8a82a8] underline-offset-4 hover:text-[#cfc7e6] hover:underline">
            ← back to the arcade
          </Link>
        </div>
      )}

      <AnimatePresence>
        {phase === "over" && result && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-5 bg-[#070912]/72 px-6 text-center">
            <h2 style={DISPLAY} className="text-[32px] font-semibold text-[#f6efff]">it toppled</h2>
            <div className="flex gap-8">
              <Stat label="height" value={String(result.height)} />
              <Stat label="score" value={result.score.toLocaleString()} />
            </div>
            <div style={DISPLAY} className="text-[20px] text-[#9fd8ff]">{rankFor(result.height)}</div>
            {result.newBest && result.height > 0 && <div className="text-[13px] text-[#d6ee8a]">new best!</div>}
            <div className="mt-2 flex gap-3">
              <button onClick={begin} className="rounded-full bg-[#9fd8ff] px-6 py-2 text-[15px] font-semibold text-[#0a1826] hover:scale-[1.03]">
                build again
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

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span style={DISPLAY} className="text-[30px] font-semibold tabular-nums text-[#e8e4f0]">{value}</span>
      <span className="text-[12px] text-[#8a82a8]">{label}</span>
    </div>
  );
}
