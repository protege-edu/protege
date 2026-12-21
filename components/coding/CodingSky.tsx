"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { useCalmMotion } from "@/lib/useCalmMotion";

/**
 * The shared atmosphere behind every /coding page (coding-centre — see STYLE.md + TODO.md UI direction).
 * Protégé's painterly NIGHT VALLEY, like the real title screen: the painted scene with depth, a warm lantern
 * breath at the horizon, a soft star drift and a few fireflies — cozy and alive (a storybook, never a flat SaaS
 * backdrop), but calm enough that text stays readable (these are lobby screens, not the game). Senior palette
 * (night #0d1613, warm coral light — never gold). Reduced-motion safe: the fireflies/stars just hold still.
 *
 * It also carries a VERY subtle ninja flourish for the coding centre: thin white + red slash streaks that occasionally
 * flick across the CORNERS and fade (never over text, never distracting). Corners/edges only, low opacity,
 * pointer-events-none, and completely off under reduced motion.
 */
export function CodingSky({ fireflies = 7, slashes = true }: { fireflies?: number; slashes?: boolean }) {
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

      {slashes && <SlashStreaks />}
    </div>
  );
}

/** The four corners a slash can flick through. Each slash lives safely in a corner, away from any body text. */
const CORNERS = [
  { pos: { top: "-4%", left: "-3%" }, rot: 28, color: "#ffffff" },
  { pos: { top: "-3%", right: "-3%" }, rot: -34, color: "#e4584a" },
  { pos: { bottom: "-3%", left: "-3%" }, rot: -26, color: "#e4584a" },
  { pos: { bottom: "-4%", right: "-3%" }, rot: 32, color: "#ffffff" },
] as const;

/**
 * A thin slash streak that occasionally flicks across one corner and fades. One is on screen at a time at most,
 * cycling corners. It lives in a 180px box pinned to a corner so it never crosses the readable centre.
 */
function SlashStreaks() {
  const calm = useCalmMotion();
  const [i, setI] = useState(-1);

  useEffect(() => {
    if (calm) return;
    let n = Math.floor(Math.random() * CORNERS.length);
    let alive = true;
    const tick = () => {
      if (!alive) return;
      setI(n);
      n = (n + 1 + Math.floor(Math.random() * (CORNERS.length - 1))) % CORNERS.length;
      // hide again shortly after the streak animation has run
      window.setTimeout(() => alive && setI(-1), 900);
    };
    // first one after a beat, then every 7–11s
    const first = window.setTimeout(tick, 1600);
    const loop = window.setInterval(tick, 9000);
    return () => {
      alive = false;
      window.clearTimeout(first);
      window.clearInterval(loop);
    };
  }, [calm]);

  if (calm) return null;

  return (
    <>
      {CORNERS.map((c, idx) => (
        <div key={idx} className="absolute h-[180px] w-[180px] overflow-hidden" style={c.pos}>
          {i === idx && (
            <motion.span
              key={`${idx}-${i}`}
              className="absolute left-1/2 top-1/2 h-[2px] w-[150px] rounded-full"
              style={{
                transformOrigin: "center",
                rotate: `${c.rot}deg`,
                background: `linear-gradient(90deg, transparent, ${c.color}, transparent)`,
                boxShadow: `0 0 6px ${c.color}`,
              }}
              initial={{ x: "-70%", opacity: 0, scaleX: 0.5 }}
              animate={{ x: ["-70%", "-20%"], opacity: [0, 0.34, 0], scaleX: [0.5, 1, 0.8] }}
              transition={{ duration: 0.55, ease: "easeOut" }}
            />
          )}
        </div>
      ))}
    </>
  );
}
