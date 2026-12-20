"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { useCalmMotion } from "@/lib/useCalmMotion";
import { Sheet } from "@/components/ui/Sheet";

/**
 * The lantern-keeper's desk at dusk — the teacher's greeting.
 *
 * Every other classroom tool drops you straight into a table. Protégé greets you: a painted panel,
 * a warm line about what's happening in your classes right now, and Gloam's lantern on its curly
 * stalk — UNLIT until your students start teaching, then a steady gold flame (gold only ever means
 * understanding, so the lantern lights as the class brings Gloam to life). Calm, never a dashboard.
 */
export function DeskHeader({ name, classes, students, lessons }: { name?: string | null; classes: number; students: number; lessons: number }) {
  const calm = useCalmMotion();
  // the teacher home only ever mounts in the browser (behind the auth gate, the server renders nothing here),
  // so reading the clock in a lazy initializer is safe — no hydration mismatch, and no setState in an effect
  const [greeting] = useState(() => {
    const h = new Date().getHours();
    return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  });

  const lit = students > 0;
  // first name only, with any trailing punctuation dropped so "Mr. Chen" greets as "Mr", never "Mr.."
  const firstName = ((name ?? "").trim().split(/\s+/)[0] || "").replace(/[.,]+$/, "");

  // one honest, adaptive line — only ever real counts, never a fabricated stat
  let pulse: string;
  if (classes === 0) pulse = "Your desk is ready. Add a class, and give Gloam its first lesson from your notes.";
  else if (students === 0) pulse = `${countWord(classes, "class", "classes")} set up. Show your class the code, and watch your students arrive.`;
  else pulse = `${countWord(students, "student", "students")} teaching Gloam across ${countWord(classes, "class", "classes")}${lessons ? `, from ${countWord(lessons, "lesson", "lessons")}` : ""}.`;

  return (
    <motion.div
      initial={calm ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="mt-6"
    >
      <Sheet seed="desk-header" tone="day" radius={20} className="overflow-hidden">
        <div className="flex items-center gap-4 px-6 py-7 sm:px-8 sm:py-8">
          <div className="min-w-0 flex-1">
            <h1 className="font-[family-name:var(--font-fraunces)] text-2xl leading-tight font-semibold tracking-tight text-ink sm:text-3xl">
              {greeting}
              {firstName ? <>, {firstName}</> : ""}.
            </h1>
            <p className="mt-2 max-w-[54ch] text-md leading-relaxed text-ink-dim">{pulse}</p>
          </div>
          <Lantern lit={lit} calm={calm} />
        </div>
      </Sheet>
    </motion.div>
  );
}

function countWord(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Gloam's lantern on its curly stalk, drawn by hand. Unlit (a bare ember) until the class teaches; then a breathing gold flame. */
function Lantern({ lit, calm }: { lit: boolean; calm: boolean }) {
  return (
    <svg viewBox="0 0 120 160" width="138" height="184" aria-hidden="true" className="hidden shrink-0 sm:block" style={{ overflow: "visible" }}>
      <defs>
        <radialGradient id="desk-lantern-glow" cx="0.5" cy="0.5" r="0.5">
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
          fill="url(#desk-lantern-glow)"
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
