"use client";

import { motion } from "motion/react";
import { useCalmMotion } from "@/lib/useCalmMotion";

/**
 * Two painted ninja warriors duelling at the bottom of /coding (coding-centre — the delight layer). GPU-painted
 * figures (public/art/coding/ninja-left/right.webp) that code brings to life: they lunge toward each other on a
 * cadence and a bright spark flashes between their blades on the clash, then they recoil — a real sword clash,
 * not a float. Reduced-motion safe (they just stand, mid-stance). Decorative, pointer-events-none, its own band so
 * it never overlaps text.
 */
const CLASH = 4.6; // seconds per clash cycle

export function DuelingNinjas() {
  const calm = useCalmMotion();
  const t = (times: number[]) => ({ duration: CLASH, repeat: Infinity, ease: "easeInOut" as const, times });
  return (
    <div aria-hidden className="pointer-events-none relative mt-6 h-[200px] w-full overflow-hidden sm:h-[260px]">
      {/* a faint warm floor glow where they meet */}
      <div className="absolute inset-x-0 bottom-0 h-24" style={{ background: "radial-gradient(60% 100% at 50% 100%, rgba(224,122,98,0.12), transparent 70%)" }} />

      {/* left ninja — lunges right on the clash beat */}
      <motion.img
        src="/art/coding/ninja-left.webp"
        alt=""
        className="absolute bottom-0 left-[6%] h-[180px] w-auto sm:left-[12%] sm:h-[240px]"
        style={{ filter: "drop-shadow(0 12px 22px rgba(0,0,0,0.55))" }}
        initial={{ x: 0, rotate: 0 }}
        animate={calm ? { x: 0 } : { x: [0, 46, 4, 0], rotate: [0, 2, 0, 0] }}
        transition={calm ? undefined : t([0, 0.2, 0.46, 1])}
      />

      {/* right ninja — lunges left on the clash beat */}
      <motion.img
        src="/art/coding/ninja-right.webp"
        alt=""
        className="absolute bottom-0 right-[6%] h-[180px] w-auto sm:right-[12%] sm:h-[240px]"
        style={{ filter: "drop-shadow(0 12px 22px rgba(0,0,0,0.55))" }}
        initial={{ x: 0, rotate: 0 }}
        animate={calm ? { x: 0 } : { x: [0, -46, -4, 0], rotate: [0, -2, 0, 0] }}
        transition={calm ? undefined : t([0, 0.2, 0.46, 1])}
      />

      {/* the clash — a bright spark + light burst between the blades, synced to the lunge peak */}
      {!calm && (
        <>
          <motion.div
            className="absolute left-1/2 top-[18%] h-20 w-20 -translate-x-1/2 rounded-full"
            style={{ background: "radial-gradient(circle, rgba(255,244,214,0.98), rgba(255,186,92,0.55) 42%, transparent 72%)", mixBlendMode: "screen" }}
            animate={{ opacity: [0, 0, 1, 0], scale: [0.3, 0.3, 1.5, 2.4] }}
            transition={t([0, 0.17, 0.23, 0.42])}
          />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <motion.span
              key={i}
              className="absolute left-1/2 top-[24%] h-[2px] w-12 origin-left rounded-full"
              style={{ rotate: `${i * 60}deg`, background: "linear-gradient(90deg, #fff6e0, transparent)" }}
              animate={{ opacity: [0, 0, 1, 0], scaleX: [0.2, 0.2, 1.4, 0.2] }}
              transition={t([0, 0.18, 0.23, 0.4])}
            />
          ))}
        </>
      )}
    </div>
  );
}
