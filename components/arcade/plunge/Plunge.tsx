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
const DEFAULT_META: Meta = { bestScore: 0, bestDepth: 0, runs: 0 };

// gold → danger-orange/red as the risk (intensity) climbs
function haulColor(intensity: number) {
  const r = 255;
  const g = Math.round(230 - intensity * 120);
  const b = Math.round(168 - intensity * 150);
  return `rgb(${r},${Math.max(60, g)},${Math.max(30, b)})`;
}

export function Plunge() {
  const reduce = useReducedMotion();
  const host = useRef<HTMLDivElement | null>(null);
  const api = useRef<GameApi | null>(null);

  const [meta, setMeta] = useState<Meta>(DEFAULT_META);
  const metaRef = useRef(meta);
  useEffect(() => {
    metaRef.current = meta;
  }, [meta]);

  const [phase, setPhase] = useState<Phase>("start");
  const [depth, setDepth] = useState(0);
  const [haul, setHaul] = useState(0);
  const [mult, setMult] = useState(1);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [intensity, setIntensity] = useState(0);
  const [banked, setBanked] = useState<{ id: number; amount: number } | null>(null);
  const [lost, setLost] = useState<{ id: number; amount: number } | null>(null);
  const [result, setResult] = useState<{ score: number; depth: number; newBest: boolean } | null>(null);
  const bankId = useRef(0);
  const lostId = useRef(0);
  const haulRef = useRef(0); // last haul the HUD saw, so a hit can show what the dark ate

  /* eslint-disable react-hooks/set-state-in-effect -- one-time client read of saved best */
  useEffect(() => {
    setMeta(loadMeta());
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const onEvent = useCallback((e: HudEvent) => {
    if (e.t === "hud") {
      setDepth(e.depth);
      setHaul(e.haul);
      haulRef.current = e.haul;
      setMult(e.mult);
      setScore(e.score);
      setLives(e.lives);
      setIntensity(e.intensity);
    } else if (e.t === "bank") {
      bankId.current += 1;
      setBanked({ id: bankId.current, amount: e.amount });
    } else if (e.t === "hit") {
      setLives(e.lives);
      // the dark just ate whatever was un-banked — show it tearing away
      if (haulRef.current >= 1) {
        lostId.current += 1;
        setLost({ id: lostId.current, amount: haulRef.current });
      }
      haulRef.current = 0;
    } else if (e.t === "over") {
      const { meta: next, newBest } = recordRun(metaRef.current, e.score, e.depth);
      setMeta(next);
      setResult({ score: e.score, depth: e.depth, newBest });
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
    const gate = await spendPlay("plunge");
    if (!gate.ok) return setNeedLight(gate.error ?? "Teach Gloam for more light to play.");
    setDepth(0);
    setHaul(0);
    setMult(1);
    setScore(0);
    setLives(3);
    setIntensity(0);
    setBanked(null);
    setLost(null);
    haulRef.current = 0;
    setResult(null);
    const game = await makeGame({ host: host.current, reduced: !!reduce, onEvent });
    api.current = game;
    setPhase("playing");
    await game.start();
  }, [teardown, reduce, onEvent]);

  const steer = useCallback(
    (dir: number) => (e: React.PointerEvent) => {
      e.preventDefault();
      api.current?.setSteer(dir);
    },
    [],
  );
  const bank = () => api.current?.bank();

  const rank = rankFor(meta.bestScore);
  const col = haulColor(intensity);

  return (
    <div data-age-style="senior" style={BODY} className="relative h-dvh w-full overflow-hidden bg-[#05060e] text-[#e8e4f0] select-none">
      <div ref={host} className="absolute inset-0" />
      <GloamCheers />
      {needLight && <NeedLight message={needLight} onClose={() => setNeedLight(null)} />}

      {phase === "playing" && (
        <>
          {/* steer zones */}
          <div className="absolute inset-0 z-[5] flex" aria-hidden>
            <div className="h-full flex-1 [touch-action:none]" onPointerDown={steer(-1)} onPointerUp={steer(0)} onPointerLeave={steer(0)} onPointerCancel={steer(0)} />
            <div className="h-full flex-1 [touch-action:none]" onPointerDown={steer(1)} onPointerUp={steer(0)} onPointerLeave={steer(0)} onPointerCancel={steer(0)} />
          </div>

          {/* top HUD: depth, score, lives */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between p-4">
            <div>
              <div style={DISPLAY} className="text-[24px] leading-none font-bold tabular-nums text-[#cfd8ee]">{depth}m</div>
              <div className="mt-1 text-[13px] text-[#8a93b5]">banked · {score.toLocaleString()}</div>
            </div>
            <div className="flex gap-1.5">
              {[0, 1, 2].map((i) => (
                <span key={i} className={`h-2.5 w-2.5 rounded-full ${i < lives ? "bg-[#9fd8ff]" : "bg-white/15"}`} />
              ))}
            </div>
          </div>

          {/* THE HAUL — the thing you're risking */}
          <div className="pointer-events-none absolute inset-x-0 top-[16%] z-10 flex flex-col items-center">
            <motion.div
              animate={reduce ? undefined : { scale: 1 + intensity * 0.14 }}
              transition={{ duration: 0.2 }}
              style={{ ...DISPLAY, color: col, textShadow: `0 0 ${12 + intensity * 40}px ${col}` }}
              className="text-[64px] leading-none font-bold tabular-nums"
            >
              {haul.toLocaleString()}
            </motion.div>
            <motion.div
              animate={reduce ? undefined : { scale: 1 + intensity * 0.1 }}
              transition={{ duration: 0.2 }}
              className="mt-1 text-[16px] font-bold tabular-nums"
              style={{ color: col, textShadow: `0 0 ${intensity * 14}px ${col}` }}
            >
              ×{mult.toFixed(1)}
            </motion.div>
            <AnimatePresence>
              {banked && (
                <motion.div
                  key={banked.id}
                  initial={{ opacity: 0, y: 0, scale: reduce ? 1 : 1.25 }}
                  animate={{ opacity: 1, y: -40, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.8 }}
                  className="absolute -top-2 text-[20px] font-bold text-[#9fd8ff]"
                  style={{ textShadow: "0 0 16px rgb(159 216 255 / 0.7)" }}
                >
                  +{banked.amount.toLocaleString()} banked
                </motion.div>
              )}
            </AnimatePresence>
            <AnimatePresence>
              {lost && (
                <motion.div
                  key={lost.id}
                  initial={{ opacity: 1, y: 0, scale: 1 }}
                  animate={reduce ? { opacity: 0 } : { opacity: 0, y: 70, scale: 0.6, rotate: 8 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.65, ease: "easeIn" }}
                  className="absolute top-0 text-[44px] font-bold tabular-nums text-[#ff6b7e]"
                  style={{ ...DISPLAY, textShadow: "0 0 24px rgb(209 58 82 / 0.8)" }}
                >
                  −{lost.amount.toLocaleString()}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* BANK button — pulses more insistently the more you're risking (cash out!) */}
          <div className="absolute inset-x-0 bottom-7 z-20 flex justify-center">
            <motion.button
              onClick={bank}
              disabled={haul < 1}
              animate={reduce || haul < 1 ? undefined : { scale: [1, 1 + intensity * 0.06, 1] }}
              transition={{ duration: Math.max(0.5, 1.1 - intensity * 0.7), repeat: Infinity, ease: "easeInOut" }}
              className="pointer-events-auto rounded-full px-10 py-3 text-[18px] font-semibold transition-colors disabled:opacity-35"
              style={{ backgroundColor: haul >= 1 ? "#9fd8ff" : "#2a3350", color: "#06101e", boxShadow: haul >= 1 ? `0 0 ${10 + intensity * 34}px rgb(159 216 255 / ${0.5 + intensity * 0.3})` : "none" }}
            >
              bank {haul >= 1 ? haul.toLocaleString() : ""}
            </motion.button>
          </div>
          <p className="pointer-events-none absolute inset-x-0 bottom-[86px] z-10 text-center text-[12px] text-[#6f7799]">hold a side to steer · space to bank</p>
        </>
      )}

      {phase === "start" && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-6 bg-[#05060e]/55 px-6 text-center">
          <div>
            <h1 style={DISPLAY} className="text-[56px] leading-none font-semibold text-[#f6efff]">Plunge</h1>
            <p className="mt-2 max-w-[44ch] text-[15px] text-[#b3abce]">
              Dive into the dark. Every mote of light is worth your multiplier — and it only climbs the longer you don&rsquo;t bank. Cash out to keep it safe, or push deeper for more. One touch of the dark and your haul is gone.
            </p>
          </div>
          <button onClick={begin} className="rounded-full bg-[#9fd8ff] px-10 py-3 text-[18px] font-semibold text-[#06101e] transition-transform hover:scale-[1.03]">
            dive
          </button>
          <p className="text-[13px] text-[#6f669a]">steer with the sides (or A/D) · bank with space · best {meta.bestScore.toLocaleString()} · {rank}</p>
          <Link href="/arcade" className="text-[13px] text-[#8a82a8] underline-offset-4 hover:text-[#cfc7e6] hover:underline">
            ← back to the arcade
          </Link>
        </div>
      )}

      <AnimatePresence>
        {phase === "over" && result && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-5 bg-[#05060e]/75 px-6 text-center">
            <h2 style={DISPLAY} className="text-[32px] font-semibold text-[#f6efff]">the dark took it</h2>
            <div className="flex gap-8">
              <Stat label="banked" value={result.score.toLocaleString()} />
              <Stat label="depth" value={`${result.depth}m`} />
            </div>
            <div style={DISPLAY} className="text-[20px] text-[#9fd8ff]">{rankFor(result.score)}</div>
            {result.newBest && result.score > 0 && <div className="text-[13px] text-[#d6ee8a]">new best!</div>}
            <div className="mt-2 flex gap-3">
              <button onClick={begin} className="rounded-full bg-[#9fd8ff] px-6 py-2 text-[15px] font-semibold text-[#06101e] hover:scale-[1.03]">
                dive again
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
