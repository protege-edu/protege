"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { GloamBox } from "@/components/game/Stage";
import { speciesById } from "@/lib/moth/catalog";
import { deviceBudget } from "@/lib/perf/device";
import { useCalmMotion } from "@/lib/useCalmMotion";
import { MothArt } from "./MothArt";

/**
 * The moths this lesson's teaching has drawn in: each one flies up from Gloam to its lantern and PERCHES there,
 * fluttering, for the rest of the lesson (this is per-session, so they don't carry to the next lesson — the
 * permanent collection lives on the board on /me). A new catch flies in with a brief name; the rest stay put.
 *
 * Positioned in the same px space as the rival/jar (gloamBox). The lantern offsets are tuned for the senior rig
 * and may want a small in-app nudge for other skins.
 */
export function LanternMoths({ moths, gloam, lowercase }: { moths: { species: string; seed: number }[]; gloam: GloamBox | null; lowercase: boolean }) {
  const calm = useCalmMotion();
  const [label, setLabel] = useState<string | null>(null);
  // how many moths may flutter at once on THIS device (the rest perch still) — so a cheap Chromebook stays smooth
  const [animated, setAnimated] = useState(8);
  const seen = useRef(0);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time client read of this device's animation budget
  useEffect(() => setAnimated(deviceBudget().animated), []);
  // which moths have finished flying in and settled at the lantern. New ones beat their wings hard in flight
  // (moth-fly); settled ones keep a gentle wing-beat at the perch (moth-flutter) for the rest of the lesson.
  const [settled, setSettled] = useState(moths.length);
  useEffect(() => {
    if (moths.length > settled) {
      const n = moths.length;
      const t = setTimeout(() => setSettled(n), calm ? 300 : 4300);
      return () => clearTimeout(t);
    }
  }, [moths.length, settled, calm]);
  useEffect(() => {
    if (moths.length > seen.current) {
      seen.current = moths.length;
      const sp = speciesById(moths[moths.length - 1].species);
      const name = sp ? (lowercase ? sp.name : sp.name.charAt(0).toUpperCase() + sp.name.slice(1)) : null;
      // the name lands WITH the moth (after its flight), not the instant it's earned
      const show = setTimeout(() => setLabel(name), calm ? 150 : 3900);
      const hide = setTimeout(() => setLabel(null), calm ? 2200 : 6600);
      return () => {
        clearTimeout(show);
        clearTimeout(hide);
      };
    }
  }, [moths, lowercase, calm]);

  if (!gloam || !moths.length) return null;
  const size = Math.max(24, Math.min(46, Math.round(gloam.w * 0.2)));
  // the lantern hangs just off Gloam's centre, near the top (senior rig); moths gather at its light, biased above it
  const lx = gloam.cx - 0.18 * gloam.w;
  const ly = gloam.top + 0.06 * gloam.h;

  return (
    <div className="pointer-events-none absolute inset-0 z-[11] overflow-hidden" aria-hidden>
      {moths.map((m, i) => {
        const ang = i * 2.39996; // golden angle: a calm, non-overlapping perch scatter
        const rad = size * (0.45 + 0.1 * i);
        const px = Math.round(lx + Math.cos(ang) * rad - size / 2);
        const py = Math.round(ly + Math.sin(ang) * rad * 0.6 - rad * 0.5 - size / 2);
        // it enters from the distant night, high and off to one side — not from Gloam
        const side = i % 2 === 0 ? -1 : 1;
        const entryX = gloam.cx + side * gloam.stageW * (0.3 + (i % 3) * 0.09);
        const entryY = gloam.stageH * (0.02 + (i % 3) * 0.04);
        const fromX = Math.round(entryX - size / 2) - px;
        const fromY = Math.round(entryY) - py;
        // a fluttering flight in, settling after the lantern's moment (the delay). `settled` (state) is safe to
        // read in render; it lags behind moths.length while a new batch is still flying in.
        const isNew = i >= settled;
        const delay = calm ? 0 : isNew ? 1.6 + (i - settled) * 0.9 : 0;
        // Once a moth has SETTLED it must never re-run its flight: its animate target is a fixed perch (x:0,y:0),
        // so when Gloam shifts and the perch (left/top) recomputes, the moth just glides to the new spot (the CSS
        // transition on left/top) and keeps fluttering — it does not fly in from the night again. Only a NEW moth
        // (i >= settled) plays the fly-in, and that path is a smooth decelerating arc (ease-out), not hard segments.
        return (
          <motion.div
            key={`${i}:${m.species}:${m.seed}`}
            className="absolute"
            style={{ left: px, top: py, width: size, height: size, transition: calm ? undefined : "left 0.7s cubic-bezier(0.22,1,0.36,1), top 0.7s cubic-bezier(0.22,1,0.36,1)", willChange: calm ? undefined : "transform" }}
            initial={calm ? { opacity: 0 } : { opacity: 0, x: fromX, y: fromY, scale: 0.42 }}
            animate={calm || !isNew ? { opacity: 1, x: 0, y: 0, scale: 1 } : { opacity: 1, x: 0, y: 0, scale: 1 }}
            transition={
              calm
                ? { duration: 0.2, delay }
                : isNew
                  ? // one slow, STEADY glide from the night to the lantern (near-constant speed, no segments), while
                    // the wings flap the whole way. It grows a touch as it nears, and only eases at the very end to settle.
                    { duration: 3.8, delay, ease: [0.35, 0.05, 0.25, 1], opacity: { duration: 1.1, delay }, scale: { duration: 3.8, delay, ease: "easeIn" } }
                  : { duration: 0.45, ease: [0.22, 1, 0.36, 1] }
            }
          >
            <MothArt species={m.species} seed={m.seed} size={size} fast={!calm && i >= settled} flutter={(calm || i < settled) && i >= moths.length - animated} />
          </motion.div>
        );
      })}
      {label && (
        <motion.div className="absolute text-center" style={{ left: Math.round(lx - 64), top: Math.round(ly - size - 22), width: 128 }} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}>
          <span className="inline-block rounded-full bg-panel/90 px-2.5 py-0.5 text-xs font-bold text-ink shadow-[0_4px_14px_rgb(0_0_0/0.4)]">{label}</span>
        </motion.div>
      )}
    </div>
  );
}
