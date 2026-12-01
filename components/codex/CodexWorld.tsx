"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { GloamSprite } from "@/components/world/GloamSprite";
import * as sfx from "./sound";

/**
 * The venture. After you rewrite a page, the book falls away and you drop INTO the scene you just made. It's still
 * half in shadow — remnants of the lie cling to it. Gloam roams the world with you, hunting them; you snuff each
 * one, Gloam rushes over and cheers, and the dark lifts a little more. Clear them all and dawn breaks across the
 * world, a mote of light rises, and the book returns. First real slice of the dive-in loop — later it grows into
 * the full explorable valley.
 */

const SHADOWS = [
  { id: 0, x: 72, y: 42 },
  { id: 1, x: 38, y: 58 },
  { id: 2, x: 60, y: 34 },
];
const CHEERS = ["got it.", "ha. gone.", "stay DOWN."];

const FLIES = Array.from({ length: 16 }, (_, i) => ({ x: 6 + ((i * 97) % 88), y: 16 + ((i * 53) % 66), d: 3 + (i % 4), delay: (i % 7) * 0.5 }));

function Burst({ x, y }: { x: number; y: number }) {
  return (
    <div className="pointer-events-none absolute" style={{ left: `${x}%`, top: `${y}%` }}>
      {Array.from({ length: 20 }).map((_, i) => (
        <motion.span
          key={i}
          className="absolute h-1.5 w-1.5 rounded-full"
          style={{ background: "#ffe6a8", boxShadow: "0 0 8px 2px #f4c66a" }}
          initial={{ opacity: 1, scale: 1, x: 0, y: 0 }}
          animate={{ opacity: 0, scale: 0.3, x: Math.cos((i / 20) * 6.283) * (90 + (i % 5) * 15), y: Math.sin((i / 20) * 6.283) * (90 + ((i + 2) % 5) * 15) }}
          transition={{ duration: 0.9, ease: "easeOut" }}
        />
      ))}
    </div>
  );
}

export function CodexWorld({ scene, onDone }: { scene: string; onDone: () => void }) {
  const [live, setLive] = useState<number[]>(SHADOWS.map((s) => s.id));
  const [bursts, setBursts] = useState<{ id: number; x: number; y: number }[]>([]);
  const [gpos, setGpos] = useState({ x: 16, y: 72 });
  const [cheer, setCheer] = useState("");
  const [cheerKey, setCheerKey] = useState(0);
  const done = live.length === 0;
  const doneRef = useRef(false);

  // Gloam roams the world while shadows remain (when done, it's centred declaratively in the render, below)
  useEffect(() => {
    if (done) return;
    const id = setInterval(() => setGpos({ x: 14 + Math.random() * 58, y: 60 + Math.random() * 20 }), 2800);
    return () => clearInterval(id);
  }, [done]);

  // when the last shadow falls, dawn breaks and the book returns
  useEffect(() => {
    if (done && !doneRef.current) {
      doneRef.current = true;
      setCheer("...we did it.");
      setCheerKey((k) => k + 1);
      setTimeout(() => sfx.resolve(), 350);
      setTimeout(onDone, 3400);
    }
  }, [done, onDone]);

  const snuff = (s: (typeof SHADOWS)[number], e: React.MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const bx = ((r.left + r.width / 2) / window.innerWidth) * 100;
    const by = ((r.top + r.height / 2) / window.innerHeight) * 100;
    sfx.strike();
    setBursts((b) => [...b, { id: s.id, x: bx, y: by }]);
    setLive((l) => l.filter((id) => id !== s.id));
    setGpos({ x: Math.max(8, Math.min(82, bx)), y: Math.max(58, Math.min(84, by + 16)) }); // Gloam rushes over
    setCheer(CHEERS[s.id % CHEERS.length]);
    setCheerKey((k) => k + 1);
  };

  return (
    <motion.div className="fixed inset-0 z-[60] overflow-hidden bg-black" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.7 } }}>
      {/* the world you made, pushed into as the book falls away; it brightens as the dark clears */}
      <motion.img src={scene} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" initial={{ scale: 1.35, filter: "brightness(0.55)" }} animate={{ scale: done ? 1.05 : 1.12, filter: `brightness(${0.6 + (3 - live.length) * 0.16})` }} transition={{ duration: done ? 2.6 : 1.4, ease: "easeOut" }} />
      <motion.div className="pointer-events-none absolute inset-0" animate={{ opacity: 0.25 + live.length * 0.2 }} transition={{ duration: 1 }} style={{ background: "radial-gradient(135% 115% at 50% 45%, transparent 32%, rgb(3 6 8) 100%)" }} />

      {FLIES.map((f, i) => (
        <span key={i} aria-hidden className="cw-fly pointer-events-none absolute rounded-full" style={{ left: `${f.x}%`, top: `${f.y}%`, width: 4, height: 4, background: "#d6ee8a", boxShadow: "0 0 10px 3px #d6ee8a", animationDuration: `${f.d}s`, animationDelay: `${f.delay}s` }} />
      ))}

      {/* Gloam, roaming the world it now believes in */}
      <motion.div className="absolute" style={{ transform: "translate(-50%,-100%)" }} initial={{ left: "16%", top: "72%" }} animate={{ left: `${done ? 46 : gpos.x}%`, top: `${done ? 62 : gpos.y}%` }} transition={{ duration: 1.5, ease: "easeInOut" }}>
        <motion.div key={cheerKey} animate={{ y: [0, -22, 0] }} transition={{ duration: 0.5, ease: "easeOut" }} className="drop-shadow-[0_12px_18px_rgb(0_0_0/0.6)]">
          <GloamSprite height={150} walking={!done} />
        </motion.div>
        <AnimatePresence>
          {cheer && (
            <motion.span key={cheerKey} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-full border border-line bg-panel/90 px-3 py-1 text-xs text-ink">
              {cheer}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.div>

      {/* the prompt + the shadows that still cling to the page */}
      <AnimatePresence>
        {!done && (
          <motion.p key="hunt" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay: 0.8 }} className="title absolute left-1/2 top-[8%] -translate-x-1/2 text-center text-lg italic text-[#e8e0cf] drop-shadow-[0_2px_10px_rgb(0_0_0/0.85)]">
            {"Hunt down what's left of the lie"} — {live.length} {live.length === 1 ? "shadow" : "shadows"} still cling to it.
          </motion.p>
        )}
      </AnimatePresence>
      {SHADOWS.filter((s) => live.includes(s.id)).map((s) => (
        <motion.button
          key={s.id}
          onClick={(e) => snuff(s, e)}
          aria-label="Snuff out a shadow of the lie"
          className="absolute h-14 w-14 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8ec5dc]"
          style={{ background: "radial-gradient(circle, rgb(18 26 32 / 0.96), rgb(8 14 18 / 0.6) 60%, transparent 76%)", boxShadow: "0 0 26px 9px rgb(6 12 16 / 0.85)" }}
          initial={{ left: `${s.x}%`, top: `${s.y}%` }}
          animate={{ left: [`${s.x}%`, `${s.x - 12}%`, `${s.x + 6}%`, `${s.x}%`], top: [`${s.y}%`, `${s.y + 9}%`, `${s.y - 5}%`, `${s.y}%`] }}
          transition={{ duration: 6 + s.id, repeat: Infinity, ease: "easeInOut" }}
        >
          <span aria-hidden className="absolute inset-0 rounded-full" style={{ boxShadow: "inset 0 0 14px rgb(140 197 220 / 0.45)" }} />
        </motion.button>
      ))}

      {bursts.map((b) => (
        <Burst key={b.id} x={b.x} y={b.y} />
      ))}

      {/* dawn */}
      <AnimatePresence>
        {done && (
          <motion.div key="won" className="pointer-events-none absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <motion.span className="absolute h-3 w-3 rounded-full" style={{ left: "50%", top: "52%", background: "#f4e0a0", boxShadow: "0 0 20px 7px #f4c66a" }} initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0], y: -200 }} transition={{ duration: 2.6, ease: "easeOut" }} />
            <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }} className="title absolute left-1/2 top-1/2 w-full -translate-x-1/2 -translate-y-1/2 text-center text-3xl italic text-lantern drop-shadow-[0_2px_16px_rgb(0_0_0/0.85)]">
              The page is truly yours.
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

      <style>{`
        @keyframes cw-fly { 0%,100%{transform:translate(0,0);opacity:.35} 50%{transform:translate(14px,-18px);opacity:.95} }
        .cw-fly { animation: cw-fly ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .cw-fly { animation: none !important } }
      `}</style>
    </motion.div>
  );
}
