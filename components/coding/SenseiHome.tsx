"use client";

import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { CodingSky } from "./CodingSky";
import { Wordmark } from "@/components/ui/Logo";
import { InkButton } from "@/components/ui/InkButton";
import { Sheet } from "@/components/ui/Sheet";

/**
 * SENSEI TRAINING MODE (coding-centre spine — point 7 of the definitive build spec, see CLAUDE.md).
 * Teen staff are new to running Protégé. Here they (a) PRACTISE explaining each coding idea to Gloam
 * themselves — the same teach loop a ninja gets, so they feel it before their shift — and (b) learn the
 * dead-simple routine for running a ninja's check-in. Reuses the whole existing teach loop; no new engine.
 *
 * VISUAL: the shared CodingSky + the senior night-valley palette — MOONMIST ink, WARM CORAL accent (never
 * gold, gold means understanding only). A clean, restrained menu; the immersion happens inside each lesson.
 */
const CORAL = "#e07a62";
const INK = "#d3ddd6";
const DIM = "#8a9b91";

export function SenseiHome({ lessons }: { lessons: { id: string; title: string }[] }) {
  const router = useRouter();
  const go = (href: string) => () => router.push(href);
  const steps = [
    { n: "1", t: "A ninja finishes a level", d: "On their own platform (MakeCode, Scratch). Then they come to the check-in screen on any dojo laptop." },
    { n: "2", t: "They teach Gloam, about a minute", d: "Gloam is confused and asks about that level's idea. The ninja explains it in their own words — that's the whole point." },
    { n: "3", t: "Their level moves up on its own", d: "Next time they check in, it's the next level. If it's wrong, tap \"Sensei: fix the level\" and pick the right one. That's it." },
  ];
  return (
    <main className="relative min-h-dvh overflow-hidden" style={{ color: INK, fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}>
      <CodingSky />

      <div className="relative z-10 mx-auto w-full max-w-[920px] px-6 py-9 sm:px-10 sm:py-12">
        <header className="flex items-center justify-between">
          <Wordmark tone="dark" className="text-[1.5rem]" />
          <button type="button" onClick={go("/coding")} className="text-[13px] font-semibold underline-offset-4 transition-colors hover:underline" style={{ color: DIM }}>
            the lessons
          </button>
        </header>

        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: "easeOut" }} className="mt-16 sm:mt-20">
          <h1 className="voice text-[2.3rem] leading-[1.06] sm:text-[3.1rem]" style={{ ["--casual" as string]: 1, ["--voice-weight" as string]: 800, ["--slant" as string]: -3, color: INK }}>
            <span className="block">before your shift,</span>
            <span className="block">
              sensei — <span style={{ color: CORAL }}>teach it yourself.</span>
            </span>
          </h1>
          <p className="mt-6 max-w-[56ch] text-[1.05rem] leading-relaxed sm:text-lg" style={{ color: DIM }}>
            You guide ninjas best when you&apos;ve felt it. Pick an idea and teach it to Gloam — the exact thing a ninja does. You&apos;ll know in a minute whether you can explain it cold. (This is practice: nothing is saved, no one sees it.)
          </p>
        </motion.section>

        <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.1, ease: "easeOut" }} className="mt-14">
          <Sheet tone="night" radius={22} seed="practise" className="w-full" bodyClassName="p-5 sm:p-7">
            <h2 className="font-[family-name:var(--font-fraunces)] text-xl font-semibold" style={{ color: INK }}>
              Practise an idea
            </h2>
            <div className="mt-4 grid gap-1.5 sm:grid-cols-2">
              {lessons.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={go(`/practice?lesson=${encodeURIComponent(l.id)}`)}
                  className="group flex items-center gap-3.5 rounded-xl px-3.5 py-3 text-left transition-colors duration-200 hover:bg-[rgba(224,122,98,0.08)]"
                >
                  <span className="flex-1">
                    <span className="block text-[1.02rem] leading-snug font-semibold" style={{ color: INK }}>
                      {l.title}
                    </span>
                    <span className="text-[13px]" style={{ color: DIM }}>
                      practise teaching it
                    </span>
                  </span>
                  <span aria-hidden className="opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-100" style={{ color: CORAL }}>
                    →
                  </span>
                </button>
              ))}
            </div>
          </Sheet>
        </motion.section>

        <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.15, ease: "easeOut" }} className="mt-14">
          <Sheet tone="night" radius={22} seed="checkin" className="w-full" bodyClassName="p-5 sm:p-7">
            <h2 className="font-[family-name:var(--font-fraunces)] text-xl font-semibold" style={{ color: INK }}>
              Running a check-in
            </h2>
            <ol className="mt-5 space-y-5">
              {steps.map((s) => (
                <li key={s.n}>
                  {/* number + heading share a baseline; the description lines up under the heading (ml = number col + gap) */}
                  <div className="flex items-baseline gap-3">
                    <span className="w-6 shrink-0 text-right font-[family-name:var(--font-fraunces)] text-2xl font-semibold tabular-nums" style={{ color: CORAL, opacity: 0.85 }}>
                      {s.n}
                    </span>
                    <span className="font-[family-name:var(--font-fraunces)] text-lg font-semibold" style={{ color: INK }}>
                      {s.t}
                    </span>
                  </div>
                  <p className="mt-1 ml-9 text-[15px] leading-relaxed" style={{ color: DIM }}>
                    {s.d}
                  </p>
                </li>
              ))}
            </ol>
          </Sheet>
        </motion.section>

        <div className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-3">
          <InkButton size="lg" onClick={go("/coding/ninja")}>
            Open a ninja check-in
          </InkButton>
          <span className="max-w-[38ch] text-[13px] leading-relaxed" style={{ color: DIM }}>
            Takes about a minute per ninja. No grading, no setup — the lessons are built in.
          </span>
        </div>
      </div>
    </main>
  );
}
