"use client";

import { GloamCheers } from "../GloamCheers";
import { NeedLight } from "../NeedLight";
import { spendPlay } from "@/lib/arcade/charms-client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { loadMeta, recordRun, rankFor, fmtTime, type Meta } from "./meta";
import { makeGame, type GameApi, type HudEvent } from "./game";

const DISPLAY = { fontFamily: "var(--font-fraunces)" } as const;
const BODY = { fontFamily: "var(--font-atkinson)" } as const;

type Phase = "start" | "playing" | "over";
const DEFAULT_META: Meta = { bestTime: 0, bestScore: 0, runs: 0 };

export function Vigil() {
  const reduce = useReducedMotion();
  const host = useRef<HTMLDivElement | null>(null);
  const api = useRef<GameApi | null>(null);

  const [meta, setMeta] = useState<Meta>(DEFAULT_META);
  const metaRef = useRef(meta);
  useEffect(() => {
    metaRef.current = meta;
  }, [meta]);

  const [phase, setPhase] = useState<Phase>("start");
  const [time, setTime] = useState(0);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [focus, setFocus] = useState(0);
  const [combo, setCombo] = useState(0);
  const [result, setResult] = useState<{ time: number; score: number; newBest: boolean } | null>(null);
  const [needLight, setNeedLight] = useState<string | null>(null);
  const comboT = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* eslint-disable react-hooks/set-state-in-effect -- one-time client read of saved best */
  useEffect(() => {
    setMeta(loadMeta());
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const onEvent = useCallback((e: HudEvent) => {
    if (e.t === "hud") {
      setTime(e.time);
      setScore(e.score);
      setLives(e.lives);
      setFocus(e.focus);
    } else if (e.t === "graze") {
      setCombo(e.combo);
      if (comboT.current) clearTimeout(comboT.current);
      comboT.current = setTimeout(() => setCombo(0), 900);
    } else if (e.t === "hit") {
      setLives(e.lives);
    } else if (e.t === "over") {
      const { meta: next, newBest } = recordRun(metaRef.current, e.time, e.score);
      setMeta(next);
      setResult({ time: e.time, score: e.score, newBest });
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
    const gate = await spendPlay("vigil"); // a run costs a spark of teaching-light
    if (!gate.ok) return setNeedLight(gate.error ?? "Teach Gloam for more light to play.");
    setTime(0);
    setScore(0);
    setLives(3);
    setFocus(0);
    setCombo(0);
    setResult(null);
    const game = await makeGame({ host: host.current, reduced: !!reduce, onEvent });
    api.current = game;
    setPhase("playing");
    await game.start();
  }, [teardown, reduce, onEvent]);

  const holdFocus = useCallback(
    (on: boolean) => (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      api.current?.setFocus(on);
    },
    [],
  );
  const doFlare = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    api.current?.flare();
  }, []);

  const rank = rankFor(meta.bestTime);

  return (
    <div data-age-style="senior" style={BODY} className="relative h-dvh w-full overflow-hidden bg-[#070611] text-[#e8e4f0] select-none">
      <div ref={host} className="absolute inset-0" />
      <GloamCheers />
      {needLight && <NeedLight message={needLight} onClose={() => setNeedLight(null)} />}

      {phase === "playing" && (
        <>
          {/* HUD — pointer-transparent so the canvas gets the move-to-dodge pointer */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between p-4">
            <div>
              <div style={DISPLAY} className="text-[32px] leading-none font-bold tabular-nums text-[#e8e4f0]">{fmtTime(time)}</div>
              <div className="mt-1 text-[13px] text-[#9f97c0] tabular-nums">{score.toLocaleString()}</div>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <div className="flex gap-1.5">
                {Array.from({ length: Math.max(3, lives) }, (_, i) => (
                  <span key={i} className={`h-2.5 w-2.5 rounded-full ${i < lives ? "bg-[#79c8ff]" : "bg-white/15"}`} />
                ))}
              </div>
              <div
                className="h-[5px] w-28 overflow-hidden rounded-full bg-white/10"
                style={focus >= 1 ? { boxShadow: "0 0 10px 1px rgba(198,160,255,0.65)" } : undefined}
              >
                <div className="h-full rounded-full transition-[width] duration-100" style={{ width: `${focus * 100}%`, background: focus >= 1 ? "#c6a0ff" : "#9fd8ff" }} />
              </div>
              {focus >= 1 && (
                <motion.span
                  animate={reduce ? undefined : { opacity: [1, 0.55, 1] }}
                  transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
                  className="text-[11px] font-bold tracking-wide text-[#c6a0ff]"
                >
                  FLARE READY · space
                </motion.span>
              )}
            </div>
          </div>

          <AnimatePresence>
            {combo >= 3 && (
              <motion.div
                key={combo}
                initial={{ opacity: 0, scale: reduce ? 1 : 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ type: "spring", stiffness: 520, damping: 18 }}
                className="pointer-events-none absolute inset-x-0 top-[22%] z-10 text-center"
              >
                <span
                  style={{ ...DISPLAY, fontSize: `${Math.min(22 + combo, 44)}px`, color: combo >= 12 ? "#ffd27a" : combo >= 7 ? "#ff9ad1" : "#c6a0ff" }}
                  className="font-semibold tabular-nums"
                >
                  {combo} graze
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* touch controls: focus (hold) + flare */}
          <button
            onPointerDown={holdFocus(true)}
            onPointerUp={holdFocus(false)}
            onPointerLeave={holdFocus(false)}
            onPointerCancel={holdFocus(false)}
            className="absolute bottom-6 left-6 z-20 rounded-full border border-white/15 bg-white/[0.04] px-5 py-3 text-[13px] text-[#cfc7e6] [touch-action:none] active:bg-white/10"
          >
            focus
          </button>
          <button
            onPointerDown={doFlare}
            disabled={focus < 1}
            className="absolute right-6 bottom-6 z-20 rounded-full px-5 py-3 text-[13px] font-semibold [touch-action:none] disabled:opacity-35"
            style={{ backgroundColor: focus >= 1 ? "#c6a0ff" : "#2a2440", color: "#160a26" }}
          >
            flare
          </button>
          <p className="pointer-events-none absolute inset-x-0 bottom-1 z-10 text-center text-[11px] text-[#6f669a]">move to dodge · hold focus to slow + aim · flare clears the screen</p>
        </>
      )}

      {phase === "start" && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-6 bg-[#070611]/55 px-6 text-center">
          <div>
            <h1 style={DISPLAY} className="text-[56px] leading-none font-semibold text-[#f6efff]">Vigil</h1>
            <p className="mt-2 max-w-[44ch] text-[15px] text-[#b3abce]">
              You are a small light. The dark throws everything it has. Move to weave through — skim a bolt without touching it to charge your flare, hold focus to thread the needle, and keep your light alive as long as you can.
            </p>
          </div>
          <button onClick={begin} className="rounded-full bg-[#79c8ff] px-10 py-3 text-[18px] font-semibold text-[#06101e] transition-transform hover:scale-[1.03]">
            hold the light
          </button>
          <p className="text-[13px] text-[#6f669a]">move with the mouse/finger or WASD · hold shift to focus · space to flare · best {fmtTime(meta.bestTime)} · {rank}</p>
          <Link href="/arcade" className="text-[13px] text-[#8a82a8] underline-offset-4 hover:text-[#cfc7e6] hover:underline">
            ← back to the arcade
          </Link>
        </div>
      )}

      <AnimatePresence>
        {phase === "over" && result && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-5 bg-[#070611]/75 px-6 text-center">
            <h2 style={DISPLAY} className="text-[32px] font-semibold text-[#f6efff]">the dark won</h2>
            <div className="flex gap-8">
              <Stat label="survived" value={fmtTime(result.time)} />
              <Stat label="score" value={result.score.toLocaleString()} />
            </div>
            <div style={DISPLAY} className="text-[20px] text-[#79c8ff]">{rankFor(result.time)}</div>
            {result.newBest && result.time > 0 && <div className="text-[13px] text-[#d6ee8a]">new best!</div>}
            <div className="mt-2 flex gap-3">
              <button onClick={begin} className="rounded-full bg-[#79c8ff] px-6 py-2 text-[15px] font-semibold text-[#06101e] hover:scale-[1.03]">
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

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span style={DISPLAY} className="text-[30px] font-semibold tabular-nums text-[#e8e4f0]">{value}</span>
      <span className="text-[12px] text-[#8a82a8]">{label}</span>
    </div>
  );
}
