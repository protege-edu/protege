"use client";

import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { BELTS } from "@/lib/coding/belts";
import { CodingSky } from "./CodingSky";
import { Wordmark } from "@/components/ui/Logo";
import { InkButton } from "@/components/ui/InkButton";
import { Sheet } from "@/components/ui/Sheet";

/**
 * THE BELT PATH (coding-centre spine — point 3 "belt-ups", see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * A coding centre runs on BELTS. This maps our built-in coding lessons onto that progression so a director
 * sees exactly how Protégé fits their curriculum, and a ninja gets a "belt-up" — the longer, culminating
 * session where they teach Gloam EVERY idea in a belt (vs the quick one-idea check-in). Launches the existing
 * teach loop per lesson; no new engine. The higher belts (JavaScript, then Unity/C#) extend the same way.
 *
 * Belt data (grouping, swatch colours) is shared from lib/coding/belts.ts — one source of truth with the
 * ninja check-in. The swatch colours are REAL martial-arts belt colours (functional UI chips, not art).
 *
 * VISUAL: the shared CodingSky + the senior night-valley palette — MOONMIST ink, WARM CORAL accent (never
 * gold, gold means understanding only). A clean MAP, not a playable screen; no character, no big button.
 */
const CORAL = "#e07a62";
const INK = "#d3ddd6";
const DIM = "#8a9b91";

export function BeltPath({ lessons }: { lessons: { id: string; title: string }[] }) {
  const router = useRouter();
  const go = (href: string) => () => router.push(href);
  const titleOf = (id: string) => lessons.find((l) => l.id === id)?.title ?? id;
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
          <h1 className="voice max-w-[16ch] text-[2.3rem] leading-[1.06] sm:text-[3.1rem]" style={{ ["--casual" as string]: 1, ["--voice-weight" as string]: 800, ["--slant" as string]: -3, color: INK }}>
            <span className="block">every belt ends the same way:</span>
            <span className="block" style={{ color: CORAL }}>
              teach it to Gloam.
            </span>
          </h1>
          <p className="mt-6 max-w-[56ch] text-[1.05rem] leading-relaxed sm:text-lg" style={{ color: DIM }}>
            Levels are a quick one-minute check-in. A <span style={{ color: INK }}>belt-up</span> is the longer one — the ninja teaches Gloam every idea in the belt, and earns it by explaining, not just finishing.
          </p>
        </motion.section>

        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.1, ease: "easeOut" }} className="mt-12 space-y-5">
          {BELTS.map((belt, i) => (
            <Sheet key={belt.name} tone="night" radius={22} seed={belt.name} className="w-full" bodyClassName="p-5 sm:p-7">
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={belt.icon} alt="" aria-hidden="true" style={{ animationDelay: `${i * 0.4}s`, willChange: "transform" }} className="belt-float h-16 w-auto shrink-0 drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]" />
                <div>
                  <h2 className="font-[family-name:var(--font-fraunces)] text-xl font-semibold" style={{ color: INK }}>
                    {belt.name}
                  </h2>
                  <p className="text-[13px]" style={{ color: DIM }}>
                    {belt.theme}
                  </p>
                </div>
              </div>

              {belt.soon ? (
                <p className="mt-4 text-[15px] leading-relaxed" style={{ color: DIM }}>
                  The same teach loop extends into JavaScript and then Unity — the ideas get deeper, Gloam stays confused. We build these with your centre as ninjas reach them.
                </p>
              ) : (
                <>
                  <div className="mt-5 flex flex-wrap gap-2.5">
                    {belt.lessonIds.map((id) => (
                      <InkButton key={id} variant="quiet" onClick={go(`/practice?lesson=${encodeURIComponent(id)}`)}>
                        {titleOf(id)}
                      </InkButton>
                    ))}
                  </div>
                  <p className="mt-4 text-[13px]" style={{ color: DIM }}>
                    Belt-up: teach all {belt.lessonIds.length} {belt.lessonIds.length === 1 ? "idea" : "ideas"} to earn the {belt.name.toLowerCase()}.
                  </p>
                </>
              )}
            </Sheet>
          ))}
        </motion.div>

        <p className="mt-12 max-w-[56ch] text-[13px] leading-relaxed" style={{ color: DIM }}>
          Belts here mirror a coding centre&apos;s own path — block coding first, then JavaScript. Built-in and always ready; your staff create nothing.
        </p>
      </div>
    </main>
  );
}
