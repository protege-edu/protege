"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { useCalmMotion } from "@/lib/useCalmMotion";
import { Sheet } from "@/components/ui/Sheet";
import { Lantern } from "./Lantern";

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

