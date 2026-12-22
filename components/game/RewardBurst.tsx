"use client";

import { useEffect, useMemo, useRef } from "react";
import { motion } from "motion/react";
import type { Reward } from "@/lib/teacher/rewards";
import { InkButton } from "@/components/ui/InkButton";
import { chime, levelUp } from "@/lib/sound";
import { useCalmMotion } from "@/lib/useCalmMotion";

/**
 * THE "YOU EARNED IT" SCREEN (coding-centre — see CODING-CENTRE.md "BUILD 3"). When a ninja GENUINELY finishes a
 * coding check-in at a centre with rewards ON, this big, loud, warm celebration lands — large enough for a sensei
 * to read from across the room. PREMIUM (Ori / Gris joy), never a babyish cartoon: a soft warm-coral bloom, motes
 * rising like embers, big Fraunces numerals. PRESENTATIONAL ONLY — it reacts to the ending phase, it never touches
 * the teach-loop state machine. The reward NAME + AMOUNT are whatever the director typed; nothing is hardcoded.
 */
const CORAL = "#e07a62";
const WARM = "#f2a98f";

export function RewardBurst({ reward, onClose }: { reward: Reward; onClose: () => void }) {
  const calm = useCalmMotion();
  const played = useRef(false);
  // a satisfying earned-it sound, once (the warm level-up fanfare + a bright chime on top)
  useEffect(() => {
    if (played.current) return;
    played.current = true;
    levelUp();
    const t = setTimeout(() => chime(true), 220);
    return () => clearTimeout(t);
  }, []);

  // a ring of rising embers — deterministic so it doesn't reshuffle on re-render
  const motes = useMemo(
    () => Array.from({ length: 22 }, (_, i) => ({ x: (i * 97) % 100, delay: (i % 11) * 0.12, dur: 2.4 + ((i * 7) % 10) * 0.18, size: 3 + ((i * 5) % 4) })),
    [],
  );

  return (
    <motion.div
      role="dialog"
      aria-label={`You earned ${reward.amount} ${reward.name}`}
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center overflow-hidden px-6 text-center"
      style={{ background: "radial-gradient(130% 90% at 50% 40%, rgba(31,16,12,0.78) 0%, rgba(6,11,9,0.94) 70%)" }}
      initial={calm ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.45 }}
    >
      {/* warm bloom behind the words */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-[80vmin] w-[80vmin] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{ background: `radial-gradient(circle, ${CORAL}33 0%, ${CORAL}14 38%, transparent 68%)` }}
        initial={calm ? false : { scale: 0.4, opacity: 0 }}
        animate={{ scale: [0.4, 1.15, 1], opacity: [0, 1, 0.85] }}
        transition={{ duration: 1.1, ease: "easeOut" }}
      />

      {/* rising embers */}
      {!calm &&
        motes.map((m, i) => (
          <motion.span
            key={i}
            aria-hidden
            className="pointer-events-none absolute bottom-0 rounded-full"
            style={{ left: `${m.x}%`, width: m.size, height: m.size, background: WARM, boxShadow: `0 0 8px ${CORAL}` }}
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: "-85vh", opacity: [0, 1, 0] }}
            transition={{ duration: m.dur, delay: m.delay, repeat: Infinity, ease: "easeOut" }}
          />
        ))}

      <motion.p
        className="relative voice text-[1.1rem] tracking-[0.3em] uppercase"
        style={{ color: WARM, ["--voice-weight" as string]: 700 }}
        initial={calm ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, duration: 0.5 }}
      >
        You earned it
      </motion.p>

      <motion.div
        className="relative mt-3 flex items-baseline justify-center gap-4"
        initial={calm ? false : { scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.3, type: "spring", stiffness: 240, damping: 16 }}
      >
        <span className="font-[family-name:var(--font-fraunces)] font-semibold leading-none tabular-nums" style={{ color: "#fff", fontSize: "min(32vw, 16rem)", textShadow: `0 0 50px ${CORAL}aa` }}>
          {reward.amount}
        </span>
      </motion.div>

      <motion.p
        className="relative mt-1 font-[family-name:var(--font-fraunces)] font-semibold"
        style={{ color: CORAL, fontSize: "min(10vw, 3.4rem)" }}
        initial={calm ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5, duration: 0.5 }}
      >
        {reward.name}
      </motion.p>

      <motion.p
        className="relative mt-6 max-w-[34ch] text-[1.05rem] leading-relaxed text-ink-dim"
        initial={calm ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7, duration: 0.6 }}
      >
        You taught Gloam the whole idea. Show your sensei — this one&rsquo;s yours.
      </motion.p>

      <motion.div
        className="relative mt-9"
        initial={calm ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.9, duration: 0.5 }}
      >
        <InkButton size="lg" onClick={onClose} autoFocus>
          Nice
        </InkButton>
      </motion.div>
    </motion.div>
  );
}
