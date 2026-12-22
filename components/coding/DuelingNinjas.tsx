"use client";

import { motion } from "motion/react";
import { useCalmMotion } from "@/lib/useCalmMotion";

/**
 * The /coding closing scene — the full GPU-painted indie-game JAPANESE TEMPLE courtyard (temple-scene.webp:
 * pagoda, cherry trees, stone lanterns, moon, a lit stone path) with two stylized dojo-guardian ninjas
 * (ninja2-left/right.webp) standing ON the courtyard floor, flanking the path, each with a soft contact shadow so
 * they're planted — never floating. Cherry petals drift all the way DOWN to the ground. The WHOLE scene FADES IN
 * as it scrolls into view, grows out of the night at the top edge (gradient blend into #0b1310), and fills edge to
 * edge. The image is shown WHOLE (w-full + h-auto) so nothing is ever cropped, at any width. Reduced-motion safe.
 */
const PETALS = Array.from({ length: 12 }, (_, i) => ({
  left: (i * 37 + 5) % 95,
  delay: (i % 6) * 1.1,
  dur: 7 + (i % 5) * 1.4,
  drift: i % 2 === 0 ? 4 : -4,
  size: 6 + (i % 3) * 2,
  spin: i % 2 === 0 ? 190 : -210,
}));

export function DuelingNinjas() {
  const calm = useCalmMotion();
  return (
    <motion.section
      aria-hidden
      className="relative w-full overflow-hidden"
      initial={calm ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 1.3, ease: "easeOut" }}
    >
      {/* the full painted courtyard, full-bleed and shown WHOLE — w-full + h-auto never crops, at any width */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/art/coding/temple-scene.webp" alt="" draggable={false} className="block h-auto w-full select-none" />

      {/* grow the scene OUT of the page night at the top edge, so it never looks like a pasted rectangle */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[36%]"
        style={{ background: "linear-gradient(to bottom, #0b1310 0%, rgba(11,19,16,0.74) 24%, rgba(11,19,16,0.32) 58%, transparent 100%)" }}
      />
      {/* soft side fades so it reads as filling edge to edge, not a framed block */}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-[12%]" style={{ background: "linear-gradient(to right, rgba(11,19,16,0.5), transparent)" }} />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-[12%]" style={{ background: "linear-gradient(to left, rgba(11,19,16,0.5), transparent)" }} />

      {/* cherry petals that actually fall all the way to the courtyard ground */}
      {!calm &&
        PETALS.map((p, i) => (
          <motion.span
            key={i}
            className="pointer-events-none absolute"
            style={{ left: `${p.left}%`, width: p.size, height: p.size * 0.74, borderRadius: "60% 0 60% 0", background: "linear-gradient(135deg, #f9cfe0, #e986ad)" }}
            initial={{ top: "-3%", opacity: 0 }}
            animate={{ top: ["-3%", "93%"], x: [0, `${p.drift * 6}px`, 0], rotate: [0, p.spin], opacity: [0, 0.9, 0.9, 0] }}
            transition={{
              duration: p.dur,
              delay: p.delay,
              repeat: Infinity,
              ease: "easeIn",
              x: { duration: p.dur / 2, repeat: Infinity, ease: "easeInOut" },
              opacity: { duration: p.dur, repeat: Infinity, times: [0, 0.1, 0.82, 1] },
            }}
          />
        ))}

      {/* the two dojo-guardian ninjas, planted ON the courtyard path, flanking the pagoda */}
      <Guardian src="/art/coding/ninja2-left.webp" side="left" calm={calm} delay={0} />
      <Guardian src="/art/coding/ninja2-right.webp" side="right" calm={calm} delay={0.6} />
    </motion.section>
  );
}

/** One ninja standing on the courtyard floor: object-bottom plants the feet, a soft shadow grounds them, and a tiny
 * sway pivots FROM the feet (transform-origin bottom) so it reads as breathing, never floating. */
function Guardian({ src, side, calm, delay }: { src: string; side: "left" | "right"; calm: boolean; delay: number }) {
  const pos = side === "left" ? "left-[5%] sm:left-[11%]" : "right-[5%] sm:right-[11%]";
  return (
    <div className={`absolute bottom-[2%] ${pos} aspect-[3/4] h-[40%] sm:h-[46%]`}>
      {/* soft contact shadow — feet are planted on the ground, not floating */}
      <span
        className="absolute bottom-[1%] left-1/2 h-[5%] w-[58%] -translate-x-1/2 rounded-[50%]"
        style={{ background: "radial-gradient(ellipse, rgba(0,0,0,0.5), transparent 70%)", filter: "blur(3px)" }}
      />
      <motion.img
        src={src}
        alt=""
        draggable={false}
        className="absolute inset-0 h-full w-full object-contain object-bottom drop-shadow-[0_4px_8px_rgba(0,0,0,0.42)]"
        style={{ transformOrigin: "50% 100%" }}
        animate={calm ? {} : { rotate: [-0.6, 0.6, -0.6] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut", delay }}
      />
    </div>
  );
}
