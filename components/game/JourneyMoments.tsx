"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { keepsakeSvg } from "@/lib/keepsake/art";
import type { AgeStyle } from "@/lib/age-styles";
import { useCalmMotion } from "@/lib/useCalmMotion";
import type { GloamBox } from "./Stage";

/**
 * THE MOAT, made visible. When Gloam brings back an idea this SAME student taught it in an EARLIER lesson,
 * that student's actual brass charm rises from the lantern and glows, with the idea's name — undeniable,
 * personal proof that the relationship is real and remembered. Gloam's own words carry the "you taught me
 * that"; this is the keepsake lighting up to match. Clears itself.
 */
export function RecallCharm({ recalled, lowercase }: { recalled: { concept: string; seed: number; key: number } | null; lowercase: boolean }) {
  const calm = useCalmMotion();
  return (
    <AnimatePresence>
      {recalled && recalled.seed > 0 && (
        <motion.div
          key={recalled.key}
          data-recall-charm
          aria-hidden="true"
          // z-40: above the eureka cinematic's dim (z-30), so it rises WITH Gloam's spoken callback, not behind it.
          // Fixed upper-left stage zone (no dependency on Gloam's box, which nulls during the cinematic) — clear of
          // the eureka bloom (centre) and the dialogue panel (right), so it's always legible.
          className="pointer-events-none absolute z-40 flex flex-col items-center"
          style={{ left: "16%", top: "19%", x: "-50%" }}
          initial={calm ? { opacity: 0 } : { opacity: 0, y: 30, scale: 0.5 }}
          animate={{ opacity: 1, y: calm ? 0 : -16, scale: 1 }}
          exit={{ opacity: 0, y: -40, transition: { duration: 0.7, ease: "easeIn" } }}
          transition={{ type: "spring", stiffness: 190, damping: 17 }}
        >
          {/* a lantern-lit brass medallion, glowing warm so the memory clearly reads against the dark night valley */}
          <span className="relative grid h-[64px] w-[64px] place-items-center rounded-full bg-[radial-gradient(circle_at_50%_40%,rgb(214_156_78),rgb(120_72_30))] shadow-[0_0_34px_16px_rgb(244_183_64/0.7),inset_0_0_0_2px_rgb(255_227_160/0.9)]">
            <span className="block drop-shadow-[0_1px_2px_rgb(60_30_8/0.7)]" dangerouslySetInnerHTML={{ __html: keepsakeSvg(recalled.seed, "clear", 44) }} />
          </span>
          <span className="voice mt-1 max-w-[16ch] truncate rounded-full bg-[rgb(var(--t-scrim)/0.72)] px-2.5 py-0.5 text-center text-xs font-bold text-lantern [text-shadow:0_1px_8px_rgb(0_0_0/0.75)]">
            {lowercase ? recalled.concept.toLowerCase() : recalled.concept}
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** What Gloam mutters while it walks to the next checkpoint (hand-written, from the world) */
export function TravelQuip({ text, gloam, ceiling = 70 }: { text: string | null; gloam: GloamBox | null; ceiling?: number }) {
  const calm = useCalmMotion();
  // its own height, so a long line (or bigger text) never climbs above `ceiling` (a header, the top bar)
  const [h, setH] = useState(0);
  const measure = useCallback((el: HTMLParagraphElement | null) => {
    if (el) setH(el.offsetHeight);
  }, []);
  return (
    // the old line fades out quickly while the new one waits a beat, so they never pile up
    <AnimatePresence>
      {text && gloam && (
        <motion.p
          key={text}
          aria-live="polite"
          data-near-gloam
          className="voice pointer-events-none absolute z-20 max-w-[30ch] -translate-x-1/2 text-center text-sm text-ink [text-shadow:0_1px_10px_rgb(var(--t-glow)/0.95)]"
          ref={measure}
          // sits clear ABOVE Gloam's head (the lantern pokes up, so give real room), growing upward; a soft tail
          // below ties it to Gloam so it reads as its words, not random floating text
          style={{ left: gloam.cx, top: Math.max(ceiling, gloam.top - 24 - h), ["--casual" as string]: 0.9, ["--slant" as string]: -6 }}
          initial={calm ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={calm ? undefined : { opacity: 0, y: -6, transition: { duration: 0.18 } }}
          transition={{ duration: 0.45, delay: calm ? 0 : 0.18 }}
        >
          {text}
          {/* the tail: a soft wisp drifting down toward Gloam, so the line clearly belongs to it */}
          <span aria-hidden className="absolute top-full left-1/2 mt-0.5 h-[18px] w-px -translate-x-1/2 bg-[linear-gradient(to_bottom,currentColor,transparent)] opacity-55" />
        </motion.p>
      )}
    </AnimatePresence>
  );
}

/**
 * A new chapter: Gloam reached the next shrine. The chapter number writes itself in,
 * then the story beat underneath, then it all drifts away. Choreographed, not a popup.
 */
export function ChapterCard({ style, chapter, total, beat, episode }: { style: AgeStyle; chapter: number | null; total: number; beat: string; episode?: { title: string; tease: string } }) {
  const calm = useCalmMotion();
  const lower = style.voice.lowercase;
  const tease = episode ? (lower ? episode.tease : episode.tease.charAt(0).toUpperCase() + episode.tease.slice(1)) : beat;
  return (
    <AnimatePresence>
      {chapter !== null && (
        <motion.div
          key={chapter}
          role="status"
          data-near-gloam
          className="pointer-events-none absolute inset-x-0 top-[6%] z-20 flex flex-col items-center px-6 text-center"
          initial={calm ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={calm ? undefined : { opacity: 0, transition: { duration: 1.2 } }}
        >
          {/* the gamey "CHAPTER N" eyebrow over a story episode title */}
          {episode && (
            <motion.p
              className="text-xs font-bold uppercase tracking-[0.34em] text-ink-dim [text-shadow:0_1px_10px_rgb(var(--t-glow)/0.9)]"
              initial={calm ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8 }}
            >
              {style.copy.chapter(chapter)}
              <span className="sr-only"> of {total}</span>
            </motion.p>
          )}
          <motion.p
            className={
              episode
                ? "title mt-1 text-3xl font-black text-ink [text-shadow:0_2px_22px_rgb(var(--t-glow)/0.95)] md:text-5xl"
                : "voice text-xl text-ink [text-shadow:0_2px_18px_rgb(var(--t-glow)/0.9)] md:text-2xl"
            }
            style={episode ? undefined : { ["--casual" as string]: 1, ["--voice-weight" as string]: 800 }}
            initial={calm ? false : { opacity: 0, letterSpacing: "0.3em", filter: "blur(6px)", scale: 0.96 }}
            animate={{ opacity: 1, letterSpacing: "0em", filter: "blur(0px)", scale: 1 }}
            transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
          >
            {episode ? episode.title : style.copy.chapter(chapter).toLowerCase()}
            {!episode && <span className="sr-only"> of {total}</span>}
          </motion.p>
          <motion.span
            aria-hidden="true"
            className="mt-3 block h-px bg-[var(--t-ink-dim)]"
            initial={calm ? false : { width: 0 }}
            animate={{ width: episode ? 160 : 120 }}
            transition={{ delay: 0.5, duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
          />
          {/* a story-episode is a clean "CHAPTER N · Title" flash ABOVE Gloam; the tease used to sit right where
              Gloam's speech bubble appears, so it read as clutter — only show that line on a plain story beat */}
          {!episode && (
            <motion.p
              className="voice mt-3 max-w-[40ch] text-md text-ink-dim [text-shadow:0_1px_12px_rgb(var(--t-glow)/0.95)]"
              style={{ ["--casual" as string]: 0.6, ["--slant" as string]: -8, ["--voice-weight" as string]: 500 }}
              initial={calm ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.9, duration: 1 }}
            >
              {tease}
            </motion.p>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Gloam's lantern grew: everything this student has taught, across lessons, made it brighter */
export function LevelUpCard({ style, level, line, onDone }: { style: AgeStyle; level: number | null; line: string; onDone: () => void }) {
  const calm = useCalmMotion();
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  });
  // ONE dismiss timer per level-up, cleaned up on unmount/change — not re-armed on every animation-settle (which
  // could yank the pride card away early). ~4.7s so the student reads it (the enter spring is ~0.5s).
  useEffect(() => {
    if (level === null) return;
    const t = setTimeout(() => onDoneRef.current(), calm ? 2600 : 4700);
    return () => clearTimeout(t);
  }, [level, calm]);
  return (
    <AnimatePresence onExitComplete={() => undefined}>
      {level !== null && (
        <motion.div
          key={level}
          role="status"
          data-near-gloam
          className="absolute top-20 left-1/2 z-30 w-[min(380px,calc(100%-32px))] -translate-x-1/2"
          initial={calm ? false : { opacity: 0, y: -16, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={calm ? undefined : { opacity: 0, y: -10 }}
          transition={{ type: "spring", stiffness: 220, damping: 20 }}
        >
          <Sheet seed="level-up" className="px-5 py-4 text-center">
            <p className="text-xs font-bold text-[var(--color-lantern)]">{style.copy.levelUpTitle}</p>
            <p className="voice mt-1 text-lg text-ink" style={{ ["--casual" as string]: 1, ["--voice-weight" as string]: 800 }}>
              {style.copy.levelBadge(level)}
            </p>
            <p className="voice mt-1 text-sm text-ink-dim">{line}</p>
            {style.copy.trickLearned(level) && <p className="mt-2 border-t border-dashed border-line pt-2 text-xs text-ink">{style.copy.trickLearned(level)}</p>}
          </Sheet>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
