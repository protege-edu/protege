"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { AgeStyle } from "@/lib/age-styles";
import { titleFor } from "@/lib/companion/titles";
import { useAccess } from "@/lib/access/store";
import { levelUp as fanfare } from "@/lib/sound";

/**
 * Your mark on Gloam: the title it has come to call you by, earned only by teaching. The "I made that" flex —
 * this is YOUR standing, not Gloam's level. When you climb to a new title, Gloam lets it slip, once (per device,
 * no nagging). Gold is reserved for understanding itself, so the title wears the voice font and plain ink — the
 * pride is in the words, not decoration.
 */
export function MarkOnGloam({ style, taught, calm, onOpen }: { style: AgeStyle; taught: number; calm: boolean; onOpen?: () => void }) {
  const t = style.copy.home;
  const title = titleFor(taught);
  const idx = title.index;
  const sound = useAccess(style).sound;

  const [celebrate, setCelebrate] = useState<string | null>(null);
  /* eslint-disable react-hooks/set-state-in-effect -- one-time client read of the last-seen title from localStorage */
  useEffect(() => {
    const key = "protege.gloam.title";
    const seen = Number(localStorage.getItem(key) ?? "-1");
    if (idx > seen) {
      if (seen >= 0 && idx >= 0) {
        setCelebrate(t.titles[idx] ?? null);
        if (sound) fanfare();
      }
      localStorage.setItem(key, String(idx));
    }
  }, [idx, t.titles, sound]);
  /* eslint-enable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!celebrate) return;
    const id = setTimeout(() => setCelebrate(null), 7000);
    return () => clearTimeout(id);
  }, [celebrate]);

  if (idx < 0) return null;
  const name = t.titles[idx] ?? "";

  const badge = (
    <>
      <p className="text-xs font-bold tracking-wide text-ink-dim">{t.titleIntro}</p>
      <motion.p
        key={name}
        initial={calm ? false : { opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        className="voice mt-0.5 max-w-[40ch] text-lg leading-tight font-bold text-ink"
        style={{ ["--casual" as string]: 0.4, ["--slant" as string]: -4 }}
      >
        {name}
      </motion.p>
    </>
  );

  return (
    <div className="mt-3">
      {onOpen ? (
        <button onClick={onOpen} className="group -mx-2 rounded-lg px-2 py-1 text-left transition hover:bg-[rgb(var(--t-line)/0.4)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--t-focus)]">
          {badge}
          <span className="mt-0.5 block text-xs text-ink-dim/70 transition group-hover:text-ink-dim">{t.mark.title.toLowerCase()} →</span>
        </button>
      ) : (
        badge
      )}
      <AnimatePresence>
        {celebrate && (
          <motion.p
            role="status"
            initial={calm ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-2 max-w-[44ch] rounded-md border border-dashed border-line px-3 py-2 text-sm text-ink"
          >
            {t.titleEarned(celebrate)}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
