"use client";

import { motion } from "motion/react";

/**
 * Gloam, the star — hand-PAINTED (FLUX/ComfyUI, public/art/teacher/gloam.webp), on the teacher's home.
 * Its lantern (on the curly stalk on its head) glows warm and it bobs gently when the class is alive; it
 * dozes dim + grey when the class is quiet. Gold only ever means understanding, so Gloam lights up as the
 * class brings it to life. Reduced-motion safe (pass `calm`).
 */
const ASPECT = 705 / 367; // the painted webp's height / width

export function GloamFigure({ lit, calm, size = 96 }: { lit: boolean; calm: boolean; size?: number }) {
  const w = size;
  const h = Math.round(size * ASPECT);
  return (
    <div className="relative hidden shrink-0 sm:block" style={{ width: w, height: h }} aria-hidden="true">
      {/* the warm pool of light the lantern casts, up at the top of Gloam's head — breathing when lit */}
      {lit && (
        <motion.div
          className="pointer-events-none absolute left-1/2 -translate-x-1/2"
          style={{ top: "-6%", width: "80%", height: "34%", borderRadius: "9999px", background: "radial-gradient(circle, rgba(255,206,94,0.55) 0%, rgba(244,183,64,0.3) 40%, transparent 72%)", filter: "blur(7px)" }}
          animate={calm ? { opacity: 0.75 } : { opacity: [0.6, 0.9, 0.6], scale: [1, 1.08, 1] }}
          transition={calm ? undefined : { duration: 5, repeat: Infinity, ease: "easeInOut" }}
        />
      )}
      {/* Gloam itself; dozing (dim + desaturated) until the class starts teaching */}
      <motion.div
        className="relative h-full w-full bg-contain bg-bottom bg-no-repeat"
        style={{
          backgroundImage: "url(/art/teacher/gloam.webp)",
          opacity: lit ? 1 : 0.55,
          filter: lit ? "none" : "grayscale(0.5) brightness(0.78)",
        }}
        animate={calm || !lit ? undefined : { y: [0, -3.5, 0] }}
        transition={calm || !lit ? undefined : { duration: 4.6, repeat: Infinity, ease: "easeInOut" }}
      />
    </div>
  );
}
