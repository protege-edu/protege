"use client";

import { useEffect } from "react";
import { motion } from "motion/react";
import * as sfx from "@/components/codex/sound";

/**
 * The payoff. When understanding lands (a candle lights), this fires over the whole scene: a warm gold flash, an
 * expanding shockwave ring, and a burst of fireflies thrown outward — with sound. The cinematic beat the brief
 * asks for ("a big satisfying moment when it finally understands"). Honours prefers-reduced-motion via Motion.
 */
const PARTS = Array.from({ length: 30 }, (_, i) => ({ a: (i / 30) * 6.283 + (i % 3) * 0.4, d: 170 + ((i * 53) % 260), s: 3 + (i % 4), dur: 1.0 + (i % 5) * 0.12 }));

export function EurekaBurst({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    sfx.flare();
    sfx.resolve();
    const t = setTimeout(onDone, 1700);
    return () => clearTimeout(t);
  }, [onDone]);

  return (
    <div className="pointer-events-none fixed inset-0 z-40">
      {/* warm flash */}
      <motion.div className="absolute inset-0" style={{ background: "radial-gradient(circle at 50% 52%, rgb(244 206 122 / 0.6), transparent 62%)" }} initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0] }} transition={{ duration: 1.2, times: [0, 0.18, 1], ease: "easeOut" }} />
      {/* shockwave ring */}
      <motion.div className="absolute rounded-full border-2 border-[#f4ce7a]" style={{ left: "50%", top: "52%", translateX: "-50%", translateY: "-50%", boxShadow: "0 0 40px 8px rgb(244 198 106 / 0.5)" }} initial={{ width: 40, height: 40, opacity: 0.9 }} animate={{ width: 1000, height: 1000, opacity: 0 }} transition={{ duration: 1.1, ease: "easeOut" }} />
      {/* firefly burst */}
      <div className="absolute" style={{ left: "50%", top: "52%" }}>
        {PARTS.map((p, i) => (
          <motion.span
            key={i}
            className="absolute rounded-full"
            style={{ width: p.s, height: p.s, background: "#ffe6a8", boxShadow: `0 0 ${p.s * 3}px ${p.s}px #f4c66a` }}
            initial={{ opacity: 1, x: 0, y: 0, scale: 1 }}
            animate={{ opacity: 0, x: Math.cos(p.a) * p.d, y: Math.sin(p.a) * p.d - 70, scale: 0.3 }}
            transition={{ duration: p.dur, ease: "easeOut" }}
          />
        ))}
      </div>
    </div>
  );
}
