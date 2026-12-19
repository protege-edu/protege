"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { AgeStyle } from "@/lib/age-styles";
import { classQuest } from "@/lib/class/chapters";
import { useAccess } from "@/lib/access/store";
import { levelUp as fanfare } from "@/lib/sound";

/**
 * The shared class valley as a story the class writes together: a trail of lantern-chapters the class lights
 * as its combined teaching grows. Lit chapters glow gold; the one in progress fills toward the next; the rest
 * wait in the dark. One-time, per-device: when the class crosses into a new chapter since this student last
 * looked, Gloam says so (a celebration, never a nag). Everything here is counts only — never a nickname.
 */
export function ClassQuest({ style, ideas, lit, classmates, mostTaught, calm }: { style: AgeStyle; ideas: number; lit: number; classmates: number; mostTaught: { name: string; classmates: number } | null; calm: boolean }) {
  const t = style.copy.home;
  const quest = classQuest(ideas);
  const names = t.classChapters;
  const current = quest.current;
  const sound = useAccess(style).sound;

  // celebrate only a chapter the class has newly crossed since this student last looked (per device, no nagging)
  const [celebrate, setCelebrate] = useState<string | null>(null);
  /* eslint-disable react-hooks/set-state-in-effect -- one-time client read of the last-seen chapter from localStorage */
  useEffect(() => {
    const key = "protege.class.chapter";
    const seen = Number(localStorage.getItem(key) ?? "-1");
    if (current > seen) {
      if (seen >= 0 && current >= 0) {
        setCelebrate(names[current] ?? null);
        if (sound) fanfare();
      }
      localStorage.setItem(key, String(current));
    }
  }, [current, names, sound]);
  /* eslint-enable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!celebrate) return;
    const id = setTimeout(() => setCelebrate(null), 7000);
    return () => clearTimeout(id);
  }, [celebrate]);

  return (
    <section aria-labelledby="class-quest-title" className="mt-6 max-w-[46ch]">
      <h2 id="class-quest-title" className="text-md font-bold text-ink">
        {t.classQuestTitle}
      </h2>

      <ol className="mt-3">
        {quest.chapters.map((c, i) => {
          const name = names[i] ?? `${i + 1}`;
          const inProgress = i === quest.next;
          const isLast = i === quest.chapters.length - 1;
          // the connector below this node is lit for the stretch the class has already travelled
          const trailLit = c.lit;
          return (
            <li key={i} className="flex items-stretch gap-3">
              {/* the trail rail: a lantern node + the path down to the next */}
              <div className="flex w-5 flex-col items-center">
                <ChapterNode lit={c.lit} current={inProgress} calm={calm} />
                {!isLast && <span className="w-[2px] flex-1 rounded-full" style={{ background: trailLit ? "var(--color-lantern)" : "var(--t-line)", opacity: trailLit ? 0.6 : 1, minHeight: 14 }} />}
              </div>
              <div className={isLast ? "pb-0.5" : "pb-3"}>
                <p className={`text-sm leading-tight ${c.lit ? "font-bold text-ink" : inProgress ? "text-ink" : "text-ink-dim/45"}`}>{name}</p>
                {inProgress && (
                  <span className="mt-1.5 flex items-center gap-2">
                    <span className="h-[4px] w-24 overflow-hidden rounded-full bg-[var(--t-line)]">
                      <motion.span
                        className="block h-full rounded-full bg-[var(--color-lantern)]"
                        initial={calm ? false : { width: 0 }}
                        animate={{ width: `${Math.round(quest.frac * 100)}%` }}
                        transition={{ duration: calm ? 0 : 0.9, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </span>
                    <span className="text-xs text-ink-dim tabular-nums">{quest.toNext} to go</span>
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {classmates >= 2 && (
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-dim">
          <ClassLanterns lit={lit} total={classmates} />
          <span>{t.classValley(lit)}</span>
        </p>
      )}

      {/* the idea the class has taught Gloam the most — a shared bright spot, celebratory, never a ranking (names + counts only) */}
      {mostTaught && (
        <p className="mt-2 text-sm text-ink [font-family:var(--font-voice)]">
          <span aria-hidden className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ background: "var(--color-lantern)", boxShadow: "0 0 7px var(--color-lantern)" }} />
          {t.brightestIdea(mostTaught.name, mostTaught.classmates)}
        </p>
      )}

      <AnimatePresence>
        {celebrate && (
          <motion.p
            role="status"
            initial={calm ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-3 rounded-md border border-[var(--color-lantern)]/40 bg-[var(--color-lantern)]/10 px-3 py-2 text-sm text-ink"
          >
            {t.classChapterUnlocked(celebrate)}
          </motion.p>
        )}
      </AnimatePresence>
    </section>
  );
}

/** A chapter's lantern on the trail: a warm glow once the class has lit it; a waiting outline while it's the
 *  one in progress; dark stone before that. Gold only ever means light the class has earned by teaching. */
function ChapterNode({ lit, current, calm }: { lit: boolean; current: boolean; calm: boolean }) {
  const node = (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" className="shrink-0">
      <circle cx="10" cy="10" r="7" fill={lit ? "var(--color-lantern)" : "none"} stroke={lit ? "var(--color-lantern)" : current ? "var(--color-lantern)" : "var(--t-line)"} strokeWidth={current && !lit ? 2 : 1.4} opacity={lit ? 1 : current ? 0.9 : 0.5} />
      {lit && <circle cx="10" cy="10" r="3" fill="#fff6dd" />}
    </svg>
  );
  if (current && !lit && !calm) {
    return (
      <motion.span animate={{ opacity: [1, 0.5, 1], scale: [1, 1.12, 1] }} transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }} style={{ filter: "drop-shadow(0 0 6px var(--color-lantern))" }}>
        {node}
      </motion.span>
    );
  }
  return <span style={lit ? { filter: "drop-shadow(0 0 6px var(--color-lantern))" } : undefined}>{node}</span>;
}

/** One small lantern per classmate, lit for those who've taught Gloam at least one idea. Counts only — no names. */
function ClassLanterns({ lit, total }: { lit: number; total: number }) {
  const n = Math.min(total, 24);
  const litShown = Math.min(lit, n);
  return (
    <span className="inline-flex items-end gap-[3px]" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <svg key={i} viewBox="0 0 7 11" width="6" height="10">
          {i < litShown && <path d="M3.5 0.6 C 5.2 2.8 5.3 4 4.8 5 C 4.3 5.7 2.7 5.7 2.2 5 C 1.7 4 1.8 2.8 3.5 0.6 Z" fill="var(--color-lantern)" />}
          <rect x="2.1" y="5.4" width="2.8" height="5" rx="0.9" fill={i < litShown ? "#efe4c8" : "var(--t-line)"} />
        </svg>
      ))}
    </span>
  );
}
