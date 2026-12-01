"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { GloamSprite } from "@/components/world/GloamSprite";
import { EurekaBurst } from "@/components/teach/EurekaBurst";
import * as sfx from "@/components/codex/sound";

/**
 * Teaching move #4 — "build it". Gloam has the four water-cycle stages as loose pieces and wants to SEE the whole
 * thing work. You drag each stage to where it belongs over the valley (reasoning from the place: cold air is high,
 * the sun warms the sea, rain falls, water pools low), the arrows between them light up, and when the ring is whole
 * a drop of light runs the cycle forever — your model, actually working. Then one line explains the last link and a
 * candle lights. The most constructive verb: you don't match or order, you BUILD a thing that then runs.
 */

type Slot = { id: string; label: string; hint: string; fx: number; fy: number };
// each slot's correct stage is cued by WHERE it is over the valley, not by naming the stage
const SLOTS: Slot[] = [
  { id: "cond", label: "Condensation", hint: "up where the air is coldest", fx: 0.5, fy: 0.16 },
  { id: "evap", label: "Evaporation", hint: "on the sun-warmed sea", fx: 0.23, fy: 0.45 },
  { id: "precip", label: "Precipitation", hint: "falling through the air", fx: 0.63, fy: 0.47 },
  { id: "collect", label: "Collection", hint: "down in the low ground", fx: 0.44, fy: 0.76 },
];
// the chips you drag, deliberately shuffled; ids match the slot they belong in
const CHIPS = [
  { id: "precip", label: "Precipitation", tx: 0.2 },
  { id: "collect", label: "Collection", tx: 0.4 },
  { id: "evap", label: "Evaporation", tx: 0.6 },
  { id: "cond", label: "Condensation", tx: 0.8 },
];
const RING = ["evap", "cond", "precip", "collect"]; // the cycle's true order, for arrows + the running drop
const KEYS = ["cool", "cold", "condens", "temperature", "colder", "chill", "high"];
const FLIES = Array.from({ length: 16 }, (_, i) => ({ x: 6 + ((i * 83) % 88), y: 8 + ((i * 47) % 70), d: 3 + (i % 4), delay: (i % 6) * 0.5 }));

const slotOf = (id: string) => SLOTS.find((s) => s.id === id)!;

type Phase = "build" | "fix" | "done";

export default function TeachBuildPage() {
  const stage = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [placed, setPlaced] = useState<string[]>([]);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null);
  const [shake, setShake] = useState<{ id: string; n: number } | null>(null);
  const [phase, setPhase] = useState<Phase>("build");
  const [input, setInput] = useState("");
  const [gloam, setGloam] = useState("I've got the four pieces but no idea how they fit. build me the cycle — put each one where it happens?");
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
  const pt = (s: Slot) => ({ x: s.fx * w, y: s.fy * h });
  const built = placed.length === SLOTS.length;

  // refs so the drag's drop logic always reads the LATEST state without re-subscribing listeners (synced in effects)
  const placedRef = useRef<string[]>([]);
  const sizeRef = useRef(size);
  const phaseRef = useRef<Phase>("build");
  useEffect(() => {
    placedRef.current = placed;
  }, [placed]);
  useEffect(() => {
    sizeRef.current = size;
  }, [size]);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // resolve a drop at stage-local (px,py): snap into the nearest empty slot if it's the right one, else miss.
  // Stable (reads refs), so it can be called from listeners attached synchronously at drag start.
  const finish = useCallback((id: string, px: number, py: number) => {
    setDrag(null);
    const here = placedRef.current;
    const { h: hh } = sizeRef.current;
    let best: { id: string; d: number } | null = null;
    for (const s of SLOTS) {
      if (here.includes(s.id)) continue;
      const d = Math.hypot(s.fx * sizeRef.current.w - px, s.fy * sizeRef.current.h - py);
      if (d < 0.18 * hh && (!best || d < best.d)) best = { id: s.id, d };
    }
    if (best && best.id === id) {
      sfx.connect();
      const next = [...here, id];
      setPlaced(next);
      if (next.length === SLOTS.length) {
        setEmotion("glad");
        setGloam("it's a LOOP! look at it go. okay — one thing I still don't get: why does the vapor turn back into droplets up top?");
        setPhase("fix");
      } else {
        setGloam(`${next.length} of ${SLOTS.length} in place. where do the others go?`);
      }
      return;
    }
    sfx.miss();
    setShake((sh) => ({ id, n: (sh?.n ?? 0) + 1 }));
    setGloam("hmm — that piece doesn't belong there. think about where it actually happens.");
  }, []);

  // begin a drag: attach the move/up listeners to the window RIGHT NOW (synchronously), so a fast drop can never
  // outrace them. No pointer capture, no effect delay — the classic bulletproof drag.
  const startDrag = useCallback(
    (e: React.PointerEvent, id: string) => {
      if (phaseRef.current !== "build" || placedRef.current.includes(id)) return;
      const local = (cx: number, cy: number) => {
        const r = stage.current!.getBoundingClientRect();
        return { x: cx - r.left, y: cy - r.top };
      };
      const p0 = local(e.clientX, e.clientY);
      setDrag({ id, x: p0.x, y: p0.y });
      const onMove = (ev: PointerEvent) => {
        const p = local(ev.clientX, ev.clientY);
        setDrag((d) => (d ? { ...d, x: p.x, y: p.y } : d));
      };
      const onUp = (ev: PointerEvent) => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        const p = local(ev.clientX, ev.clientY);
        finish(id, p.x, p.y);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [finish],
  );

  const submit = () => {
    if (phase !== "fix" || input.trim().length < 8) return;
    if (KEYS.some((k) => input.toLowerCase().includes(k))) {
      setEmotion("eureka");
      setGloam("OHHH — it's COLDER up high, so the vapor cools and clumps back into droplets. my little machine makes sense now.");
      setBurst((n) => n + 1);
      setShowBurst(true);
      setPhase("done");
    } else {
      setGloam("nearly — what's different about being up high? (it's about temperature…)");
    }
  };

  // the running drop's path around the ring (closed loop), in pixels
  const ringPath = built ? [...RING, RING[0]].map((id) => pt(slotOf(id))) : [];

  return (
    <div data-age-style="senior" lang="en" className="relative h-dvh w-full overflow-hidden bg-[#070d0c] text-ink">
      {[0, 1, 2, 3].map((k) => (
        <img key={k} src={`/art/senior/valley-${k}-lit.webp`} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
      ))}
      <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(120% 110% at 50% 40%, transparent 42%, rgb(5 10 9 / 0.78) 100%)" }} />
      {FLIES.map((f, i) => (
        <span key={i} aria-hidden className="tb-fly pointer-events-none absolute rounded-full" style={{ left: `${f.x}%`, top: `${f.y}%`, width: 4, height: 4, background: "#d6ee8a", boxShadow: "0 0 10px 3px #d6ee8a", animationDuration: `${f.d}s`, animationDelay: `${f.delay}s` }} />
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
            {phase === "build" ? "Build the water cycle — drag each stage to where it happens." : phase === "fix" ? "It runs! Now explain the last link." : "A candle lights."}
          </motion.p>
        </AnimatePresence>
      </div>

      {/* the build stage */}
      <div ref={stage} className="absolute inset-x-0 top-[15%] bottom-[8%] z-10 touch-none select-none">
        <svg className="pointer-events-none absolute inset-0" width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
          <defs>
            <linearGradient id="tb-gold" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#f4ce7a" />
              <stop offset="100%" stopColor="#ffb347" />
            </linearGradient>
            <filter id="tb-glow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="3" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {/* arrows around the ring: gold + glowing once both endpoints are placed */}
          {w > 0 &&
            RING.map((from, i) => {
              const to = RING[(i + 1) % RING.length];
              const a = pt(slotOf(from));
              const b = pt(slotOf(to));
              const on = placed.includes(from) && placed.includes(to);
              // bow the line outward from the ring centre so the four arrows form a round cycle
              const cx = w / 2;
              const cy = h * 0.46;
              const mx = (a.x + b.x) / 2;
              const my = (a.y + b.y) / 2;
              const bow = 0.22;
              const qx = mx + (mx - cx) * bow;
              const qy = my + (my - cy) * bow;
              return (
                <g key={from} filter={on ? "url(#tb-glow)" : undefined}>
                  <path d={`M ${a.x} ${a.y} Q ${qx} ${qy} ${b.x} ${b.y}`} fill="none" stroke={on ? "url(#tb-gold)" : "#45505f"} strokeWidth={on ? 3 : 1.5} strokeLinecap="round" strokeDasharray={on ? undefined : "5 7"} opacity={on ? 0.9 : 0.5} />
                </g>
              );
            })}
          {/* the drop of water running the finished cycle, forever */}
          {built && !reducedMotion && ringPath.length > 1 && (
            <motion.circle r={6} fill="#bfe8ff" filter="url(#tb-glow)" animate={{ cx: ringPath.map((p) => p.x), cy: ringPath.map((p) => p.y) }} transition={{ duration: 5, ease: "linear", repeat: Infinity }} />
          )}
          {/* the live dragged chip's tether to the cursor */}
          {drag && w > 0 && <circle cx={drag.x} cy={drag.y} r={7} fill="#d6ee8a" opacity={0.5} />}
        </svg>

        {/* slots: empty rings with a place-hint, or the placed stage glowing */}
        {SLOTS.map((s) => {
          const lit = placed.includes(s.id);
          return (
            <div key={s.id} style={{ left: `${s.fx * 100}%`, top: `${s.fy * 100}%`, transform: "translate(-50%,-50%)" }} className="absolute flex flex-col items-center">
              {lit ? (
                <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 320, damping: 20 }} className="title rounded-full border border-lantern/70 bg-[#1a140a]/90 px-4 py-2 text-sm font-bold italic text-lantern shadow-[0_0_20px_rgb(244_206_122/0.4)] backdrop-blur">
                  {s.label}
                </motion.div>
              ) : (
                <div className={`flex h-[72px] w-[72px] flex-col items-center justify-center rounded-full border-2 border-dashed ${drag ? "border-[#d6ee8a]/70" : "border-[#6b5836]/60"} bg-[#0c120e]/40 backdrop-blur-sm transition`}>
                  <span className="text-[10px] leading-tight text-ink-dim">drop</span>
                </div>
              )}
              {!lit && <span className="mt-1 max-w-[120px] text-center text-[11px] italic leading-tight text-[#cdd6c7] drop-shadow-[0_1px_4px_rgb(0_0_0/0.9)]">{s.hint}</span>}
            </div>
          );
        })}

        {/* the tray of loose pieces. the chip being dragged stays MOUNTED (just hidden) so the pointer sequence
            isn't dropped mid-drag — a floating copy follows the cursor instead. */}
        {CHIPS.map((c) => {
          if (placed.includes(c.id)) return null;
          const dragging = drag?.id === c.id;
          const sh = shake?.id === c.id ? shake.n : 0;
          return (
            <motion.button
              key={c.id}
              onPointerDown={(e) => startDrag(e, c.id)}
              disabled={phase !== "build"}
              animate={sh ? { x: [0, -7, 7, -5, 5, 0] } : {}}
              transition={{ duration: 0.38 }}
              style={{ left: `${c.tx * 100}%`, top: "93%", transform: "translate(-50%,-50%)", opacity: dragging ? 0 : 1 }}
              className={`title absolute rounded-full border px-4 py-2 text-sm font-bold italic shadow-lg backdrop-blur transition ${phase === "build" ? "cursor-grab border-[#6b5836]/70 bg-[#120f0a]/90 text-[#e8e0cf] hover:border-lantern/50 active:cursor-grabbing" : "border-line bg-[#0c120e]/80 text-ink-dim"}`}
            >
              {c.label}
            </motion.button>
          );
        })}

        {/* the dragged chip, floating under the cursor */}
        {drag && w > 0 && (
          <div style={{ left: drag.x, top: drag.y, transform: "translate(-50%,-50%)" }} className="title pointer-events-none absolute z-30 rounded-full border border-lantern/70 bg-[#1a140a]/95 px-4 py-2 text-sm font-bold italic text-lantern shadow-[0_8px_24px_rgb(0_0_0/0.6)]">
            {CHIPS.find((c) => c.id === drag.id)?.label}
          </div>
        )}
      </div>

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
        @keyframes tb-fly { 0%,100%{transform:translate(0,0);opacity:.35} 50%{transform:translate(12px,-16px);opacity:.9} }
        .tb-fly { animation-name: tb-fly; animation-timing-function: ease-in-out; animation-iteration-count: infinite; }
        @media (prefers-reduced-motion: reduce){ .tb-fly { animation: none !important } }
      `}</style>
    </div>
  );
}
