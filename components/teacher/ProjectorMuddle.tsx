"use client";

import { AnimatePresence, motion } from "motion/react";
import { useMemo } from "react";
import { useCalmMotion } from "@/lib/useCalmMotion";

const EYE = "#e8e4c9";
const FLASH = "#8ec5dc";
const FIREFLY = "#d6ee8a";

/**
 * The whole-class Muddle, drawn big for the projector. Its BODY is GPU-painted fog (public/art/fx/muddle-1/2.webp,
 * the layer trick): two painted fog textures drawn at three depths, each drifting at its own speed = volumetric
 * parallax mist, never vibe-coded circles. Its FACE stays code-drawn (slit eyes in dark sockets that flinch at every
 * hit, like Gloam's code-drawn face). The fog thins and fades as the class's explanations hit it; when they beat it,
 * it bursts and the morning comes up with fireflies. No numbers and no health bar: how much fog is left IS the meter.
 * Calm motion: the fog just gets thinner and the fireflies sit still. (The painted webp is the fallback-proof body;
 * if it ever fails to load the eyes still read on the dark projector.)
 */
export function ProjectorMuddle({ left, beaten, hitKey }: { left: number; beaten: boolean; hitKey: number }) {
  const calm = useCalmMotion();
  // the fog shrinks and fades as it's hit, but never vanishes before the last hit
  const size = 0.5 + 0.5 * left;
  // the morning's fireflies: scattered, drifting up (a ring would look like a loading spinner)
  const flies = useMemo(
    () => Array.from({ length: 34 }, (_, i) => ({ x: 10 + 80 * rand(i), y: 18 + 70 * rand(i + 99), r: 0.9 + (i % 3) * 0.55, rise: 8 + (i % 5) * 4, delay: rand(i + 7) * 1.4 })),
    [],
  );
  return (
    <svg viewBox="0 0 100 110" className="w-full overflow-visible" aria-hidden="true">
      <defs>
        <radialGradient id="muddle-dawn" cx="50%" cy="60%" r="50%">
          <stop offset="0%" stopColor={FIREFLY} stopOpacity="0.32" />
          <stop offset="55%" stopColor={FIREFLY} stopOpacity="0.1" />
          <stop offset="100%" stopColor={FIREFLY} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="muddle-eye-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={EYE} stopOpacity="0.55" />
          <stop offset="100%" stopColor={EYE} stopOpacity="0" />
        </radialGradient>
      </defs>
      <AnimatePresence>
        {!beaten && (
          <motion.g
            key="body"
            style={{ transformOrigin: "50px 55px" }}
            initial={false}
            animate={{ scale: size, opacity: 0.6 + 0.4 * left }}
            exit={calm ? { opacity: 0 } : { scale: 1.6, opacity: 0, transition: { duration: 1, ease: "easeOut" } }}
            transition={{ type: "spring", stiffness: 110, damping: 14 }}
          >
            {/* a flinch at every hit */}
            <motion.g key={hitKey} initial={calm || !hitKey ? false : { x: 6, rotate: 5, scale: 0.94 }} animate={{ x: 0, rotate: 0, scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 7 }} style={{ transformOrigin: "50px 55px" }}>
              {/* the painted fog BODY, layered back-to-front for parallax depth (the layer trick) */}
              <FogLayer href="/art/fx/muddle-1.webp" cx={50} cy={43} w={114} opacity={0.55} dur={9} amp={3.4} brightness={0.6} calm={calm} />
              <FogLayer href="/art/fx/muddle-2.webp" cx={50} cy={51} w={94} opacity={0.92} dur={6.4} amp={2.3} brightness={0.82} calm={calm} />
              <FogLayer href="/art/fx/muddle-2.webp" cx={54} cy={62} w={58} opacity={0.5} dur={4.6} amp={2.8} brightness={1.04} calm={calm} />
              {/* slit eyes in dark sockets, glowing a little — the Muddle's code-drawn face, over the painted fog */}
              <circle cx="40" cy="47" r="10" fill="url(#muddle-eye-glow)" />
              <circle cx="60" cy="47" r="10" fill="url(#muddle-eye-glow)" />
              <ellipse cx="40" cy="47" rx="8" ry="5" fill="#141a18" />
              <ellipse cx="60" cy="47" rx="8" ry="5" fill="#141a18" />
              <motion.g animate={calm ? undefined : { scaleY: [1, 1, 0.1, 1] }} transition={{ duration: 5, repeat: Infinity, times: [0, 0.9, 0.95, 1] }} style={{ transformOrigin: "50px 47px" }}>
                {/* (narrowed: it's cross with whoever's hitting it) */}
                <path d="M34 47.8 Q40 43 46 46.6 Q40 49.4 34 47.8z" fill={EYE} />
                <path d="M54 46.6 Q60 43 66 47.8 Q60 49.4 54 46.6z" fill={EYE} />
              </motion.g>
            </motion.g>
          </motion.g>
        )}
      </AnimatePresence>
      {/* a flash of moonlight where the hit landed */}
      <AnimatePresence>
        {!calm && hitKey > 0 && !beaten && (
          <motion.circle key={hitKey} cx="50" cy="52" fill={FLASH} initial={{ r: 4, opacity: 0.75 }} animate={{ r: 38, opacity: 0 }} transition={{ duration: 0.8, ease: "easeOut" }} />
        )}
      </AnimatePresence>
      {/* beaten: the morning comes up, and the fog's last wisps fly off as fireflies */}
      {beaten && (
        <g>
          <motion.ellipse cx="50" cy="60" rx="50" ry="48" fill="url(#muddle-dawn)" initial={calm ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.4 }} />
          {flies.map((f, i) => (
            <motion.circle
              key={i}
              cx={f.x}
              r={f.r}
              fill={FIREFLY}
              style={{ filter: `drop-shadow(0 0 1.6px ${FIREFLY})` }}
              initial={calm ? { cy: f.y } : { cy: 58, opacity: 0 }}
              animate={calm ? undefined : { cy: [58, f.y, f.y - f.rise], opacity: [0, 1, 0.55] }}
              transition={{ duration: 2.6 + (i % 4) * 0.4, delay: f.delay, ease: "easeOut" }}
            />
          ))}
        </g>
      )}
    </svg>
  );
}

/**
 * The same "random" number for the same i, every time and everywhere (integer maths only: Math.sin isn't exactly
 * the same on the server and in the browser, and the page would draw them twice in different places)
 */
function rand(i: number) {
  let h = Math.imul(i + 0x9e37, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** One painted fog layer: a drifting slab of GPU-painted mist. Darkened (brightness) for the ominous Muddle mood;
 *  the drift (parallax) runs at its own speed per layer, and holds still under reduced motion. */
function FogLayer({ href, cx, cy, w, opacity, dur, amp, brightness, calm }: { href: string; cx: number; cy: number; w: number; opacity: number; dur: number; amp: number; brightness: number; calm: boolean }) {
  return (
    <motion.g animate={calm ? undefined : { x: [0, amp, -amp * 0.7, 0] }} transition={{ duration: dur, repeat: Infinity, ease: "easeInOut" }}>
      {/* SVG <image> (not <img>), so the painted fog shares one coordinate space with the code-drawn eyes */}
      <image href={href} x={cx - w / 2} y={cy - w / 2} width={w} height={w} preserveAspectRatio="xMidYMid meet" opacity={opacity} style={{ filter: `saturate(0.82) brightness(${brightness})` }} />
    </motion.g>
  );
}
