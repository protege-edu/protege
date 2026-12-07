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
const DEFAULT_META: Meta = { bestDistance: 0, bestChain: 0, runs: 0 };

export function Tether() {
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
  const [chain, setChain] = useState(0);
  const [attached, setAttached] = useState(false);
  const [result, setResult] = useState<{ distance: number; chain: number; newBest: boolean } | null>(null);

  /* eslint-disable react-hooks/set-state-in-effect -- one-time client read of saved best */
  useEffect(() => {
    setMeta(loadMeta());
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const onEvent = useCallback((e: HudEvent) => {
    if (e.t === "hud") {
      setDistance(e.distance);
      setChain(e.chain);
      setAttached(e.attached);
    } else if (e.t === "grab") {
      setChain(e.chain);
    } else if (e.t === "over") {
      const { meta: next, newBest } = recordRun(metaRef.current, e.distance, e.chain);
      setMeta(next);
      setResult({ distance: e.distance, chain: e.chain, newBest });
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
    const gate = await spendPlay("tether");
    if (!gate.ok) return setNeedLight(gate.error ?? "Teach Gloam for more light to play.");
    setDistance(0);
    setChain(0);
    setResult(null);
    const game = await makeGame({ host: host.current, reduced: !!reduce, onEvent });
    api.current = game;
    setPhase("playing");
    await game.start();
  }, [teardown, reduce, onEvent]);

  // hold anywhere (or space) to grab; release to fly
  useEffect(() => {
    if (phase !== "playing") return;
    const dn = (e: KeyboardEvent) => {
      if ((e.key === " " || e.key === "ArrowUp" || e.key === "Enter") && !e.repeat) {
        e.preventDefault();
        api.current?.setHold(true);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "ArrowUp" || e.key === "Enter") api.current?.setHold(false);
    };
    window.addEventListener("keydown", dn);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", dn);
      window.removeEventListener("keyup", up);
    };
  }, [phase]);

  const rank = rankFor(meta.bestDistance);

  return (
    <div data-age-style="senior" style={BODY} className="relative h-dvh w-full overflow-hidden bg-[#070912] text-[#e8e4f0] select-none">
      <div ref={host} className="absolute inset-0" />
      <GloamCheers />
      {needLight && <NeedLight message={needLight} onClose={() => setNeedLight(null)} />}

      {phase === "playing" && (
        <>
          {/* full-screen hold surface */}
          <div
            className="absolute inset-0 z-[5] [touch-action:none]"
            onPointerDown={(e) => {
              e.preventDefault();
              api.current?.setHold(true);
            }}
            onPointerUp={() => api.current?.setHold(false)}
            onPointerLeave={() => api.current?.setHold(false)}
            onPointerCancel={() => api.current?.setHold(false)}
          />
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between p-5">
            <div>
              <div style={DISPLAY} className="text-[34px] leading-none font-bold tabular-nums text-[#e8e4f0]">{distance}m</div>
              <div className="mt-1 text-[13px] text-[#9fb2cc]">{chain > 0 ? `${chain} swings` : "distance"}</div>
            </div>
            <div className={`text-[13px] ${attached ? "text-[#9fd8ff]" : "text-[#8a82a8]"}`}>{attached ? "holding" : "flying"}</div>
          </div>
          <p className="pointer-events-none absolute inset-x-0 bottom-6 z-10 text-center text-[13px] text-[#8a82a8]">hold to grab · release to fly</p>
        </>
      )}

      {phase === "start" && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-6 bg-[#070912]/50 px-6 text-center">
          <div>
            <h1 style={DISPLAY} className="text-[56px] leading-none font-semibold text-[#f6efff]">Tether</h1>
            <p className="mt-2 max-w-[42ch] text-[15px] text-[#b3abce]">
              Hold to catch a beam of light on the nearest anchor and swing. Let go at the top of the arc to fly, then catch the next one. Chain your swings across the night — just don&rsquo;t fall into the dark.
            </p>
          </div>
          <button onClick={begin} className="rounded-full bg-[#9fd8ff] px-10 py-3 text-[18px] font-semibold text-[#0a1826] transition-transform hover:scale-[1.03]">
            play
          </button>
          <p className="text-[13px] text-[#6f669a]">hold anywhere or press space · release to let go · best {meta.bestDistance}m · {rank}</p>
          <Link href="/arcade" className="text-[13px] text-[#8a82a8] underline-offset-4 hover:text-[#cfc7e6] hover:underline">
            ← back to the arcade
          </Link>
        </div>
      )}

      <AnimatePresence>
        {phase === "over" && result && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-5 bg-[#070912]/72 px-6 text-center">
            <h2 style={DISPLAY} className="text-[32px] font-semibold text-[#f6efff]">into the dark</h2>
            <div className="flex gap-8">
              <Stat label="distance" value={`${result.distance}m`} />
              <Stat label="swings" value={String(result.chain)} />
            </div>
            <div style={DISPLAY} className="text-[20px] text-[#9fd8ff]">{rankFor(result.distance)}</div>
            {result.newBest && result.distance > 0 && <div className="text-[13px] text-[#d6ee8a]">new best!</div>}
            <div className="mt-2 flex gap-3">
              <button onClick={begin} className="rounded-full bg-[#9fd8ff] px-6 py-2 text-[15px] font-semibold text-[#0a1826] hover:scale-[1.03]">
                swing again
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
