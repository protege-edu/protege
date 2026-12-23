"use client";

import { AnimatePresence, motion, useAnimate } from "motion/react";
import { useLayoutEffect, useState } from "react";
import type { GloamBox } from "@/components/game/Stage";
import type { AgeStyle } from "@/lib/age-styles";
import { gameUi } from "@/lib/age-styles/game-ui";
import { useCalmMotion } from "@/lib/useCalmMotion";

/** Fireflies are moss-green, never gold: lantern gold only ever means understanding */
export const FIREFLY = "#d6ee8a";

/**
 * Gloam's jar of fireflies, in the top bar. Fireflies are caught by teaching well (lib/game/engine.ts),
 * and the ones just caught fly from Gloam's lantern into the jar. Your own jar: nobody else's count is
 * ever shown (the class only sees one total for everyone). Calm motion: the count just changes.
 */
export function Jar({ style, count, caught, gloam }: { style: AgeStyle; count: number; caught: { n: number; key: number } | null; gloam: GloamBox | null }) {
  const calm = useCalmMotion();
  const ui = gameUi(style.id, style.language);
  // glowing fireflies inside the glass, more as it fills (up to 8)
  const dots = Math.min(8, Math.ceil(count / 10));
  return (
    <span className="pointer-events-auto relative flex items-center gap-1.5" role="status" aria-label={ui.jar(count)}>
      {/* the GPU-painted glass jar; fireflies glow inside it (in front of the semi-transparent glass) */}
      <span className="relative inline-block h-[34px] w-auto" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/art/fx/jar.webp" alt="" draggable={false} className="block h-full w-auto select-none" />
        {Array.from({ length: dots }, (_, i) => (
          <span
            key={i}
            className="absolute rounded-full"
            style={{
              left: `${30 + ((i * 19) % 40)}%`,
              top: `${44 + ((i * 23) % 42)}%`,
              width: 2.6,
              height: 2.6,
              background: FIREFLY,
              boxShadow: `0 0 5px 1.5px ${FIREFLY}`,
              animation: calm ? undefined : `jar-fly ${2.2 + (i % 4) * 0.7}s ease-in-out ${i * 0.35}s infinite`,
            }}
          />
        ))}
      </span>
      <style>{`@keyframes jar-fly{0%,100%{transform:translate3d(0,0,0);opacity:.4}50%{transform:translate3d(${2}px,-4px,0);opacity:1}}`}</style>
      <motion.span key={count} className="text-sm font-bold tabular-nums text-ink" initial={calm ? false : { scale: 1.35 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 400, damping: 16 }}>
        {count}
      </motion.span>
      {/* the ones just caught, flying in from Gloam's lantern */}
      <AnimatePresence>
        {!calm && caught && gloam && <Flight key={caught.key} n={caught.n} from={{ x: gloam.cx - gloam.w * 0.2, y: gloam.top + gloam.h * 0.1 }} label={ui.caught(caught.n)} />}
      </AnimatePresence>
    </span>
  );
}

function Flight({ n, from, label }: { n: number; from: { x: number; y: number }; label: string }) {
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  // where Gloam's lantern was when they were caught (Gloam moving mid-flight doesn't restart them)
  const [start] = useState(from);
  const flies = Math.min(8, Math.max(2, Math.ceil(n / 3)));
  // measured, not guessed: each firefly starts at Gloam's lantern and lands in the jar
  useLayoutEffect(() => {
    const el = scope.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const dx = start.x - r.left;
    const dy = start.y - r.top;
    el.querySelectorAll<HTMLElement>("[data-fly]").forEach((fly, i) => {
      const side = i % 2 ? 1 : -1;
      void animate(fly, { x: [dx + side * i * 6, dx * 0.45 + side * 40, 0], y: [dy + ((i * 13) % 24), dy * 0.3 - 60, 0], opacity: [0, 1, 1, 0] }, { duration: 1.1 + i * 0.07, ease: "easeInOut", delay: i * 0.06 });
    });
  }, [animate, scope, start]);
  return (
    <span ref={scope} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2">
      {Array.from({ length: flies }, (_, i) => (
        <span key={i} data-fly className="absolute block size-2 rounded-full opacity-0" style={{ background: FIREFLY, boxShadow: `0 0 10px 3px ${FIREFLY}` }} />
      ))}
      <motion.span className="absolute -top-6 left-4 text-xs font-bold whitespace-nowrap" style={{ color: FIREFLY }} initial={{ opacity: 0, y: 4 }} animate={{ opacity: [0, 1, 1, 0], y: -6 }} transition={{ duration: 1.6, delay: 0.9 }}>
        {label}
      </motion.span>
    </span>
  );
}
