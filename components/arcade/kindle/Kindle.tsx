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
const DEFAULT_META: Meta = { bestPercent: 0, runs: 0 };

export function Kindle() {
  const reduce = useReducedMotion();
  const host = useRef<HTMLDivElement | null>(null);
  const api = useRef<GameApi | null>(null);

  const [meta, setMeta] = useState<Meta>(DEFAULT_META);
  const metaRef = useRef(meta);
  useEffect(() => {
    metaRef.current = meta;
  }, [meta]);

  const [phase, setPhase] = useState<Phase>("start");
  const [percent, setPercent] = useState(0);
  const [enemies, setEnemies] = useState(0);
  const [claimFlash, setClaimFlash] = useState<{ id: number; gained: number } | null>(null);
  const [result, setResult] = useState<{ percent: number; newBest: boolean } | null>(null);
  const flashId = useRef(0);

  /* eslint-disable react-hooks/set-state-in-effect -- one-time client read of saved best */
  useEffect(() => {
    setMeta(loadMeta());
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const onEvent = useCallback((e: HudEvent) => {
    if (e.t === "hud") {
      setPercent(e.percent);
      setEnemies(e.enemies);
    } else if (e.t === "claim") {
      setPercent(e.percent);
      if (e.gained > 0) {
        flashId.current += 1;
        setClaimFlash({ id: flashId.current, gained: e.gained });
      }
    } else if (e.t === "over") {
      const { meta: next, newBest } = recordRun(metaRef.current, e.percent);
      setMeta(next);
      setResult({ percent: e.percent, newBest });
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
    const gate = await spendPlay("kindle");
    if (!gate.ok) return setNeedLight(gate.error ?? "Teach Gloam for more light to play.");
    setPercent(0);
    setEnemies(0);
    setClaimFlash(null);
    setResult(null);
    const game = await makeGame({ host: host.current, reduced: !!reduce, onEvent });
    api.current = game;
    setPhase("playing");
    await game.start();
  }, [teardown, reduce, onEvent]);

  // keyboard direction
  useEffect(() => {
    if (phase !== "playing") return;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "a" || k === "arrowleft") api.current?.setDir(-1, 0);
      else if (k === "d" || k === "arrowright") api.current?.setDir(1, 0);
      else if (k === "w" || k === "arrowup") api.current?.setDir(0, -1);
      else if (k === "s" || k === "arrowdown") api.current?.setDir(0, 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  const dir = useCallback(
    (dx: number, dy: number) => (e: React.PointerEvent) => {
      e.preventDefault();
      api.current?.setDir(dx, dy);
    },
    [],
  );

  const rank = rankFor(meta.bestPercent);

  return (
    <div data-age-style="senior" style={BODY} className="relative h-dvh w-full overflow-hidden bg-[#06060f] text-[#e8e4f0] select-none">
      <div ref={host} className="absolute inset-0" />
      <GloamCheers />
      {needLight && <NeedLight message={needLight} onClose={() => setNeedLight(null)} />}

      {phase === "playing" && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between p-4">
            <div>
              <div style={DISPLAY} className="text-[34px] leading-none font-bold tabular-nums text-[#ffe6a8]">{percent}%</div>
              <div className="mt-1 text-[13px] text-[#9fb2cc]">lit · best {meta.bestPercent}%</div>
            </div>
            <div className="text-[13px] text-[#b89adc]">{enemies} in the dark</div>
          </div>

          <AnimatePresence>
            {claimFlash && (
              <motion.div
                key={claimFlash.id}
                initial={{ opacity: 0, scale: 0.6, y: 10 }}
                animate={{ opacity: 1, scale: reduce ? 1 : 1 + Math.min(0.5, claimFlash.gained / 30), y: 0 }}
                exit={{ opacity: 0, y: -14 }}
                transition={{ type: "spring", stiffness: 420, damping: 22 }}
                className="pointer-events-none absolute inset-x-0 top-[24%] z-10 text-center"
              >
                <span style={DISPLAY} className="text-[30px] font-semibold text-[#ffe6a8] drop-shadow-[0_0_24px_rgb(255_210_122/0.65)]">+{claimFlash.gained}% kindled</span>
                {claimFlash.gained >= 8 && <div className="mt-1 text-[13px] font-medium tracking-wide text-[#ffd27a]">the valley remembers this</div>}
              </motion.div>
            )}
          </AnimatePresence>

          {/* touch D-pad */}
          <div className="absolute right-5 bottom-5 z-20 grid grid-cols-3 grid-rows-3 gap-1.5 [touch-action:none]">
            <span />
            <DpadBtn onDown={dir(0, -1)}>↑</DpadBtn>
            <span />
            <DpadBtn onDown={dir(-1, 0)}>←</DpadBtn>
            <span />
            <DpadBtn onDown={dir(1, 0)}>→</DpadBtn>
            <span />
            <DpadBtn onDown={dir(0, 1)}>↓</DpadBtn>
            <span />
          </div>
          <p className="pointer-events-none absolute inset-x-0 bottom-2 z-10 text-center text-[12px] text-[#6f669a]">arrows / WASD to cut · close a loop on lit ground to kindle it · don&rsquo;t let the dark touch your line</p>
        </>
      )}

      {phase === "start" && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-6 bg-[#06060f]/55 px-6 text-center">
          <div>
            <h1 style={DISPLAY} className="text-[56px] leading-none font-semibold text-[#f6efff]">Kindle</h1>
            <p className="mt-2 max-w-[44ch] text-[15px] text-[#b3abce]">
              Cut a line of light into the dark, then close it back onto lit ground — everything you circled kindles, revealing the valley underneath. But your open line is fragile: if a shadow touches it, it&rsquo;s over. Light up as much of the night as you dare.
            </p>
          </div>
          <button onClick={begin} className="rounded-full bg-[#ffd27a] px-10 py-3 text-[18px] font-semibold text-[#1a1026] transition-transform hover:scale-[1.03]">
            kindle
          </button>
          <p className="text-[13px] text-[#6f669a]">arrows or WASD to move · best {meta.bestPercent}% lit · {rank}</p>
          <Link href="/arcade" className="text-[13px] text-[#8a82a8] underline-offset-4 hover:text-[#cfc7e6] hover:underline">
            ← back to the arcade
          </Link>
        </div>
      )}

      <AnimatePresence>
        {phase === "over" && result && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-5 bg-[#06060f]/75 px-6 text-center">
            <h2 style={DISPLAY} className="text-[32px] font-semibold text-[#f6efff]">the dark cut your line</h2>
            <Stat label="valley lit" value={`${result.percent}%`} />
            <div style={DISPLAY} className="text-[20px] text-[#ffd27a]">{rankFor(result.percent)}</div>
            {result.newBest && result.percent > 0 && <div className="text-[13px] text-[#d6ee8a]">new best!</div>}
            <div className="mt-2 flex gap-3">
              <button onClick={begin} className="rounded-full bg-[#ffd27a] px-6 py-2 text-[15px] font-semibold text-[#1a1026] hover:scale-[1.03]">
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

function DpadBtn({ onDown, children }: { onDown: (e: React.PointerEvent) => void; children: React.ReactNode }) {
  return (
    <button onPointerDown={onDown} className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/15 bg-white/[0.05] text-[18px] text-[#cfc7e6] [touch-action:none] active:bg-white/15">
      {children}
    </button>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col items-center">
      <span style={DISPLAY} className="text-[44px] font-semibold tabular-nums text-[#e8e4f0]">{value}</span>
      <span className="text-[12px] text-[#8a82a8]">{label}</span>
    </div>
  );
}
