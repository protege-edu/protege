"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { spendPlay } from "@/lib/arcade/charms-client";
import { NeedLight } from "../NeedLight";
import { GloamCheers } from "../GloamCheers";
import { loadMeta, recordRun, type Meta } from "./meta";
import { makeGame, type DeckIdea, type GameApi, type HudEvent } from "./game";

const DISPLAY = { fontFamily: "var(--font-fraunces)" } as const;
const BODY = { fontFamily: "var(--font-atkinson)" } as const;
const ACCENT = "#f4b740";

type Phase = "start" | "playing" | "over";
const DEFAULT_META: Meta = { best: 0, runs: 0 };

export function Emberfall() {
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
  const [light, setLight] = useState(3);
  const [combo, setCombo] = useState(0);
  const [pop, setPop] = useState<{ id: number; text: string } | null>(null);
  const [result, setResult] = useState<{ score: number; newBest: boolean; cleared: number } | null>(null);
  const [needLight, setNeedLight] = useState<string | null>(null);
  const popId = useRef(0);

  /* eslint-disable react-hooks/set-state-in-effect -- one-time client read of saved best */
  useEffect(() => {
    setMeta(loadMeta());
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const onEvent = useCallback((e: HudEvent) => {
    if (e.t === "hud") {
      setScore(e.score);
      setLight(e.light);
      setCombo(e.combo);
    } else if (e.t === "ignite") {
      popId.current += 1;
      setPop({ id: popId.current, text: e.idea });
    } else if (e.t === "hurt") {
      setLight(e.light);
    } else if (e.t === "over") {
      const { meta: next, newBest } = recordRun(metaRef.current, e.score);
      setMeta(next);
      setResult({ score: e.score, newBest, cleared: e.cleared });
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
    const gate = await spendPlay("emberfall");
    if (!gate.ok) return setNeedLight(gate.error ?? "Teach Gloam for more light to play.");
    // your deck = the ideas you taught Gloam
    let deck: DeckIdea[] = [];
    try {
      const res = await fetch("/api/me/deck");
      if (res.ok) {
        const body = (await res.json()) as { deck?: { concept: string; seed: number }[] };
        deck = (body.deck ?? []).map((k) => ({ concept: k.concept, seed: k.seed }));
      }
    } catch {
      /* offline: the game falls back to a few starter embers */
    }
    setScore(0);
    setLight(3);
    setCombo(0);
    setPop(null);
    setResult(null);
    const game = makeGame({ host: host.current, reduced: !!reduce, deck, best: metaRef.current.best, onEvent });
    api.current = game;
    setPhase("playing");
    await game.start();
  }, [teardown, reduce, onEvent]);

  // instant restart from the over screen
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

  return (
    <div data-age-style="senior" style={BODY} className="relative h-dvh w-full overflow-hidden bg-[#070611] text-[#ece7f5] select-none">
      <div ref={host} className="absolute inset-0 [touch-action:none]" />
      <GloamCheers />
      {needLight && <NeedLight message={needLight} onClose={() => setNeedLight(null)} />}

      {phase === "playing" && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between p-4">
            <div>
              <div className="text-[34px] leading-none font-bold tabular-nums" style={{ color: ACCENT, ...DISPLAY }}>{score}</div>
              <div className="mt-1 text-[13px] text-[#8a7fb8]">best {meta.best}</div>
            </div>
            <div className="flex items-center gap-2">
              {combo > 2 && <span style={DISPLAY} className="text-[22px] font-semibold text-[#ffe6a8] tabular-nums">x{combo}</span>}
              <div className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <span key={i} className={`inline-block h-3 w-3 rounded-full ${i < light ? "bg-[var(--color-lantern)] shadow-[0_0_10px_rgba(244,183,64,0.8)]" : "bg-white/15"}`} />
                ))}
              </div>
            </div>
          </div>

          <AnimatePresence>
            {pop && (
              <motion.div
                key={pop.id}
                initial={{ opacity: 0, scale: 0.7, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, y: -18 }}
                transition={{ type: "spring", stiffness: 420, damping: 20 }}
                className="pointer-events-none absolute inset-x-0 top-[24%] z-20 text-center"
              >
                <span style={DISPLAY} className="text-[24px] font-semibold text-[#ffe6a8] drop-shadow-[0_0_22px_rgb(244_183_64/0.7)]">{pop.text}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <p className="pointer-events-none absolute inset-x-0 bottom-3 z-20 text-center text-[12px] text-[#6f669a]">aim &amp; tap to fling an idea · don&rsquo;t let the dark reach gloam</p>
        </>
      )}

      {phase === "start" && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-6 bg-[#070611]/55 px-6 text-center">
          <div>
            <h1 style={DISPLAY} className="text-[58px] leading-none font-semibold text-[#f6efff]">Emberfall</h1>
            <p className="mt-3 max-w-[44ch] text-[15px] leading-relaxed text-[#b3a9d4]">
              The forgetting pours down on Gloam. The ideas <span style={{ color: ACCENT }}>you taught it</span> orbit as
              embers — aim and fling one to ignite the dark before it lands. The more you&rsquo;ve taught, the more you can throw.
            </p>
          </div>
          <button onClick={begin} className="rounded-full px-10 py-3 text-[18px] font-semibold text-[#20160a] transition-transform hover:scale-[1.03]" style={{ background: ACCENT }}>
            hold the dark
          </button>
          <p className="text-[13px] text-[#6f669a]">best {meta.best}</p>
          <Link href="/arcade" className="text-[13px] text-[#8a7fb8] underline-offset-4 hover:text-[#ece7f5] hover:underline">
            ← back to the arcade
          </Link>
        </div>
      )}

      {phase === "over" && result && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-5 bg-[#070611]/72 px-6 text-center">
          {result.newBest && <p style={DISPLAY} className="text-[22px] font-semibold text-[#ffe08a] drop-shadow-[0_0_26px_rgb(255_224_138/0.8)]">new best</p>}
          <div>
            <div style={DISPLAY} className="text-[64px] leading-none font-semibold text-[#f6efff] tabular-nums">{result.score}</div>
            <p className="mt-2 text-[14px] text-[#b3a9d4]">{result.cleared} ignited · best {meta.best}</p>
          </div>
          <button onClick={begin} className="rounded-full px-9 py-3 text-[17px] font-semibold text-[#20160a] transition-transform hover:scale-[1.03]" style={{ background: ACCENT }}>
            again
          </button>
          <p className="text-[12px] text-[#6f669a]">space / enter to go again</p>
          <Link href="/arcade" className="text-[13px] text-[#8a7fb8] underline-offset-4 hover:text-[#ece7f5] hover:underline">
            ← back to the arcade
          </Link>
        </div>
      )}
    </div>
  );
}
