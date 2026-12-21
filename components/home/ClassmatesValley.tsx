"use client";

import { motion } from "motion/react";

/**
 * Your class, here with you — each classmate as a small hand-PAINTED Gloam (public/art/teacher/gloam.webp,
 * FLUX, not SVG), lit by how much THAT classmate has taught. Brighter ones glow and stand a touch taller; the
 * ones who haven't started doze dim in the dark. Anonymous — a shuffled multiset of brightnesses, never a name
 * or id — so you feel your class around you, never singled out, never ranked. Belonging, not a leaderboard.
 */
const ASPECT = 1.85;
// painted Gloam colour variants (FLUX), so the crowd is many creatures, not one repeated — picked per classmate.
// NOTE: /art/teacher/gloam.webp (the rust-orange one) is BANNED — the user rejected it; never add it back here.
const VARIANTS = ["/art/teacher/gloam-ink.webp", "/art/teacher/gloam-moth.webp", "/art/teacher/gloam-owl.webp"];

export function ClassmatesValley({ lights, label, calm }: { lights: number[]; label: string; calm: boolean }) {
  if (!lights.length) return null;
  const top = lights.slice(0, 16);
  const more = lights.length - top.length;
  // scatter from both ends so the row never reads as a ranking, while staying anonymous
  const shown: number[] = [];
  for (let i = 0, j = top.length - 1; i <= j; i++, j--) {
    shown.push(top[i]);
    if (i !== j) shown.push(top[j]);
  }
  const awake = lights.filter((n) => n > 0).length;
  const glow = Math.min(0.5, 0.14 + (awake / Math.max(1, lights.length)) * 0.4);

  return (
    <div className="mt-3 max-w-[52ch]">
      <div className="relative overflow-hidden rounded-2xl border border-[var(--t-line)]/25 px-3 pt-4 pb-1" style={{ background: "linear-gradient(180deg, rgb(0 0 0 / 0.26), rgb(0 0 0 / 0.04))" }}>
        {/* the class's shared warm light, pooling up from the ground */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28"
          style={{ background: `radial-gradient(60% 100% at 50% 125%, color-mix(in srgb, var(--color-lantern) ${Math.round(glow * 100)}%, transparent), transparent 70%)` }}
        />
        {/* fireflies the class has caught, drifting over the gathering */}
        {!calm &&
          awake > 0 &&
          FIREFLIES.map((f, i) => (
            <motion.span
              key={i}
              aria-hidden="true"
              className="pointer-events-none absolute h-[3px] w-[3px] rounded-full bg-[var(--color-lantern)]"
              style={{ left: `${f.x}%`, top: `${f.y}%`, boxShadow: "0 0 5px 1px color-mix(in srgb, var(--color-lantern) 70%, transparent)" }}
              animate={{ x: [0, f.dx, 0], y: [0, f.dy, 0], opacity: [0, 0.9, 0] }}
              transition={{ duration: f.dur, delay: f.delay, repeat: Infinity, ease: "easeInOut" }}
            />
          ))}
        <div className="relative flex flex-wrap items-end justify-center gap-x-0.5 gap-y-1" aria-hidden="true">
          {shown.map((light, i) => (
            <GloamDot key={i} light={light} i={i} calm={calm} />
          ))}
          {more > 0 && <span className="self-center pl-1 text-xs font-bold text-ink-dim">+{more}</span>}
        </div>
        <div aria-hidden="true" className="mt-0.5 h-px w-full bg-[var(--color-lantern)]/15" />
      </div>
      <p className="mt-1.5 text-sm text-ink-dim">{label}</p>
    </div>
  );
}

// fireflies drifting over the gathering — deterministic (no Math.random, which breaks SSR/resume)
const FIREFLIES = [
  { x: 14, y: 34, dx: 10, dy: -8, dur: 7, delay: 0 },
  { x: 40, y: 58, dx: -12, dy: 9, dur: 8, delay: 1.5 },
  { x: 66, y: 28, dx: 8, dy: 12, dur: 6.5, delay: 0.8 },
  { x: 82, y: 52, dx: -9, dy: -10, dur: 7.5, delay: 2.2 },
  { x: 54, y: 40, dx: 6, dy: -12, dur: 9, delay: 3 },
];

/** One classmate's painted Gloam, lit by its own teaching. */
function GloamDot({ light, i, calm }: { light: number; i: number; calm: boolean }) {
  const b = Math.min(1, light / 3);
  const lit = light > 0;
  const w = 40 + Math.round(b * 16);
  const h = Math.round(w * ASPECT);
  const flip = i % 2 === 0 ? -1 : 1; // alternate facing so a crowd of one creature reads as many
  return (
    <motion.div
      className="relative shrink-0"
      style={{ width: w, height: h }}
      animate={calm || !lit ? undefined : { y: [0, -3, 0] }}
      transition={calm || !lit ? undefined : { duration: 3.4 + (i % 4) * 0.5, delay: (i % 5) * 0.35, repeat: Infinity, ease: "easeInOut" }}
    >
      {lit && (
        <div
          className="pointer-events-none absolute left-1/2 -translate-x-1/2"
          style={{ top: "-10%", width: "95%", height: "36%", borderRadius: "9999px", background: `radial-gradient(circle, rgba(255,206,94,${0.35 + b * 0.3}) 0%, rgba(244,183,64,0.22) 42%, transparent 72%)`, filter: "blur(4px)" }}
        />
      )}
      <div
        className="relative h-full w-full bg-contain bg-bottom bg-no-repeat"
        style={{
          backgroundImage: `url(${VARIANTS[i % VARIANTS.length]})`,
          transform: `scaleX(${flip})`,
          opacity: lit ? 0.85 + b * 0.15 : 0.4,
          filter: lit ? "none" : "grayscale(0.7) brightness(0.6)",
        }}
      />
    </motion.div>
  );
}
