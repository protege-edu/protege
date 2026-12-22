"use client";

import { motion } from "motion/react";
import { useCalmMotion } from "@/lib/useCalmMotion";

/**
 * The /coding closing scene — the full GPU-painted Japanese temple courtyard (temple-scene.webp: pagoda, cherry
 * trees, stone lanterns, moon, a lit path) spanning the WHOLE landscape edge-to-edge (w-full), shown WHOLE so
 * nothing is ever cropped (h-auto keeps the ratio). Its TOP edge is feathered into the page night with a CSS mask
 * so it grows out of the dark instead of starting with a hard seam, and the whole band fades in gently on scroll.
 * Two stylized dojo-guardian ninjas stand ON the courtyard path with soft contact shadows; petals fall to the
 * ground. Reduced-motion safe.
 */
const TOP_FEATHER = { maskImage: "linear-gradient(to bottom, transparent 0%, #000 15%, #000 100%)", WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, #000 15%, #000 100%)" } as React.CSSProperties;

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
      initial={calm ? false : { opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 1.6, ease: "easeInOut" }}
    >
      {/* the painted courtyard, FULL WIDTH edge-to-edge + shown WHOLE (h-auto never crops); top feathered into the
          night; a very slow ken-burns breath (transform only) so the scene isn't frozen while the full cut-and-fill
          parallax pass is queued. The petals + ninjas are positioned to the section, not the image, so they hold
          still while the courtyard drifts behind them — a cheap parallax. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/art/coding/temple-scene.webp"
        alt=""
        draggable={false}
        className="block h-auto w-full select-none"
        style={{ ...TOP_FEATHER, transformOrigin: "50% 60%", animation: calm ? undefined : "temple-kb 44s ease-in-out infinite alternate", willChange: calm ? undefined : "transform" }}
      />
      {!calm && <style>{`@keyframes temple-kb{0%{transform:scale(1.015) translate3d(-0.6%,0,0)}100%{transform:scale(1.05) translate3d(0.8%,-0.5%,0)}}`}</style>}

      {/* cherry petals drifting all the way down to the courtyard ground */}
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
  const pos = side === "left" ? "left-[8%] sm:left-[13%]" : "right-[8%] sm:right-[13%]";
  return (
    <div className={`absolute bottom-[2%] ${pos} aspect-[3/4] h-[42%] sm:h-[48%]`}>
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
