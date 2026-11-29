"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { GloamBox } from "@/components/game/Stage";
import { speciesById } from "@/lib/moth/catalog";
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
  const seen = useRef(0);
  useEffect(() => {
    if (moths.length > seen.current) {
      seen.current = moths.length;
      const sp = speciesById(moths[moths.length - 1].species);
      setLabel(sp ? (lowercase ? sp.name : sp.name.charAt(0).toUpperCase() + sp.name.slice(1)) : null);
      const t = setTimeout(() => setLabel(null), 2800);
      return () => clearTimeout(t);
    }
  }, [moths, lowercase]);

  if (!gloam || !moths.length) return null;
  const size = Math.max(24, Math.min(46, Math.round(gloam.w * 0.2)));
  // the lantern hangs just off Gloam's centre, near the top (senior rig); moths gather at its light, biased above it
  const lx = gloam.cx - 0.18 * gloam.w;
  const ly = gloam.top + 0.06 * gloam.h;

  return (
    <div className="pointer-events-none absolute inset-0 z-[11] overflow-hidden" aria-hidden>
      {moths.map((m, i) => {
        const ang = i * 2.39996; // golden angle: a calm, non-overlapping scatter
        const rad = size * (0.45 + 0.1 * i);
        const px = Math.round(lx + Math.cos(ang) * rad - size / 2);
        const py = Math.round(ly + Math.sin(ang) * rad * 0.6 - rad * 0.5 - size / 2);
        const fromX = Math.round(gloam.cx - size / 2) - px; // enters from near Gloam, arcs up to the perch
        const fromY = Math.round(gloam.top + gloam.h * 0.7) - py;
        return (
          <motion.div
            key={`${i}:${m.species}:${m.seed}`}
            className="absolute"
            style={{ left: px, top: py, width: size, height: size }}
            initial={calm ? { opacity: 0 } : { opacity: 0, x: fromX, y: fromY, scale: 0.6 }}
            animate={calm ? { opacity: 1, x: 0, y: 0 } : { opacity: 1, x: [fromX, fromX * 0.35, 0], y: [fromY, -12, 0], scale: [0.6, 1.08, 1] }}
            transition={calm ? { duration: 0.2 } : { duration: 1.7, ease: "easeOut", times: [0, 0.65, 1] }}
          >
            <MothArt species={m.species} seed={m.seed} size={size} flutter />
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
