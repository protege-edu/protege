"use client";

import { motion } from "motion/react";
import { useCalmMotion } from "@/lib/useCalmMotion";

/**
 * The /coding footer scene (coding-centre — the delight layer). A full GPU-painted indie-game JAPANESE TEMPLE
 * courtyard at night (temple-scene.webp: pagoda, cherry-blossom trees, glowing stone lanterns, the moon) with two
 * stylized indie ninjas (ninja2-left/right.webp) standing guard in it, and cherry-blossom PETALS drifting down in
 * code. A living scene, not two figures floating. Reduced-motion safe (petals hold; ninjas just stand).
 */

// petals: fixed per-index so there's no Math.random in render (positions/timing vary by i)
const PETALS = Array.from({ length: 16 }, (_, i) => ({
  left: (i * 61) % 100,
  delay: (i % 8) * 0.9,
  dur: 7 + (i % 5) * 1.4,
  drift: i % 2 === 0 ? 34 : -28,
  size: 7 + (i % 3) * 2,
  rot: i % 2 === 0 ? 180 : -200,
}));

export function DuelingNinjas() {
  const calm = useCalmMotion();
  return (
    <div aria-hidden className="relative w-full overflow-hidden" style={{ aspectRatio: "1344 / 560", maxHeight: 420 }}>
      {/* the painted temple courtyard */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/art/coding/temple-scene.webp" alt="" className="absolute inset-0 h-full w-full object-cover object-top" />
      {/* a soft fade from the page into the scene at the top edge so it blends */}
      <div className="absolute inset-x-0 top-0 h-16" style={{ background: "linear-gradient(to bottom, #0b1310, transparent)" }} />

      {/* two indie ninjas standing guard in the courtyard, facing each other */}
      <motion.img
        src="/art/coding/ninja2-left.webp"
        alt=""
        className="absolute bottom-[6%] left-[24%] h-[62%] w-auto drop-shadow-[0_8px_16px_rgba(0,0,0,0.5)]"
        animate={calm ? {} : { y: [0, -4, 0], rotate: [-0.6, 0.6, -0.6] }}
        transition={{ duration: 4.8, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.img
        src="/art/coding/ninja2-right.webp"
        alt=""
        className="absolute bottom-[6%] right-[24%] h-[62%] w-auto drop-shadow-[0_8px_16px_rgba(0,0,0,0.5)]"
        animate={calm ? {} : { y: [0, -4, 0], rotate: [0.6, -0.6, 0.6] }}
        transition={{ duration: 5.2, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}
      />

      {/* cherry-blossom petals drifting down */}
      {!calm &&
        PETALS.map((p, i) => (
          <motion.span
            key={i}
            className="absolute top-[-4%]"
            style={{ left: `${p.left}%`, width: p.size, height: p.size * 0.78, borderRadius: "60% 0 60% 0", background: "linear-gradient(135deg, #f7c6da, #e98bb0)", opacity: 0.85 }}
            initial={{ y: "-10%", x: 0, rotate: 0 }}
            animate={{ y: "560%", x: [0, p.drift, 0], rotate: p.rot, opacity: [0, 0.9, 0.9, 0] }}
            transition={{ duration: p.dur, repeat: Infinity, delay: p.delay, ease: "linear", x: { duration: p.dur / 2, repeat: Infinity, ease: "easeInOut" } }}
          />
        ))}
    </div>
  );
}
