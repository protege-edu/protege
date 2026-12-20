"use client";

import { motion } from "motion/react";

/**
 * Gloam's lantern on its curly stalk, drawn by hand — the teacher side's one piece of the character.
 * Unlit (a bare ember) until the class is alive, then a breathing gold flame. Gold only ever means
 * understanding, so the lantern lights as the class brings Gloam to life. Shared by the home greeting
 * and the class dashboard. Reduced-motion safe (pass `calm`).
 */
export function Lantern({ lit, calm, size = 138 }: { lit: boolean; calm: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 120 160" width={size} height={size * (160 / 120)} aria-hidden="true" className="hidden shrink-0 sm:block" style={{ overflow: "visible" }}>
      <defs>
        <radialGradient id="teacher-lantern-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffd874" stopOpacity="0.9" />
          <stop offset="0.45" stopColor="#f4b740" stopOpacity="0.45" />
          <stop offset="1" stopColor="#f4b740" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* the warm pool of light the lantern casts (teal-free; this is the one honest gold) */}
      {lit && (
        <motion.circle
          cx="70"
          cy="52"
          r="54"
          fill="url(#teacher-lantern-glow)"
          animate={calm ? { opacity: 0.6 } : { opacity: [0.5, 0.72, 0.5], scale: [1, 1.06, 1] }}
          transition={calm ? undefined : { duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "70px 52px" }}
        />
      )}

      {/* the curly stalk, rising from the desk and curving to hold the lantern */}
      <path d="M40 156 C 36 124 60 110 52 86 C 47 70 66 64 70 74" fill="none" stroke="#1f4a42" strokeWidth="6" strokeLinecap="round" />
      <path d="M40 156 C 36 124 60 110 52 86 C 47 70 66 64 70 74" fill="none" stroke="#3a6a60" strokeWidth="2.4" strokeLinecap="round" />

      {/* the ring the lantern hangs from */}
      <circle cx="70" cy="28" r="6" fill="none" stroke="#1f4a42" strokeWidth="3.4" />
      <line x1="70" y1="34" x2="70" y2="40" stroke="#1f4a42" strokeWidth="3.4" strokeLinecap="round" />

      {/* the lantern pane: cut-paper teal, a glassy inner pane */}
      <path d="M53 42 Q 70 37 87 42 L 91 82 Q 70 89 49 82 Z" fill="#20433c" stroke="#16302a" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M58 47 Q 70 43 82 47 L 85 77 Q 70 82 55 77 Z" fill={lit ? "#432f12" : "#16302a"} stroke="none" />

      {/* the flame — the understanding — breathing when lit, a bare ember when not */}
      {lit ? (
        <motion.path
          d="M70 50 C 79 61 79 70 75 77 C 72 81 68 81 65 77 C 61 70 61 61 70 50 Z"
          fill="#ffce5e"
          stroke="#e09a24"
          strokeWidth="1.2"
          animate={calm ? { scaleY: 1, opacity: 1 } : { scaleY: [1, 1.14, 0.94, 1], opacity: [0.92, 1, 0.9, 0.92] }}
          transition={calm ? undefined : { duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "70px 79px" }}
        />
      ) : (
        <circle cx="70" cy="68" r="4" fill="#c8682a" />
      )}

      {/* the lantern cap */}
      <path d="M50 42 Q 70 32 90 42 Z" fill="#1f4a42" stroke="#16302a" strokeWidth="2.4" strokeLinejoin="round" />

      {/* the desk edge it rests on */}
      <path d="M6 156 Q 60 150 114 156" fill="none" stroke="#bfccc4" strokeWidth="3.4" strokeLinecap="round" />
    </svg>
  );
}
