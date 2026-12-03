"use client";

import { useEffect } from "react";
import { motion } from "motion/react";
import * as sfx from "@/components/codex/sound";

/**
 * The shatter cinematic — the payoff when the lie's shield breaks. A white flash, a shockwave ring, jagged cracks
 * that race outward from the break point as if the false world were glass, and a burst of light shards flung out
 * and spinning. Deterministic (index-driven, no RNG in render), reduced-motion aware, ~1s, then onDone. Reusable:
 * the duel, the world's bosses, and the arcade all break things with this.
 */

const CRACKS = Array.from({ length: 13 }, (_, i) => {
  const a = (i / 13) * Math.PI * 2 + (i % 3) * 0.26;
  const len = 46 + ((i * 17) % 34); // % of the half-diagonal
  const jig = ((i % 5) - 2) * 6; // a kink partway along, so it zig-zags like real glass
  return { a, len, jig };
});
const SHARDS = Array.from({ length: 26 }, (_, i) => ({ a: (i / 26) * Math.PI * 2 + (i % 4) * 0.3, d: 230 + ((i * 53) % 320), s: 4 + (i % 4), rot: (i % 2 ? 1 : -1) * (180 + (i % 5) * 90), dur: 0.8 + (i % 5) * 0.1 }));

export function Shatter({ cx = 50, cy = 42, onDone }: { cx?: number; cy?: number; onDone?: () => void }) {
  useEffect(() => {
    sfx.strike();
    const t = setTimeout(() => onDone?.(), 1100);
    return () => clearTimeout(t);
  }, [onDone]);

  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {/* white flash */}
      <motion.div className="absolute inset-0 bg-white" initial={{ opacity: 0 }} animate={{ opacity: [0, 0.85, 0] }} transition={{ duration: 0.5, times: [0, 0.08, 1], ease: "easeOut" }} />

      {/* shockwave ring */}
      <motion.div className="absolute rounded-full border-[3px] border-[#ffe6a8]" style={{ left: `${cx}%`, top: `${cy}%`, translateX: "-50%", translateY: "-50%", boxShadow: "0 0 50px 12px rgb(244 206 122 / 0.6)" }} initial={{ width: 30, height: 30, opacity: 0.95 }} animate={{ width: 1700, height: 1700, opacity: 0 }} transition={{ duration: 0.95, ease: "easeOut" }} />

      {/* cracks racing out from the break — the false world was glass */}
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        {CRACKS.map((c, i) => {
          const mx = cx + Math.cos(c.a) * c.len * 0.5;
          const my = cy + Math.sin(c.a) * c.len * 0.5;
          const ex = cx + Math.cos(c.a) * c.len + Math.cos(c.a + 1.57) * c.jig * 0.2;
          const ey = cy + Math.sin(c.a) * c.len + Math.sin(c.a + 1.57) * c.jig * 0.2;
          return (
            <motion.polyline
              key={i}
              points={`${cx},${cy} ${mx + Math.cos(c.a + 1.57) * c.jig * 0.1},${my + Math.sin(c.a + 1.57) * c.jig * 0.1} ${ex},${ey}`}
              fill="none"
              stroke="#fff4d6"
              strokeWidth={0.5}
              vectorEffect="non-scaling-stroke"
              style={{ filter: "drop-shadow(0 0 3px #f4ce7a)" }}
              initial={{ pathLength: 0, opacity: 1 }}
              animate={{ pathLength: 1, opacity: [1, 1, 0] }}
              transition={{ duration: 0.55, ease: "easeOut", times: [0, 0.6, 1] }}
            />
          );
        })}
      </svg>

      {/* light shards flung out, spinning */}
      <div className="absolute" style={{ left: `${cx}%`, top: `${cy}%` }}>
        {SHARDS.map((p, i) => (
          <motion.span
            key={i}
            className="absolute"
            style={{ width: p.s, height: p.s * 3, background: "linear-gradient(#fff6d8,#f4b740)", boxShadow: "0 0 10px 2px #f4c66a", borderRadius: 1 }}
            initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 1 }}
            animate={{ x: Math.cos(p.a) * p.d, y: Math.sin(p.a) * p.d, opacity: 0, rotate: p.rot, scale: 0.3 }}
            transition={{ duration: p.dur, ease: "easeOut" }}
          />
        ))}
      </div>
    </div>
  );
}
