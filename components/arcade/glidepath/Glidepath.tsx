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
const DEFAULT_META: Meta = { bestDistance: 0, bestScore: 0, runs: 0 };

export function Glidepath() {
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
  const [glow, setGlow] = useState(1);
  const [flow, setFlow] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [muted, setMuted] = useState(false);
  const [result, setResult] = useState<{ distance: number; score: number; newBest: boolean } | null>(null);
  const comboT = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* eslint-disable react-hooks/set-state-in-effect -- one-time client read of saved best */
  useEffect(() => {
    setMeta(loadMeta());
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const onEvent = useCallback((e: HudEvent) => {
    if (e.t === "hud") {
      setDistance(e.distance);
      setGlow(e.glow);
      setFlow(e.flow);
      setScore(e.score);
    } else if (e.t === "nearmiss") {
      setCombo(e.combo);
      if (comboT.current) clearTimeout(comboT.current);
      comboT.current = setTimeout(() => setCombo(0), 1100);
    } else if (e.t === "over") {
      const { meta: next, newBest } = recordRun(metaRef.current, e.distance, e.score);
      setMeta(next);
      setResult({ distance: e.distance, score: e.score, newBest });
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
    const gate = await spendPlay("glidepath");
    if (!gate.ok) return setNeedLight(gate.error ?? "Teach Gloam for more light to play.");
    setDistance(0);
    setGlow(1);
    setFlow(0);
    setScore(0);
    setCombo(0);
    setResult(null);
    const game = await makeGame({ host: host.current, reduced: !!reduce, onEvent });
    api.current = game;
    game.setMuted(muted);
    setPhase("playing");
    await game.start();
  }, [teardown, reduce, onEvent, muted]);

  const steer = useCallback(
    (dir: number) => (e: React.PointerEvent) => {
      e.preventDefault();
      api.current?.setSteer(dir);
    },
    [],
  );
  const toggleMute = () => {
    const m = !muted;
    setMuted(m);
    api.current?.setMuted(m);
  };

  const rank = rankFor(meta.bestDistance);

  return (
    <div data-age-style="senior" style={BODY} className="relative h-dvh w-full overflow-hidden bg-[#0a0812] text-[#e8e4f0] select-none">
      <div ref={host} className="absolute inset-0" />
      <GloamCheers />
      {needLight && <NeedLight message={needLight} onClose={() => setNeedLight(null)} />}

      {/* ---------- playing HUD + steer zones ---------- */}
      {phase === "playing" && (
        <>
          {/* flow bloom: a warm vignette that breathes in as flow climbs, echoing the canvas. Off for reduced-motion. */}
          {!reduce && (
            <div
              className="pointer-events-none absolute inset-0 z-[4]"
              aria-hidden
              style={{
                opacity: flow,
                boxShadow: "inset 0 0 160px 20px rgba(255,200,120,0.28)",
                transition: "opacity 120ms linear",
              }}
            />
          )}

          {/* steer zones (touch/mouse). keyboard A/D or arrows also work. */}
          <div className="absolute inset-0 z-[5] flex" aria-hidden>
            <div className="h-full flex-1 [touch-action:none]" onPointerDown={steer(-1)} onPointerUp={steer(0)} onPointerLeave={steer(0)} onPointerCancel={steer(0)} />
            <div className="h-full flex-1 [touch-action:none]" onPointerDown={steer(1)} onPointerUp={steer(0)} onPointerLeave={steer(0)} onPointerCancel={steer(0)} />
          </div>

          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between p-4">
            <div className="flex flex-col">
              <span className="text-[34px] leading-none font-bold tabular-nums text-[#e8e4f0]">{distance}m</span>
              <span className="mt-1 text-[13px] text-[#9f97c0] tabular-nums">{score.toLocaleString()}</span>
            </div>
            <button onClick={toggleMute} className="pointer-events-auto rounded-full border border-white/15 px-3 py-1 text-[13px] text-[#cfc7e6] hover:bg-white/5">
              {muted ? "unmute" : "mute"}
            </button>
          </div>

          {/* light (glow) + flow, bottom-center, as light not bars-of-numbers */}
          <div className="pointer-events-none absolute inset-x-0 bottom-5 z-10 flex flex-col items-center gap-1.5">
            <div className="h-[6px] w-56 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full transition-[width] duration-100" style={{ width: `${glow * 100}%`, background: flow > 0.5 ? "#ffd27a" : "#9fd8ff" }} />
            </div>
            <span className="text-[11px] tracking-[0.15em] text-[#8a82a8] uppercase">{flow > 0.66 ? "in the flow" : flow > 0.3 ? "picking up" : "light"}</span>
          </div>

          <AnimatePresence>
            {combo >= 3 && (
              <motion.div key={combo} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="pointer-events-none absolute inset-x-0 top-[30%] z-10 text-center">
                <span style={DISPLAY} className="text-[26px] font-semibold text-[#ffd27a] drop-shadow-[0_0_16px_rgb(255_210_122/0.5)]">{combo} skims</span>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}

      {/* ---------- start ---------- */}
      {phase === "start" && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-6 bg-[#0a0812]/55 px-6 text-center">
          <div>
            <h1 style={DISPLAY} className="text-[56px] leading-none font-semibold text-[#f6efff]">Glidepath</h1>
            <p className="mt-2 max-w-[42ch] text-[15px] text-[#b3abce]">
              Ride Gloam&rsquo;s ribbon of light down the valley. Weave the shadow — the closer you skim it, the faster and brighter you glow. Grab fireflies, don&rsquo;t fade out.
            </p>
          </div>
          <button onClick={begin} className="rounded-full bg-[#9fd8ff] px-10 py-3 text-[18px] font-semibold text-[#0a1826] transition-transform hover:scale-[1.03]">
            play
          </button>
          <p className="text-[13px] text-[#6f669a]">
            steer: A/D or ← → · or hold the left/right side of the screen · best {meta.bestDistance}m · {rank}
          </p>
          <Link href="/arcade" className="text-[13px] text-[#8a82a8] underline-offset-4 hover:text-[#cfc7e6] hover:underline">
            ← back to the arcade
          </Link>
        </div>
      )}

      {/* ---------- over ---------- */}
      <AnimatePresence>
        {phase === "over" && result && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-5 bg-[#0a0812]/70 px-6 text-center">
            <h2 style={DISPLAY} className="text-[32px] font-semibold text-[#f6efff]">you faded out</h2>
            <div className="flex gap-8">
              <Stat label="distance" value={`${result.distance}m`} />
              <Stat label="score" value={result.score.toLocaleString()} />
            </div>
            <div style={DISPLAY} className="text-[20px] text-[#9fd8ff]">{rankFor(result.distance)}</div>
            {result.newBest && result.distance > 0 && <div className="text-[13px] text-[#d6ee8a]">new best!</div>}
            <div className="mt-2 flex gap-3">
              <button onClick={begin} className="rounded-full bg-[#9fd8ff] px-6 py-2 text-[15px] font-semibold text-[#0a1826] hover:scale-[1.03]">
                glide again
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
