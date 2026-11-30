"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { GloamSprite } from "@/components/world/GloamSprite";
import * as sfx from "./sound";

/**
 * The venture. After you rewrite a page, the book falls away and you drop INTO the scene you just made — the true
 * illustration, now a living place. You do one thing here (snuff out the last shadow of the lie that still clings
 * to it), and then the book rises back for the next page. This is the first slice of the dive-in loop: a single
 * interactive beat to prove the rhythm (teach -> venture -> return). Later it becomes the full explorable valley.
 */

const FLIES = Array.from({ length: 14 }, (_, i) => ({
  x: 8 + ((i * 97) % 84),
  y: 20 + ((i * 53) % 60),
  d: 3 + (i % 4),
  delay: (i % 7) * 0.6,
}));

export function CodexWorld({ scene, onDone }: { scene: string; onDone: () => void }) {
  const [caught, setCaught] = useState(false);
  const burstAt = useRef({ x: 50, y: 50 });

  const snuff = (e: React.MouseEvent) => {
    if (caught) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    burstAt.current = { x: ((r.left + r.width / 2) / window.innerWidth) * 100, y: ((r.top + r.height / 2) / window.innerHeight) * 100 };
    sfx.strike();
    setCaught(true);
    setTimeout(() => sfx.resolve(), 250);
    setTimeout(onDone, 2600);
  };

  return (
    <motion.div className="fixed inset-0 z-[60] overflow-hidden bg-black" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.7 } }}>
      {/* the world you made, pushed into as the book falls away */}
      <motion.img
        src={scene}
        alt=""
        aria-hidden
        className="absolute inset-0 h-full w-full object-cover"
        initial={{ scale: 1.35 }}
        animate={{ scale: caught ? 1.05 : 1 }}
        transition={{ duration: caught ? 2.4 : 1.3, ease: "easeOut" }}
      />
      <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(120% 100% at 50% 45%, transparent 45%, rgb(4 8 10 / 0.72) 100%)" }} />

      {/* fireflies drifting in the scene */}
      {FLIES.map((f, i) => (
        <span key={i} aria-hidden className="cw-fly pointer-events-none absolute rounded-full" style={{ left: `${f.x}%`, top: `${f.y}%`, width: 4, height: 4, background: "#d6ee8a", boxShadow: "0 0 10px 3px #d6ee8a", animationDuration: `${f.d}s`, animationDelay: `${f.delay}s` }} />
      ))}

      {/* Gloam, standing in the place it now believes in */}
      <motion.div className="absolute bottom-[12%] left-[12%] drop-shadow-[0_12px_18px_rgb(0_0_0/0.6)]" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}>
        <GloamSprite height={168} walking={false} />
      </motion.div>

      <AnimatePresence>
        {!caught ? (
          <motion.div key="hunt" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.p initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 }} className="title absolute left-1/2 top-[8%] -translate-x-1/2 text-center text-lg italic text-[#e8e0cf] drop-shadow-[0_2px_10px_rgb(0_0_0/0.8)]">
              A shadow of the old lie still clings here. Snuff it out.
            </motion.p>
            {/* the last shadow — drifts across the scene; click to banish it */}
            <motion.button
              onClick={snuff}
              aria-label="Snuff out the last shadow of the lie"
              className="cw-shadow absolute h-16 w-16 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8ec5dc]"
              style={{ top: "46%", background: "radial-gradient(circle, rgb(20 28 34 / 0.95), rgb(10 16 20 / 0.6) 60%, transparent 75%)", boxShadow: "0 0 24px 8px rgb(8 14 18 / 0.8)" }}
              initial={{ left: "72%" }}
              animate={{ left: ["72%", "26%", "60%", "40%"], top: ["46%", "58%", "40%", "52%"] }}
              transition={{ duration: 7, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}
            >
              <span aria-hidden className="absolute inset-0 rounded-full" style={{ boxShadow: "inset 0 0 14px rgb(140 197 220 / 0.5)" }} />
            </motion.button>
          </motion.div>
        ) : (
          <motion.div key="won" className="pointer-events-none absolute inset-0">
            {/* the burst where you caught it */}
            {Array.from({ length: 18 }).map((_, i) => (
              <motion.span
                key={i}
                className="absolute h-1.5 w-1.5 rounded-full"
                style={{ left: `${burstAt.current.x}%`, top: `${burstAt.current.y}%`, background: "#ffe6a8", boxShadow: "0 0 8px 2px #f4c66a" }}
                initial={{ opacity: 1, scale: 1 }}
                animate={{ opacity: 0, x: Math.cos((i / 18) * 6.28) * 120, y: Math.sin((i / 18) * 6.28) * 120 - 20, scale: 0.3 }}
                transition={{ duration: 0.9, ease: "easeOut" }}
              />
            ))}
            {/* a mote of light rises — the lie, turned to understanding */}
            <motion.span
              className="absolute h-3 w-3 rounded-full"
              style={{ left: `${burstAt.current.x}%`, top: `${burstAt.current.y}%`, background: "#f4e0a0", boxShadow: "0 0 18px 6px #f4c66a" }}
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 1, 0], y: -180 }}
              transition={{ duration: 2.4, ease: "easeOut" }}
            />
            <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="title absolute left-1/2 top-1/2 w-full -translate-x-1/2 -translate-y-1/2 text-center text-2xl italic text-lantern drop-shadow-[0_2px_14px_rgb(0_0_0/0.8)]">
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
