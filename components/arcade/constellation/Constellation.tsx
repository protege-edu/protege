"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { GloamSprite, type GloamEmotion } from "@/components/world/GloamSprite";
import * as sfx from "@/components/codex/sound";
import { loadMeta, recordLit, type Meta } from "./meta";
import { genPuzzle, mulberry32, type Puzzle } from "./puzzle";

const DISPLAY = { fontFamily: "var(--font-fraunces)" } as const;
const BODY = { fontFamily: "var(--font-atkinson)" } as const;

// puzzle area inside the 1000×600 viewBox
const PAD_X = 170, PAD_Y = 110, AW = 660, AH = 380;

// a fixed faint starfield behind everything (deterministic, no twinkle on reduced motion)
const FIELD = (() => {
  const rng = mulberry32(777);
  return Array.from({ length: 150 }, (_, i) => ({ x: rng() * 1000, y: rng() * 600, r: 0.5 + rng() * 1.3, d: (i % 9) * 0.5 }));
})();

type Phase = "start" | "playing";

export function Constellation() {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("start");
  const [meta, setMeta] = useState<Meta>({ lit: 0, bestSession: 0 });
  const [level, setLevel] = useState(1);
  const [sessionLit, setSessionLit] = useState(0);
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [path, setPath] = useState<number[]>([]);
  const [solved, setSolved] = useState(false);
  const [flash, setFlash] = useState<number | null>(null);
  const [emotion, setEmotion] = useState<GloamEmotion>("neutral");
  const [sky, setSky] = useState<{ x: number; y: number; r: number }[]>([]);

  const pathRef = useRef<number[]>([]);
  const puzzleRef = useRef<Puzzle | null>(null);
  const solvedRef = useRef(false);
  const down = useRef(false);
  const levelRef = useRef(1);
  const litRef = useRef(0);

  /* eslint-disable react-hooks/set-state-in-effect -- one-time client read of saved best */
  useEffect(() => {
    setMeta(loadMeta());
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const px = (pz: Puzzle, i: number) => PAD_X + pz.stars[i].x * AW;
  const py = (pz: Puzzle, i: number) => PAD_Y + pz.stars[i].y * AH;

  const load = useCallback((lvl: number) => {
    const p = genPuzzle(lvl, Math.floor(Math.random() * 1e9));
    puzzleRef.current = p;
    pathRef.current = [];
    solvedRef.current = false;
    setPuzzle(p);
    setPath([]);
    setSolved(false);
    setEmotion("neutral");
  }, []);

  const begin = useCallback(() => {
    setLevel(1);
    levelRef.current = 1;
    setSessionLit(0);
    litRef.current = 0;
    setSky([]);
    load(1);
    setPhase("playing");
  }, [load]);

  const advance = useCallback(() => {
    const p = puzzleRef.current;
    if (p) {
      // scatter this constellation's stars up into the permanent sky
      const added = p.stars.map(() => ({ x: 40 + Math.random() * 920, y: 24 + Math.random() * 150, r: 0.7 + Math.random() * 1.1 }));
      setSky((s) => [...s, ...added].slice(-160));
    }
    const nextLvl = levelRef.current + 1;
    const nextLit = litRef.current + 1;
    levelRef.current = nextLvl;
    litRef.current = nextLit;
    setLevel(nextLvl);
    setSessionLit(nextLit);
    setMeta((m) => recordLit(m, nextLit));
    load(nextLvl);
  }, [load]);

  const onSolve = useCallback(() => {
    solvedRef.current = true;
    setSolved(true);
    setEmotion("eureka");
    sfx.resolve();
    setTimeout(advance, 1700);
  }, [advance]);

  const connect = useCallback(
    (i: number) => {
      if (solvedRef.current || !puzzleRef.current) return;
      const prev = pathRef.current;
      let next = prev;
      if (prev.length === 0) next = [i];
      else {
        const last = prev[prev.length - 1];
        if (i === last) return;
        if (prev.length >= 2 && i === prev[prev.length - 2]) next = prev.slice(0, -1);
        else if (!prev.includes(i) && puzzleRef.current.adj[last].includes(i)) next = [...prev, i];
        else {
          setFlash(i);
          sfx.miss();
          setTimeout(() => setFlash(null), 280);
          return;
        }
      }
      pathRef.current = next;
      setPath(next);
      sfx.ding(Math.min(12, next.length));
      if (next.length === puzzleRef.current.stars.length) onSolve();
    },
    [onSolve],
  );

  const reset = () => {
    pathRef.current = [];
    setPath([]);
  };

  // keyboard: when a star has focus, Enter/Space connects it
  const onStarKey = (i: number) => (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      connect(i);
    }
  };

  const p = puzzle;
  const lastIdx = path.length ? path[path.length - 1] : -1;

  return (
    <div data-age-style="senior" style={BODY} className="relative h-dvh w-full overflow-hidden bg-[#070912] text-[#e8e4f0] select-none">
      {/* dim valley horizon */}
      <div aria-hidden className="absolute inset-x-0 bottom-0 top-[58%] bg-cover bg-top opacity-40" style={{ backgroundImage: "url(/art/senior/valley-0-dark.webp)" }} />
      {/* Gloam watching from the hill */}
      <div aria-hidden className="pointer-events-none absolute bottom-0 left-[3vw] z-[2] hidden min-[52rem]:block">
        <GloamSprite height={190} emotion={emotion} />
      </div>

      {p && phase === "playing" && (
        <svg
          viewBox="0 0 1000 600"
          className="absolute inset-0 z-[1] h-full w-full touch-none"
          onPointerUp={() => (down.current = false)}
          onPointerLeave={() => (down.current = false)}
        >
          <defs>
            <filter id="cglow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="3.2" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* background starfield + the sky of constellations you've already lit */}
          <g>
            {FIELD.map((s, i) => (
              <circle key={`f${i}`} cx={s.x} cy={s.y} r={s.r} fill="#cbd8ff" opacity={0.35} className={reduce ? "" : "cst-twinkle"} style={{ animationDelay: `${s.d}s` }} />
            ))}
            {sky.map((s, i) => (
              <circle key={`s${i}`} cx={s.x} cy={s.y} r={s.r} fill="#9fd8ff" opacity={0.55} />
            ))}
          </g>

          {/* faint possible links */}
          <g stroke="#8ec5dc" strokeWidth={1} opacity={0.14}>
            {p.links.map(([a, b], i) => (
              <line key={i} x1={px(p, a)} y1={py(p, a)} x2={px(p, b)} y2={py(p, b)} />
            ))}
          </g>

          {/* the line you're drawing */}
          <g filter="url(#cglow)">
            {path.slice(0, -1).map((a, i) => {
              const b = path[i + 1];
              return <line key={i} x1={px(p, a)} y1={py(p, a)} x2={px(p, b)} y2={py(p, b)} stroke={solved ? "#ffe6a8" : "#eaf2ff"} strokeWidth={solved ? 4 : 2.6} strokeLinecap="round" />;
            })}
          </g>

          {/* stars */}
          <g filter="url(#cglow)">
            {p.stars.map((_, i) => {
              const on = path.includes(i);
              const isEnd = i === lastIdx && !solved;
              const isFlash = i === flash;
              return (
                <g key={i}>
                  {isEnd && <circle cx={px(p, i)} cy={py(p, i)} r={13} fill="none" stroke="#8ec5dc" strokeWidth={1.5} opacity={0.8} className={reduce ? "" : "cst-pulse"} />}
                  <circle
                    cx={px(p, i)}
                    cy={py(p, i)}
                    r={on ? 6.5 : 4}
                    fill={isFlash ? "#e07a62" : solved && on ? "#ffe6a8" : on ? "#eaf2ff" : "#9fb2cc"}
                    tabIndex={0}
                    role="button"
                    aria-label={`star ${i + 1}`}
                    className="cursor-pointer outline-none focus-visible:stroke-[#8ec5dc] focus-visible:[stroke-width:2]"
                    onPointerDown={() => {
                      down.current = true;
                      connect(i);
                    }}
                    onPointerEnter={() => down.current && connect(i)}
                    onKeyDown={onStarKey(i)}
                  />
                </g>
              );
            })}
          </g>
        </svg>
      )}

      {/* HUD */}
      {phase === "playing" && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between p-5">
          <div>
            <div style={DISPLAY} className="text-[22px] leading-none font-semibold text-[#e8e4f0]">
              constellation {level}
            </div>
            <div className="mt-1 text-[13px] text-[#9fb2cc]">lit this session · {sessionLit}</div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={reset} className="pointer-events-auto rounded-full border border-white/15 px-3 py-1 text-[13px] text-[#cfc7e6] hover:bg-white/5">
              clear
            </button>
            <Link href="/arcade" className="pointer-events-auto rounded-full border border-white/15 px-3 py-1 text-[13px] text-[#cfc7e6] hover:bg-white/5">
              ← arcade
            </Link>
          </div>
        </div>
      )}

      <AnimatePresence>
        {solved && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="pointer-events-none absolute inset-x-0 top-[12%] z-10 text-center">
            <span style={DISPLAY} className="text-[30px] font-semibold text-[#ffe6a8] drop-shadow-[0_0_20px_rgb(255_210_122/0.45)]">lit.</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* start */}
      {phase === "start" && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-6 bg-[#070912]/55 px-6 text-center">
          <div>
            <h1 style={DISPLAY} className="text-[56px] leading-none font-semibold text-[#f6efff]">Constellation</h1>
            <p className="mt-2 max-w-[42ch] text-[15px] text-[#b3abce]">
              The stars are asleep. Trace them all into one unbroken line — a shape only you can see — and the constellation wakes.
            </p>
          </div>
          <button onClick={begin} className="rounded-full bg-[#9fd8ff] px-10 py-3 text-[18px] font-semibold text-[#0a1826] transition-transform hover:scale-[1.03]">
            begin
          </button>
          <p className="text-[13px] text-[#6f669a]">
            tap a star, then its neighbours · drag to draw · visit every star once · {meta.lit} lit so far
          </p>
          <Link href="/arcade" className="text-[13px] text-[#8a82a8] underline-offset-4 hover:text-[#cfc7e6] hover:underline">
            ← back to the arcade
          </Link>
        </div>
      )}

      <style>{`
        @keyframes cstTwinkle { 0%,100%{opacity:.2} 50%{opacity:.6} }
        .cst-twinkle { animation: cstTwinkle 4s ease-in-out infinite; }
        @keyframes cstPulse { 0%,100%{opacity:.3; r:11} 50%{opacity:.9; r:15} }
        .cst-pulse { animation: cstPulse 1.4s ease-in-out infinite; }
      `}</style>
    </div>
  );
}
