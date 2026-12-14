"use client";

import { motion } from "motion/react";
import type { Card as CardT } from "@/lib/gloam-rpg/cards";

const DISPLAY = { fontFamily: "var(--font-title)" } as const;

/** One idea-card: the thing the student taught Gloam, as a playable card lit by its element. */
export function Card({ card, selected, dimmed, lock, onClick }: { card: CardT; selected?: boolean; dimmed?: boolean; lock?: "cd" | "breath"; onClick?: () => void }) {
  const c = card.rgb;
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={onClick ? { y: -10, scale: 1.04 } : undefined}
      whileTap={onClick ? { scale: 0.98 } : undefined}
      animate={{ y: selected ? -16 : 0, opacity: dimmed ? 0.4 : 1 }}
      transition={{ type: "spring", stiffness: 320, damping: 24 }}
      className="relative aspect-[3/4] w-[92px] shrink-0 overflow-hidden rounded-2xl border text-left [isolation:isolate] sm:w-[108px]"
      style={{
        borderColor: selected ? `rgb(${c})` : `rgb(${c} / 0.45)`,
        background: "#0c0a1a",
        boxShadow: selected ? `0 0 24px rgb(${c} / 0.55)` : `0 6px 18px rgb(0 0 0 / 0.4)`,
      }}
    >
      {/* GPU-painted nebula card face, recoloured to this idea's element — the deck is painted, not flat */}
      <div className="pointer-events-none absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url(/art/senior/longdream/card-face.webp)" }} />
      <div className="pointer-events-none absolute inset-0 mix-blend-color" style={{ background: `rgb(${c})`, opacity: 0.62 }} />
      <div className="pointer-events-none absolute inset-0" style={{ background: `linear-gradient(to top, #0b0916 4%, rgb(11 9 22 / 0.15) 48%, transparent 72%)` }} />
      {/* the element's light bleeding from the top */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-2/3" style={{ background: `radial-gradient(60% 70% at 50% 0%, rgb(${c} / 0.4), transparent 70%)` }} />
      {/* why it's locked, so the hand reads at a glance: resting (cooldown) vs out of breath */}
      {lock && (
        <div
          className="absolute right-1.5 top-1.5 rounded-full px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-wide"
          style={lock === "breath" ? { color: "rgb(150,205,214)", background: "rgb(150 205 214 / 0.16)" } : { color: "#b3a9d4", background: "rgb(255 255 255 / 0.08)" }}
        >
          {lock === "breath" ? "breath" : "resting"}
        </div>
      )}
      {/* power gem */}
      <div
        className="absolute left-2 top-2 grid h-7 w-7 place-items-center rounded-full text-[15px] font-bold text-[#0c0a1a]"
        style={{ background: `rgb(${c})`, boxShadow: `0 0 14px rgb(${c} / 0.7)`, ...DISPLAY }}
      >
        {card.power}
      </div>
      {/* the idea */}
      <div className="absolute inset-x-0 bottom-0 p-2">
        <div className="mb-1 text-[9px] uppercase tracking-wide" style={{ color: `rgb(${c})` }}>{card.element}</div>
        <div className="text-[12px] font-semibold leading-tight text-[#ece7f5] [text-shadow:0_1px_6px_rgba(0,0,0,0.9)]" style={DISPLAY}>{card.name}</div>
      </div>
    </motion.button>
  );
}
