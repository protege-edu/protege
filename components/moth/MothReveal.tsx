"use client";

import { motion } from "motion/react";
import { useEffect } from "react";
import { MothArt } from "./MothArt";
import { speciesById } from "@/lib/moth/catalog";
import { useCalmMotion } from "@/lib/useCalmMotion";

/**
 * "A moth came to the light." The mid-lesson reveal when teaching draws a moth in. Deliberately a quick, soft
 * moment near the top, NOT a full-screen cinematic — a catch happens often, so it delights without interrupting
 * the lesson (the real payoff is filling the board on /me). A rare or fabled catch gets a warm glow flourish.
 * Skippable (tap), auto-dismisses, and quiet under reduced motion.
 */
export function MothReveal({ moths, lowercase, onDone }: { moths: { species: string; seed: number }[]; lowercase: boolean; onDone: () => void }) {
  const calm = useCalmMotion();
  useEffect(() => {
    const t = setTimeout(onDone, calm ? 1800 : 4200);
    return () => clearTimeout(t);
  }, [onDone, calm]);

  const first = moths[0];
  const sp = speciesById(first.species);
  const special = sp?.rarity === "rare" || sp?.rarity === "fabled";
  const lead = special ? (lowercase ? "something rare came to the light" : "Something rare came to the light") : lowercase ? "a moth came to the light" : "A moth came to the light";

  return (
    <motion.div
      className="pointer-events-none fixed inset-x-0 top-4 z-40 flex justify-center px-4"
      initial={calm ? { opacity: 0 } : { opacity: 0, y: -22 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12, transition: { duration: 0.25 } }}
      transition={{ type: "spring", stiffness: 150, damping: 18 }}
    >
      <button
        type="button"
        onClick={onDone}
        className="pointer-events-auto flex items-center gap-3 rounded-full border border-line bg-panel py-2 pr-5 pl-3 shadow-[0_8px_24px_rgb(0_0_0/0.4)]"
      >
        <span
          className="relative grid size-12 place-items-center rounded-full"
          style={special ? { boxShadow: "0 0 18px 2px rgb(244 198 106 / 0.45)", background: "rgb(244 198 106 / 0.08)" } : undefined}
        >
          <MothArt species={first.species} seed={first.seed} size={48} flutter />
        </span>
        <span className="text-left">
          <span className="block text-xs text-ink-dim">{lead}</span>
          <span className="block text-sm font-bold text-ink">
            {sp?.name ?? "a moth"}
            {moths.length > 1 && <span className="text-ink-dim"> +{moths.length - 1}</span>}
          </span>
        </span>
      </button>
    </motion.div>
  );
}
