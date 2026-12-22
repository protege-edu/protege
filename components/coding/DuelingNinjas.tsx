"use client";

import { motion } from "motion/react";
import { useCalmMotion } from "@/lib/useCalmMotion";

/**
 * The /coding closing scene — a SMALL, scaled-down painted courtyard band (temple-scene.webp: pagoda, cherry
 * trees, stone lanterns, moon, a lit path) that spans the full page width but is only about half the old height.
 * The image is shown WHOLE (object-ratio kept, never cropped), its edges FEATHERED with a CSS mask so it melts
 * into the night on the top and both sides (no hard seam, no "pasted" rectangle) while the ground stays crisp.
 * The whole band fades in very gently on scroll. Two stylized dojo-guardian ninjas stand ON the courtyard path
 * with soft contact shadows; cherry petals drift down to the ground. Reduced-motion safe.
 *
 * FEATHER: two masks composited with "intersect" — a vertical one that fades only the TOP edge in, and a
 * horizontal one that fades BOTH sides in. Their intersection leaves the bottom (the ground the ninjas stand on)
 * fully crisp, and every other edge dissolving into the page.
 */
const FEATHER = "linear-gradient(to bottom, transparent 0%, #000 17%, #000 100%), linear-gradient(to right, transparent 0%, #000 7%, #000 93%, transparent 100%)";
const MASK = {
  maskImage: FEATHER,
  WebkitMaskImage: FEATHER,
  maskComposite: "intersect",
  WebkitMaskComposite: "source-in",
} as React.CSSProperties;

const PETALS = Array.from({ length: 10 }, (_, i) => ({
  left: (i * 41 + 6) % 92,
  delay: (i % 5) * 1.2,
  dur: 7 + (i % 4) * 1.5,
  drift: i % 2 === 0 ? 3 : -3,
  size: 5 + (i % 3) * 2,
  spin: i % 2 === 0 ? 170 : -190,
}));

export function DuelingNinjas() {
  const calm = useCalmMotion();
  return (
    <motion.section
      aria-hidden
      className="w-full"
      initial={calm ? false : { opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 1.7, ease: "easeInOut" }}
    >
      {/* a wrapper exactly the size of the scaled-down image, so the ninjas + petals sit ON the scene */}
      <div className="relative mx-auto w-fit" style={{ height: "clamp(150px, 22vw, 320px)" }}>
        {/* the painted courtyard, scaled down + shown WHOLE (no crop), edges feathered so it melts into the night */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/art/coding/temple-scene.webp" alt="" draggable={false} className="block h-full w-auto select-none" style={MASK} />

        {/* cherry petals drifting all the way down to the courtyard ground */}
        {!calm &&
          PETALS.map((p, i) => (
            <motion.span
              key={i}
              className="pointer-events-none absolute"
              style={{ left: `${p.left}%`, width: p.size, height: p.size * 0.74, borderRadius: "60% 0 60% 0", background: "linear-gradient(135deg, #f9cfe0, #e986ad)" }}
              initial={{ top: "-4%", opacity: 0 }}
              animate={{ top: ["-4%", "92%"], x: [0, `${p.drift * 6}px`, 0], rotate: [0, p.spin], opacity: [0, 0.9, 0.9, 0] }}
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
      </div>
    </motion.section>
  );
}

/** One ninja standing on the courtyard floor: object-bottom plants the feet, a soft shadow grounds them, and a tiny
 * sway pivots FROM the feet (transform-origin bottom) so it reads as breathing, never floating. */
function Guardian({ src, side, calm, delay }: { src: string; side: "left" | "right"; calm: boolean; delay: number }) {
  const pos = side === "left" ? "left-[4%] sm:left-[9%]" : "right-[4%] sm:right-[9%]";
  return (
    <div className={`absolute bottom-[3%] ${pos} aspect-[3/4] h-[44%] sm:h-[50%]`}>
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
