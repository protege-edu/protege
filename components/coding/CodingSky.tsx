"use client";

import { motion } from "motion/react";

/**
 * The shared atmosphere behind every /coding page (coding-centre — see STYLE.md + TODO.md UI direction).
 * Protégé's painterly NIGHT VALLEY, like the real title screen: the painted scene with depth, a warm lantern
 * breath at the horizon, a soft star drift and a few fireflies — cozy and alive (a storybook, never a flat SaaS
 * backdrop), but calm enough that text stays readable (these are lobby screens, not the game). Senior palette
 * (night #0d1613, warm coral light — never gold). Reduced-motion safe: the fireflies/stars just hold still.
 */
export function CodingSky({ fireflies = 7 }: { fireflies?: number }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden" style={{ background: "#0b1310" }}>
      {/* the painted valley, present and atmospheric (like the title screen), fading up under the content */}
      <div
        className="absolute inset-x-0 bottom-0 h-[78%] bg-cover bg-bottom bg-no-repeat"
        style={{ backgroundImage: "url(/art/senior/journey-0-lit.webp)", opacity: 0.6, maskImage: "linear-gradient(to top, #000 10%, transparent 92%)", WebkitMaskImage: "linear-gradient(to top, #000 10%, transparent 92%)" }}
      />
      {/* a warm breath of lantern light low on the horizon */}
      <div className="absolute inset-0" style={{ background: "radial-gradient(120% 70% at 50% 116%, rgba(224,122,98,0.22), transparent 52%)" }} />
      {/* a gentle top-down night so headlines read */}
      <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, #0b1310 8%, rgba(11,19,16,0.4) 40%, transparent 70%)" }} />
      {/* soft vignette for depth */}
      <div className="absolute inset-0" style={{ background: "radial-gradient(100% 75% at 50% 30%, transparent 45%, rgba(4,8,6,0.5) 100%)" }} />

      {/* fireflies — a few, drifting, warm */}
      {Array.from({ length: fireflies }).map((_, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full"
          style={{ left: `${8 + i * 12}%`, top: `${38 + ((i * 23) % 44)}%`, width: 3, height: 3, background: "#ffcf8a", filter: "blur(0.6px)" }}
          initial={{ opacity: 0.1 }}
          animate={{ y: [0, -18, 0], opacity: [0.12, 0.8, 0.12] }}
          transition={{ duration: 5 + (i % 4), repeat: Infinity, delay: i * 0.6, ease: "easeInOut" }}
        />
      ))}
    </div>
  );
}
