"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { spendPlay } from "@/lib/arcade/charms-client";
import { NeedLight } from "../NeedLight";
import { GloamCheers } from "../GloamCheers";
import { loadMeta, recordRun, type Meta } from "./meta";
import { makeGame, type GameApi, type HudEvent } from "./game";

const DISPLAY = { fontFamily: "var(--font-fraunces)" } as const;
const BODY = { fontFamily: "var(--font-atkinson)" } as const;
const ACCENT = "#8ef0ff";

type Phase = "start" | "playing" | "over";
const DEFAULT_META: Meta = { best: 0, runs: 0 };

export function Dart() {
  const reduce = useReducedMotion();
  const host = useRef<HTMLDivElement | null>(null);
  const api = useRef<GameApi | null>(null);

  const [meta, setMeta] = useState<Meta>(DEFAULT_META);
  const metaRef = useRef(meta);
  useEffect(() => {
    metaRef.current = meta;
  }, [meta]);

  const [phase, setPhase] = useState<Phase>("start");
  const [distance, setDistance] = useState(0);
  const [combo, setCombo] = useState(0);
  const [pop, setPop] = useState<{ id: number; text: string; kind: "clutch" | "milestone" | "best" } | null>(null);
  const [result, setResult] = useState<{ distance: number; newBest: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const [needLight, setNeedLight] = useState<string | null>(null);
  const popId = useRef(0);
  const showPop = useCallback((text: string, kind: "clutch" | "milestone" | "best") => {
    popId.current += 1;
    setPop({ id: popId.current, text, kind });
  }, []);

  /* eslint-disable react-hooks/set-state-in-effect -- one-time client read of saved best */
  useEffect(() => {
    setMeta(loadMeta());
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const onEvent = useCallback((e: HudEvent) => {
    if (e.t === "hud") {
      setDistance(e.distance);
      setCombo(e.combo);
    } else if (e.t === "pass") {
      setCombo(e.combo);
      if (e.clutch) showPop("clutch", "clutch");
    } else if (e.t === "milestone") {
      showPop(`x${e.combo}`, "milestone");
    } else if (e.t === "newbest") {
      showPop("NEW BEST", "best");
    } else if (e.t === "over") {
      const { meta: next, newBest } = recordRun(metaRef.current, e.distance);
      setMeta(next);
      setResult({ distance: e.distance, newBest });
      setPhase("over");
    }
  }, [showPop]);

  const teardown = useCallback(() => {
    api.current?.destroy();
    api.current = null;
  }, []);
  useEffect(() => () => teardown(), [teardown]);

  const begin = useCallback(async () => {
    teardown();
    if (!host.current) return;
    const gate = await spendPlay("dart");
    if (!gate.ok) return setNeedLight(gate.error ?? "Teach Gloam for more light to play.");
    setDistance(0);
    setCombo(0);
    setPop(null);
    setResult(null);
    setCopied(false);
    const game = await makeGame({ host: host.current, reduced: !!reduce, best: metaRef.current.best, onEvent });
    api.current = game;
    setPhase("playing");
    await game.start();
  }, [teardown, reduce, onEvent]);

  // one input — flip — on space / click / tap anywhere
  useEffect(() => {
    if (phase !== "playing") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "w" || e.key === "s") {
        e.preventDefault();
        api.current?.flip();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  // instant restart from the over screen — space / enter and you're already running again
  useEffect(() => {
    if (phase !== "over") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        void begin();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, begin]);

  const share = useCallback(async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(`DART · ${result.distance}m through the dark. beat it: protege-edu.vercel.app`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  }, [result]);

  return (
    <div data-age-style="senior" style={BODY} className="relative h-dvh w-full overflow-hidden bg-[#05060e] text-[#e6f6ff] select-none">
      <div ref={host} className="absolute inset-0" />
      {/* tap anywhere to flip */}
      {phase === "playing" && <button aria-label="flip" onPointerDown={() => api.current?.flip()} className="absolute inset-0 z-10 [touch-action:none]" />}
      <GloamCheers />
      {needLight && <NeedLight message={needLight} onClose={() => setNeedLight(null)} />}

      {phase === "playing" && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between p-4">
            <div>
              <div className="text-[34px] leading-none font-bold tabular-nums" style={{ color: ACCENT, ...DISPLAY }}>{distance}m</div>
              <div className="mt-1 text-[13px] text-[#6f8aa6]">best {meta.best}m</div>
            </div>
            {combo > 2 && <div style={DISPLAY} className="text-[22px] font-semibold text-[#bfefff] tabular-nums">x{combo}</div>}
          </div>

          <AnimatePresence>
            {pop && (
              <motion.div
                key={pop.id}
                initial={{ opacity: 0, scale: 0.6, y: 8 }}
                animate={{ opacity: 1, scale: pop.kind === "best" ? 1.1 : 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                transition={{ type: "spring", stiffness: 480, damping: 20 }}
                className="pointer-events-none absolute inset-x-0 top-[28%] z-20 text-center"
              >
                <span
                  style={DISPLAY}
                  className={
                    pop.kind === "best"
                      ? "text-[32px] font-semibold tracking-wide text-[#ffe08a] drop-shadow-[0_0_26px_rgb(255_224_138/0.8)]"
                      : pop.kind === "milestone"
                        ? "text-[30px] font-semibold tabular-nums text-[#eafbff] drop-shadow-[0_0_22px_rgb(142_240_255/0.7)]"
                        : "text-[26px] font-semibold text-[#bfefff] drop-shadow-[0_0_22px_rgb(142_240_255/0.7)]"
                  }
                >
                  {pop.text}
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          <p className="pointer-events-none absolute inset-x-0 bottom-3 z-20 text-center text-[12px] text-[#4f6a86]">tap / space to flip · don&rsquo;t touch the dark</p>
        </>
      )}

      {phase === "start" && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-6 bg-[#05060e]/55 px-6 text-center">
          <div>
            <h1 style={DISPLAY} className="text-[62px] leading-none font-semibold text-[#eafbff]">Dart</h1>
            <p className="mt-2 max-w-[42ch] text-[15px] leading-relaxed text-[#9bb3c9]">
              A bolt of light through a collapsing dark. One tap flips you between the rails — thread the spikes,
              flip at the last hair for a <span style={{ color: ACCENT }}>clutch</span>, and go one run further.
            </p>
          </div>
          <button onClick={begin} className="rounded-full px-10 py-3 text-[18px] font-semibold text-[#05141a] transition-transform hover:scale-[1.03]" style={{ background: ACCENT }}>
            run
          </button>
          <p className="text-[13px] text-[#4f6a86]">tap or space to flip · best {meta.best}m</p>
          <Link href="/arcade" className="text-[13px] text-[#6f8aa6] underline-offset-4 hover:text-[#bfefff] hover:underline">
            ← back to the arcade
          </Link>
        </div>
      )}

      <AnimatePresence>
        {phase === "over" && result && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-[#05060e]/80 px-6 text-center">
            <h2 style={DISPLAY} className="text-[28px] font-semibold text-[#eafbff]">the dark caught you</h2>
            <div className="flex flex-col items-center">
              <span className="text-[56px] font-semibold tabular-nums" style={{ color: ACCENT, ...DISPLAY }}>{result.distance}m</span>
              <span className="text-[12px] text-[#6f8aa6]">best {meta.best}m</span>
            </div>
            {result.newBest && result.distance > 0 && <div className="text-[13px] text-[#9fffcf]">new best</div>}
            <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
              <button onClick={begin} className="rounded-full px-7 py-2 text-[16px] font-semibold text-[#05141a] transition-transform hover:scale-[1.03]" style={{ background: ACCENT }}>
                one more
              </button>
              <button onClick={share} className="rounded-full border border-white/15 px-5 py-2 text-[14px] text-[#bfefff] hover:bg-white/5">
                {copied ? "copied" : "share"}
              </button>
              <Link href="/arcade" className="rounded-full border border-white/15 px-5 py-2 text-[14px] text-[#bfefff] hover:bg-white/5">
                arcade
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
