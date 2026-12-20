"use client";

import { motion } from "motion/react";

/**
 * Gloam's lantern — hand-PAINTED (FLUX/ComfyUI, public/art/teacher/lantern.webp), not SVG. The teacher side's
 * one piece of the character: it glows warm and breathes when the class is alive, and dozes dim + grey when the
 * class is quiet (gold only ever means understanding, so it brightens as the class brings Gloam to life).
 * Shared by the home greeting, the class pulse and the lesson flow. Reduced-motion safe (pass `calm`).
 */
const ASPECT = 382 / 295; // the painted webp's height / width

export function Lantern({ lit, calm, size = 138 }: { lit: boolean; calm: boolean; size?: number }) {
  const w = size;
  const h = Math.round(size * ASPECT);
  return (
    <div className="relative hidden shrink-0 sm:block" style={{ width: w, height: h }} aria-hidden="true">
      {/* the warm pool of light the lantern casts — the one honest gold, breathing when lit */}
      {lit && (
        <motion.div
          className="pointer-events-none absolute"
          style={{ left: "6%", top: "28%", width: "88%", height: "72%", borderRadius: "9999px", background: "radial-gradient(circle, rgba(255,206,94,0.5) 0%, rgba(244,183,64,0.28) 38%, transparent 70%)", filter: "blur(6px)" }}
          animate={calm ? { opacity: 0.7 } : { opacity: [0.55, 0.85, 0.55], scale: [1, 1.07, 1] }}
          transition={calm ? undefined : { duration: 5.2, repeat: Infinity, ease: "easeInOut" }}
        />
      )}
      {/* the painted lantern itself; dozing (dim + desaturated) until the class starts teaching */}
      <motion.div
        className="relative h-full w-full bg-contain bg-center bg-no-repeat"
        style={{
          backgroundImage: "url(/art/teacher/lantern.webp)",
          opacity: lit ? 1 : 0.5,
          filter: lit ? "none" : "grayscale(0.55) brightness(0.72)",
        }}
        animate={calm || !lit ? undefined : { y: [0, -4, 0] }}
        transition={calm || !lit ? undefined : { duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
      />
    </div>
  );
}
