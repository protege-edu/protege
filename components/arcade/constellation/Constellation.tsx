"use client";

import { NeedLight } from "../NeedLight";
import { spendPlay } from "@/lib/arcade/charms-client";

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
  const [popped, setPopped] = useState<number | null>(null);
  const [emotion, setEmotion] = useState<GloamEmotion>("neutral");
  const [sky, setSky] = useState<{ x: number; y: number; r: number; from: number; batch: number }[]>([]);
  const [freshBatch, setFreshBatch] = useState(-1); // the batch id currently animating up into the sky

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

  const [needLight, setNeedLight] = useState<string | null>(null);

  const begin = useCallback(async () => {
    const gate = await spendPlay("constellation");
    if (!gate.ok) return setNeedLight(gate.error ?? "Teach Gloam for more light to play.");
    setLevel(1);
    levelRef.current = 1;
    setSessionLit(0);
    litRef.current = 0;
    setSky([]);
    setFreshBatch(-1);
    load(1);
    setPhase("playing");
  }, [load]);

  const advance = useCallback(() => {
    const p = puzzleRef.current;
    const batch = litRef.current + 1; // stable per-solve id (no clock needed); drives the rise animation
    if (p) {
      // scatter this constellation's stars up into the permanent sky — each rises from where it was lit
      const added = p.stars.map((_, i) => ({
        x: 40 + Math.random() * 920,
        y: 24 + Math.random() * 150,
        r: 0.7 + Math.random() * 1.1,
        from: px(p, i), // its x where it was lit, so it drifts up and over rather than teleporting
        batch,
      }));
      setSky((s) => [...s, ...added].slice(-160));
      setFreshBatch(batch);
      setTimeout(() => setFreshBatch((b) => (b === batch ? -1 : b)), 2200);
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
    sfx.flare(); // the low whoosh of the shape catching light
    sfx.resolve(); // the warm lantern-gold chord, layered on top
    setTimeout(advance, 1700);
  }, [advance]);

  const connect = useCallback(
    (i: number) => {
      if (solvedRef.current || !puzzleRef.current) return;
      const prev = pathRef.current;
      let next = prev;
      let grew = true; // did the path reach a NEW star (vs. backtrack)?
      if (prev.length === 0) next = [i];
      else {
        const last = prev[prev.length - 1];
        if (i === last) return;
        if (prev.length >= 2 && i === prev[prev.length - 2]) {
          next = prev.slice(0, -1);
          grew = false;
        } else if (!prev.includes(i) && puzzleRef.current.adj[last].includes(i)) next = [...prev, i];
        else {
          // a kind nudge, never a harsh buzzer — the star wobbles and dims, then settles
          setFlash(i);
          sfx.miss();
          setTimeout(() => setFlash(null), 300);
          return;
        }
      }
      pathRef.current = next;
      setPath(next);
      if (grew) {
        sfx.ding(Math.min(12, next.length)); // rising chime, a semitone higher each connection
        setPopped(i);
        setTimeout(() => setPopped(null), 320);
      }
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
  // the stars you could reach next from the current path end — used to gently hint where to go
  const reachable = new Set<number>();
  if (p && !solved) {
    if (lastIdx < 0) {
      for (let i = 0; i < p.stars.length; i++) reachable.add(i); // fresh: every star is a valid start
    } else {
      for (const n of p.adj[lastIdx]) if (!path.includes(n)) reachable.add(n);
    }
  }

  return (
    <div data-age-style="senior" style={BODY} className="relative h-dvh w-full overflow-hidden bg-[#070912] text-[#e8e4f0] select-none">
      {/* dim valley horizon */}
      <div aria-hidden className="absolute inset-x-0 bottom-0 top-[58%] bg-cover bg-top opacity-40" style={{ backgroundImage: "url(/art/senior/valley-0-dark.webp)" }} />
      {/* Gloam watching from the hill */}
      <div aria-hidden className="pointer-events-none absolute bottom-0 left-[3vw] z-[2] hidden min-[52rem]:block">
        <GloamSprite height={190} emotion={emotion} />
      </div>
      {needLight && <NeedLight message={needLight} onClose={() => setNeedLight(null)} />}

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
            {/* a warmer, wider bloom used only on the completed constellation */}
            <filter id="cglow-solve" x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur stdDeviation="7" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <radialGradient id="cst-flare" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffe6a8" stopOpacity="0.9" />
              <stop offset="45%" stopColor="#ffcf7a" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#ffcf7a" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* background starfield + the sky of constellations you've already lit */}
          <g>
            {FIELD.map((s, i) => (
              <circle key={`f${i}`} cx={s.x} cy={s.y} r={s.r} fill="#cbd8ff" opacity={0.35} className={reduce ? "" : "cst-twinkle"} style={{ animationDelay: `${s.d}s` }} />
            ))}
            {sky.map((s, i) => {
              const fresh = !reduce && s.batch === freshBatch;
              if (!fresh) return <circle key={`s${i}`} cx={s.x} cy={s.y} r={s.r} fill="#9fd8ff" opacity={0.55} />;
              return (
                <motion.circle
                  key={`s${i}`}
                  r={s.r}
                  fill="#9fd8ff"
                  initial={{ cx: s.from, cy: PAD_Y + AH * 0.5, opacity: 0, scale: 1.8 }}
                  animate={{ cx: s.x, cy: s.y, opacity: 0.55, scale: 1 }}
                  transition={{ duration: 1.6, ease: [0.22, 0.8, 0.3, 1] }}
                />
              );
            })}
          </g>

          {/* faint possible links */}
          <g stroke="#8ec5dc" strokeWidth={1} opacity={0.14}>
            {p.links.map(([a, b], i) => (
              <line key={i} x1={px(p, a)} y1={py(p, a)} x2={px(p, b)} y2={py(p, b)} />
            ))}
          </g>

          {/* a warm flare that blooms from the shape's centre the instant it's solved */}
          {solved && path.length > 0 && (() => {
            const cx = path.reduce((s, i) => s + px(p, i), 0) / path.length;
            const cy = path.reduce((s, i) => s + py(p, i), 0) / path.length;
            return (
              <motion.circle
                cx={cx}
                cy={cy}
                r={240}
                fill="url(#cst-flare)"
                initial={{ opacity: 0, scale: reduce ? 1 : 0.2 }}
                animate={reduce ? { opacity: [0, 0.5, 0.3] } : { opacity: [0, 0.8, 0.25], scale: [0.2, 1, 0.95] }}
                transition={{ duration: 1.1, ease: "easeOut" }}
                style={{ transformOrigin: `${cx}px ${cy}px` }}
              />
            );
          })()}

          {/* the line you're drawing — each new segment reveals itself with a quick stroke-draw */}
          <g filter={solved ? "url(#cglow-solve)" : "url(#cglow)"} className={solved && !reduce ? "cst-linepulse" : ""}>
            {path.slice(0, -1).map((a, i) => {
              const b = path[i + 1];
              const x1 = px(p, a), y1 = py(p, a), x2 = px(p, b), y2 = py(p, b);
              const len = Math.hypot(x2 - x1, y2 - y1);
              return (
                <motion.line
                  key={`${a}-${b}`}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={solved ? "#ffe6a8" : "#eaf2ff"}
                  strokeWidth={solved ? 4 : 2.6}
                  strokeLinecap="round"
                  initial={reduce ? false : { strokeDasharray: len, strokeDashoffset: len }}
                  animate={reduce ? {} : { strokeDashoffset: 0 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                />
              );
            })}
          </g>

          {/* stars */}
          <g filter={solved ? "url(#cglow-solve)" : "url(#cglow)"}>
            {p.stars.map((_, i) => {
              const on = path.includes(i);
              const isEnd = i === lastIdx && !solved;
              const isFlash = i === flash;
              const isHint = reachable.has(i) && !on;
              const isPop = i === popped;
              const cx = px(p, i), cy = py(p, i);
              return (
                <g key={i}>
                  {/* a soft breathing ring on stars you can reach next — a gentle "come here" */}
                  {isHint && !reduce && (
                    <circle cx={cx} cy={cy} r={10} fill="none" stroke="#8ec5dc" strokeWidth={1} opacity={0.5} className="cst-hint" />
                  )}
                  {/* the current path end keeps a steady pulse so you never lose your place */}
                  {isEnd && <circle cx={cx} cy={cy} r={13} fill="none" stroke="#8ec5dc" strokeWidth={1.5} opacity={0.8} className={reduce ? "" : "cst-pulse"} />}
                  {/* a quick ripple that pops outward the moment a star joins the line */}
                  {isPop && !reduce && (
                    <motion.circle
                      cx={cx}
                      cy={cy}
                      fill="none"
                      stroke="#eaf2ff"
                      strokeWidth={1.4}
                      initial={{ r: 6, opacity: 0.8 }}
                      animate={{ r: 18, opacity: 0 }}
                      transition={{ duration: 0.35, ease: "easeOut" }}
                    />
                  )}
                  <motion.circle
                    cx={cx}
                    cy={cy}
                    r={on ? 6.5 : 4}
                    fill={isFlash ? "#e5b3a4" : solved && on ? "#ffe6a8" : on ? "#eaf2ff" : "#9fb2cc"}
                    animate={
                      reduce
                        ? {}
                        : isFlash
                          ? { x: [0, -2.5, 2.5, -1.5, 0], opacity: [1, 0.55, 1] } // kind wobble + dim, never a red buzzer
                          : solved && on
                            ? { scale: [1, 1.5, 1.15] } // every lit star swells as the shape wakes
                            : isPop
                              ? { scale: [1, 1.7, 1] } // satisfying pop on connect
                              : {}
                    }
                    transition={solved && on ? { duration: 0.7, ease: "easeOut" } : { duration: 0.32, ease: "easeOut" }}
                    style={{ transformOrigin: `${cx}px ${cy}px` }}
                    tabIndex={0}
                    role="button"
                    aria-label={`star ${i + 1}${isHint ? ", connectable" : ""}`}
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
          <motion.div
            initial={{ opacity: 0, y: 8, scale: reduce ? 1 : 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 18 }}
            className="pointer-events-none absolute inset-x-0 top-[12%] z-10 text-center"
          >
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
        @keyframes cstHint { 0%,100%{opacity:.22; r:8} 50%{opacity:.55; r:11} }
        .cst-hint { animation: cstHint 1.8s ease-in-out infinite; }
        @keyframes cstLinePulse { 0%,100%{opacity:.8} 50%{opacity:1} }
        .cst-linepulse { animation: cstLinePulse 0.9s ease-in-out infinite; }
      `}</style>
    </div>
  );
}
