"use client";

import { motion } from "motion/react";

/**
 * Gloam's lantern — hand-PAINTED (FLUX/ComfyUI, public/art/teacher/lantern.webp), brought to LIFE in code:
 * the flame flickers and flares, warm embers drift up out of it, a halo of light breathes behind it, and the
 * whole lantern sways gently as if it hangs. Lit when the class is alive; dim + grey and still when it's quiet
 * (gold only ever means understanding). The painted base + code-animated light = the same trick as Gloam's rig.
 * Reduced-motion safe (pass `calm`).
 */
const ASPECT = 382 / 295; // the painted webp's height / width

// embers that drift up out of the flame — deterministic per index (no Math.random, which breaks SSR/resume)
const EMBERS = [
  { x: 0, delay: 0, drift: -5, dur: 2.3 },
  { x: 6, delay: 0.7, drift: 4, dur: 2.8 },
  { x: -5, delay: 1.3, drift: -2, dur: 2.1 },
  { x: 3, delay: 1.9, drift: 6, dur: 2.6 },
];

export function Lantern({ lit, calm, size = 138, minimal = false }: { lit: boolean; calm: boolean; size?: number; minimal?: boolean }) {
  const w = size;
  const h = Math.round(size * ASPECT);
  const still = calm || minimal; // minimal = a small card accent: painted lantern + breathing glow only (no flame/embers/sway)
  // where the flame sits in the painted lantern (percent of the box) — right on the painted candle flame
  const flameLeft = "60%";
  const flameTop = "73%";

  return (
    <div className="relative hidden shrink-0 sm:block" style={{ width: w, height: h }} aria-hidden="true">
      {/* the whole lantern SWAYS as if it hangs (pivot up at the stalk), carrying its light with it */}
      <motion.div
        className="absolute inset-0"
        style={{ transformOrigin: "60% 10%" }}
        animate={still || !lit ? undefined : { rotate: [-1.6, 1.6, -1.6] }}
        transition={still || !lit ? undefined : { duration: 6, repeat: Infinity, ease: "easeInOut" }}
      >
        {/* the breathing halo of light behind the lantern body */}
        {lit && (
          <motion.div
            className="pointer-events-none absolute"
            style={{ left: "26%", top: "48%", width: "70%", height: "60%", borderRadius: "9999px", background: "radial-gradient(circle, rgba(255,206,94,0.5) 0%, rgba(244,183,64,0.26) 42%, transparent 72%)", filter: "blur(7px)" }}
            animate={calm ? { opacity: 0.7 } : { opacity: [0.5, 0.85, 0.5], scale: [1, 1.08, 1] }}
            transition={calm ? undefined : { duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
          />
        )}

        {/* the painted lantern itself; dozing (dim + grey) until the class starts teaching */}
        <div
          className="absolute inset-0 bg-contain bg-center bg-no-repeat"
          style={{ backgroundImage: "url(/art/teacher/lantern.webp)", opacity: lit ? 1 : 0.5, filter: lit ? "none" : "grayscale(0.55) brightness(0.72)" }}
        />

        {/* the FLAME, flaring over the painted flame — fast flicker = fire */}
        {lit && !minimal && (
          <motion.div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 mix-blend-screen"
            style={{ left: flameLeft, top: flameTop, width: "15%", height: "20%", borderRadius: "50% 50% 46% 46%", background: "radial-gradient(circle at 50% 60%, #fff6d8 0%, #ffce5e 40%, rgba(244,160,40,0.5) 66%, transparent 80%)" }}
            animate={calm ? { opacity: 0.9 } : { opacity: [0.8, 1, 0.72, 0.96, 0.82], scaleY: [1, 1.22, 0.9, 1.14, 1], scaleX: [1, 0.92, 1.06, 0.96, 1] }}
            transition={calm ? undefined : { duration: 0.5, repeat: Infinity, ease: "easeInOut" }}
          />
        )}

        {/* embers drifting up out of the flame */}
        {lit &&
          !still &&
          EMBERS.map((e, i) => (
            <motion.span
              key={i}
              className="pointer-events-none absolute h-[3px] w-[3px] rounded-full bg-[#ffd27a]"
              style={{ left: `calc(${flameLeft} + ${e.x}px)`, top: flameTop }}
              animate={{ y: [0, -h * 0.32], x: [0, e.drift], opacity: [0, 1, 0], scale: [0.6, 1, 0.4] }}
              transition={{ duration: e.dur, delay: e.delay, repeat: Infinity, ease: "easeOut" }}
            />
          ))}
      </motion.div>
    </div>
  );
}
