"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { hasCharm, arcadeLastConcept } from "@/lib/arcade/charms-client";

/**
 * The "Gloam's company" charm, in play: once a student has bought it with teaching-light, Gloam rides along in
 * the corner of any arcade game and cheers them on — by the actual idea they last taught it. Hand-written lines
 * only (never the AI): the arcade is pure fun, and this just threads the companion the kid is attached to
 * through it. Renders nothing unless the charm is owned AND there's a concept to name, so it never touches a
 * logged-out / free-play session.
 */
const cheersFor = (c: string): string[] => [
  `go — you taught me ${c}. now USE it.`,
  `i'm watching. don't embarrass ${c}.`,
  `you cracked ${c} for me. this is easier. probably.`,
  `do it for ${c}. i believe in ${c}. and you. mostly you.`,
  `whatever happens, you still taught me ${c}. (do good though.)`,
  `channel the ${c} energy. whatever that is.`,
  `${c} walked so this run could sprint. go.`,
  `if you lose, we never speak of ${c} again. no pressure.`,
];

export function GloamCheers() {
  const reduce = useReducedMotion();
  const [line, setLine] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const idx = useRef(0);

  useEffect(() => {
    if (!hasCharm("gloams-company")) return;
    const last = arcadeLastConcept();
    if (!last) return;
    const lines = cheersFor(last.toLowerCase());
    const ready = window.setTimeout(() => setShow(true), 0); // deferred out of the effect body (no cascading render)
    const pop = () => {
      idx.current = (idx.current + 1) % lines.length;
      setLine(lines[idx.current]);
      window.setTimeout(() => setLine(null), 3600);
    };
    const first = window.setTimeout(pop, 4500);
    const iv = window.setInterval(pop, reduce ? 48000 : 23000);
    return () => {
      window.clearTimeout(ready);
      window.clearTimeout(first);
      window.clearInterval(iv);
    };
  }, [reduce]);

  if (!show) return null;
  return (
    <div className="pointer-events-none absolute bottom-3 left-3 z-20 flex items-end gap-2" style={{ fontFamily: "var(--font-atkinson)" }}>
      <motion.div
        aria-hidden
        className="h-16 w-16 shrink-0 bg-contain bg-bottom bg-no-repeat drop-shadow-[0_2px_8px_rgba(0,0,0,0.55)]"
        style={{ backgroundImage: "url(/art/senior/gloam2-body.webp)" }}
        animate={reduce ? undefined : { y: [0, -3, 0] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
      />
      <AnimatePresence>
        {line && (
          <motion.div
            key={line}
            initial={reduce ? false : { opacity: 0, y: 6, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 24 }}
            className="mb-7 max-w-[220px] rounded-2xl rounded-bl-sm border border-white/10 bg-[#0c0e18]/90 px-3 py-2 text-[12px] leading-snug text-[#e8e4f0] backdrop-blur-sm"
          >
            {line}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
