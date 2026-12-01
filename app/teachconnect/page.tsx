"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { GloamSprite } from "@/components/world/GloamSprite";
import { EurekaBurst } from "@/components/teach/EurekaBurst";
import * as sfx from "@/components/codex/sound";

/**
 * Teaching move #3 — "connect it". Gloam knows the four stages of the water cycle but has no idea which does what.
 * You DRAG a glowing light-thread from each stage to the thing it actually does; a correct link locks in gold and a
 * mote of light runs down it, a wrong one snaps back. No typing at all until the ideas are wired — then one line
 * makes it click. The most spectacular verb in the toolkit: you literally draw the connections between ideas.
 * Robust by design — hit-testing uses container-relative fractions, never fragile DOM geometry. Premium valley.
 */

type Node = { id: string; label: string; row: number };
const LEFT: Node[] = [
  { id: "evap", label: "Evaporation", row: 0 },
  { id: "cond", label: "Condensation", row: 1 },
  { id: "precip", label: "Precipitation", row: 2 },
  { id: "collect", label: "Collection", row: 3 },
];
// the right column, deliberately shuffled; each carries the id of the stage it describes
const RIGHT: { id: string; text: string; row: number }[] = [
  { id: "precip", text: "Droplets grow heavy until they fall as rain.", row: 0 },
  { id: "evap", text: "The sun heats water until it rises as vapor.", row: 1 },
  { id: "collect", text: "Water gathers into rivers and runs to the sea.", row: 2 },
  { id: "cond", text: "Vapor cools high up and clumps into droplets.", row: 3 },
];
const FY = [0.3, 0.47, 0.64, 0.81]; // row centres, as a fraction of stage height
const LX = 0.36; // left-node anchor (its right edge), as a fraction of stage width
const RX = 0.56; // right-node anchor (its left edge)
const KEYS = ["cool", "cold", "condens", "temperature", "colder", "chill", "high"];
const FLIES = Array.from({ length: 16 }, (_, i) => ({ x: 6 + ((i * 83) % 88), y: 8 + ((i * 47) % 70), d: 3 + (i % 4), delay: (i % 6) * 0.5 }));

const leftRow = (id: string) => LEFT.find((n) => n.id === id)!.row;
const rightRow = (id: string) => RIGHT.find((n) => n.id === id)!.row;

type Phase = "wire" | "fix" | "done";

export default function TeachConnectPage() {
  const stage = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [done, setDone] = useState<string[]>([]); // ids whose thread is locked in
  const [drag, setDrag] = useState<{ from: string; x: number; y: number } | null>(null);
  const [shake, setShake] = useState<{ id: string; n: number } | null>(null);
  const [phase, setPhase] = useState<Phase>("wire");
  const [input, setInput] = useState("");
  const [gloam, setGloam] = useState("okay — I know the four stages, but I've got NO clue which does what. draw me the connections?");
  const [emotion, setEmotion] = useState<"lost" | "glad" | "eureka">("lost");
  const [burst, setBurst] = useState(0);
  const [showBurst, setShowBurst] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  /* eslint-disable react-hooks/set-state-in-effect -- one-time client-only setup: measuring the mounted stage and reading prefers-reduced-motion both need the DOM, so these setStates are the correct pattern, not a cascading-render bug. */
  useEffect(() => {
    setReducedMotion(typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    const el = stage.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const { w, h } = size;
  const la = (id: string) => ({ x: LX * w, y: FY[leftRow(id)] * h });
  const ra = (id: string) => ({ x: RX * w, y: FY[rightRow(id)] * h });

  const ptr = (e: React.PointerEvent) => {
    const r = stage.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const startDrag = (e: React.PointerEvent, from: string) => {
    if (phase !== "wire" || done.includes(from)) return;
    const p = ptr(e);
    stage.current?.setPointerCapture(e.pointerId);
    setDrag({ from, x: p.x, y: p.y });
  };

  const moveDrag = (e: React.PointerEvent) => {
    if (!drag) return;
    const p = ptr(e);
    setDrag({ ...drag, x: p.x, y: p.y });
  };

  const endDrag = (e: React.PointerEvent) => {
    if (!drag) return;
    const p = ptr(e);
    const from = drag.from;
    setDrag(null);
    // a release on the right half, in a free row, picks that row's description node
    if (p.x > 0.5 * w) {
      let best: { id: string; dy: number } | null = null;
      for (const r of RIGHT) {
        if (done.includes(r.id)) continue;
        const dy = Math.abs(FY[r.row] * h - p.y);
        if (dy < 0.1 * h && (!best || dy < best.dy)) best = { id: r.id, dy };
      }
      if (best && best.id === from) {
        sfx.connect();
        const next = [...done, from];
        setDone(next);
        if (next.length === LEFT.length) {
          setEmotion("glad");
          setGloam("WHOA — it all links up! okay, one thing I still don't get: why does the vapor turn back into droplets way up high?");
          setPhase("fix");
        } else {
          setGloam(`${next.length} of ${LEFT.length} wired. keep going — which does what?`);
        }
        return;
      }
    }
    // anything else is a miss — a soft nope and a shake on the stage it came from
    sfx.miss();
    setShake({ id: from, n: (shake?.n ?? 0) + 1 });
    setGloam("mm — that's not what that one does. try another match.");
  };

  const submit = () => {
    if (phase !== "fix" || input.trim().length < 8) return;
    if (KEYS.some((k) => input.toLowerCase().includes(k))) {
      setEmotion("eureka");
      setGloam("OHHH — it's COLDER up high, so the vapor cools and clumps back together. the whole cycle makes sense now.");
      setBurst((n) => n + 1);
      setShowBurst(true);
      setPhase("done");
    } else {
      setGloam("close, but what's actually different up high? (think about the temperature…)");
    }
  };

  const litLeft = (id: string) => done.includes(id);
  const litRight = (id: string) => done.includes(id);

  return (
    <div data-age-style="senior" lang="en" className="relative h-dvh w-full overflow-hidden bg-[#070d0c] text-ink">
      {[0, 1, 2, 3].map((k) => (
        <img key={k} src={`/art/senior/valley-${k}-lit.webp`} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
      ))}
      <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(120% 110% at 50% 40%, transparent 42%, rgb(5 10 9 / 0.78) 100%)" }} />
      {FLIES.map((f, i) => (
        <span key={i} aria-hidden className="tc-fly pointer-events-none absolute rounded-full" style={{ left: `${f.x}%`, top: `${f.y}%`, width: 4, height: 4, background: "#d6ee8a", boxShadow: "0 0 10px 3px #d6ee8a", animationDuration: `${f.d}s`, animationDelay: `${f.delay}s` }} />
      ))}

      {/* Gloam + voice */}
      <div className="pointer-events-none absolute bottom-6 left-6 z-20 flex items-end gap-3">
        <motion.div animate={emotion === "eureka" ? { scale: [1, 1.12, 1] } : {}} transition={{ duration: 0.5 }} className="shrink-0 drop-shadow-[0_12px_16px_rgb(0_0_0/0.6)]">
          <GloamSprite height={138} walking={false} emotion={emotion === "eureka" ? "eureka" : "neutral"} />
        </motion.div>
        <AnimatePresence mode="wait">
          <motion.div key={gloam} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mb-8 max-w-sm rounded-2xl rounded-bl-sm border border-line bg-panel/95 px-4 py-2.5 shadow-xl">
            <p className={`text-sm leading-snug ${emotion === "eureka" ? "text-lantern" : "text-ink"}`}>{gloam}</p>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="absolute left-1/2 top-[7%] z-20 w-full -translate-x-1/2 px-5 text-center">
        <AnimatePresence mode="wait">
          <motion.p key={phase} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={`title italic drop-shadow-[0_2px_10px_rgb(0_0_0/0.8)] ${phase === "done" ? "text-2xl text-lantern" : "text-lg text-[#e8e0cf]"}`}>
            {phase === "wire" ? "Draw a thread from each stage to what it does." : phase === "fix" ? "All wired. Now explain the last link." : "A candle lights."}
          </motion.p>
        </AnimatePresence>
      </div>

      {/* the wiring stage */}
      <div
        ref={stage}
        className="absolute inset-x-0 top-[16%] bottom-[14%] z-10 touch-none select-none"
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={() => setDrag(null)}
      >
        {/* threads: locked gold ones + the live drag thread */}
        <svg className="pointer-events-none absolute inset-0" width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
          <defs>
            <linearGradient id="tc-gold" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#f4ce7a" />
              <stop offset="100%" stopColor="#ffb347" />
            </linearGradient>
            <filter id="tc-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {done.map((id) => {
            const a = la(id);
            const b = ra(id);
            return (
              <g key={id} filter="url(#tc-glow)">
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="url(#tc-gold)" strokeWidth={3} strokeLinecap="round" opacity={0.92} />
                {!reducedMotion && (
                  <motion.circle r={5} fill="#fff6d8" initial={{ cx: a.x, cy: a.y, opacity: 1 }} animate={{ cx: b.x, cy: b.y, opacity: [1, 1, 0] }} transition={{ duration: 0.6, ease: "easeOut" }} />
                )}
              </g>
            );
          })}
          {drag && w > 0 && (
            <g filter="url(#tc-glow)">
              <line x1={la(drag.from).x} y1={la(drag.from).y} x2={drag.x} y2={drag.y} stroke="#d6ee8a" strokeWidth={2.5} strokeLinecap="round" strokeDasharray="7 7" opacity={0.9} />
              <circle cx={drag.x} cy={drag.y} r={6} fill="#d6ee8a" />
            </g>
          )}
        </svg>

        {/* left column: the stages (drag from here) */}
        {LEFT.map((n) => {
          const lit = litLeft(n.id);
          const sh = shake?.id === n.id ? shake.n : 0;
          return (
            <motion.button
              key={n.id}
              onPointerDown={(e) => startDrag(e, n.id)}
              disabled={phase !== "wire" || lit}
              animate={sh ? { x: [0, -7, 7, -5, 5, 0] } : {}}
              transition={{ duration: 0.38 }}
              style={{ left: "6%", top: `${FY[n.row] * 100}%`, width: "28%", transform: "translateY(-50%)" }}
              className={`title absolute flex items-center justify-between rounded-xl border px-4 py-3 text-left text-base font-bold italic shadow-lg backdrop-blur transition ${lit ? "border-lantern/70 bg-[#1a140a]/90 text-lantern" : phase === "wire" ? "cursor-grab border-[#6b5836]/60 bg-[#120f0a]/85 text-[#e8e0cf] hover:border-lantern/50 active:cursor-grabbing" : "border-line bg-[#0c120e]/85 text-ink-dim"}`}
            >
              {n.label}
              <span aria-hidden className="ml-2 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: lit ? "#f4ce7a" : "#6b5836", boxShadow: lit ? "0 0 10px 2px #f4ce7a" : "none" }} />
            </motion.button>
          );
        })}

        {/* right column: what each stage does (drop onto here) */}
        {RIGHT.map((n) => {
          const lit = litRight(n.id);
          return (
            <div
              key={n.id}
              style={{ right: "6%", top: `${FY[n.row] * 100}%`, width: "38%", transform: "translateY(-50%)" }}
              className={`absolute flex items-center gap-2 rounded-xl border px-4 py-3 text-left text-sm shadow-lg backdrop-blur transition ${lit ? "border-lantern/60 bg-[#171206]/90 text-ink" : "border-[#6b5836]/40 bg-[#0c120e]/80 text-ink"} ${drag ? "ring-1 ring-[#d6ee8a]/30" : ""}`}
            >
              <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: lit ? "#f4ce7a" : "#6b5836", boxShadow: lit ? "0 0 10px 2px #f4ce7a" : "none" }} />
              {n.text}
            </div>
          );
        })}
      </div>

      {/* the one typed line, after the wiring */}
      {phase === "fix" && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="absolute bottom-7 left-1/2 z-20 flex w-full max-w-md -translate-x-1/2 items-center gap-2 rounded-full border border-[#6b5836]/50 bg-[#120f0a]/85 p-1.5 pl-5 backdrop-blur">
          <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} autoFocus placeholder="Why does vapor turn back into droplets up high?" className="min-w-0 flex-1 bg-transparent text-ink placeholder:text-ink-dim/60 focus:outline-none" />
          <button onClick={submit} disabled={input.trim().length < 8} className="rounded-full bg-lantern px-5 py-2 text-sm font-bold text-[#201604] transition hover:brightness-105 disabled:opacity-40">
            Teach
          </button>
        </motion.div>
      )}

      {showBurst && <EurekaBurst key={burst} onDone={() => setShowBurst(false)} />}

      <style>{`
        @keyframes tc-fly { 0%,100%{transform:translate(0,0);opacity:.35} 50%{transform:translate(12px,-16px);opacity:.9} }
        .tc-fly { animation-name: tc-fly; animation-timing-function: ease-in-out; animation-iteration-count: infinite; }
        @media (prefers-reduced-motion: reduce){ .tc-fly { animation: none !important } }
      `}</style>
    </div>
  );
}
