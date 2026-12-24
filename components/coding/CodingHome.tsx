"use client";

import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { CodingSky } from "./CodingSky";
import { Wordmark } from "@/components/ui/Logo";
import { InkButton } from "@/components/ui/InkButton";
import { Sheet } from "@/components/ui/Sheet";
import { DuelingNinjas } from "./DuelingNinjas";

/**
 * The coding-centre home (protegedu.com/coding). Protégé's REAL look — a painterly storybook / indie-game, NOT a
 * SaaS dashboard or a newspaper (see STYLE.md: "assume a real design studio made it"). The atmospheric night
 * valley, the handwritten Wordmark, cut-paper InkButtons (warm coral — never gold), and a painted-paper Sheet for
 * the lessons. Warm, crafted, cozy — but still a calm lobby (the game/Gloam live in the teach loop).
 */
const INK = "#d3ddd6";
const DIM = "#9fb2a8";
const CORAL = "#e07a62";

export function CodingHome({ lessons, jrLessons = [] }: { lessons: { id: string; title: string }[]; jrLessons?: { id: string; title: string }[] }) {
  const router = useRouter();
  const go = (href: string) => () => router.push(href);

  return (
    <main className="relative min-h-dvh overflow-hidden" style={{ color: INK, fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}>
      <CodingSky />

      <div className="relative z-10 mx-auto w-full max-w-[920px] px-6 py-9 sm:px-10 sm:py-12">
        {/* brand */}
        <header className="flex items-center justify-between">
          <Wordmark tone="dark" className="text-[1.5rem]" />
          <span className="text-[13px] font-medium tracking-wide" style={{ color: DIM }}>
            for coding centres
          </span>
        </header>

        {/* hero */}
        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: "easeOut" }} className="mt-16 sm:mt-24">
          <h1 className="voice text-[2.3rem] leading-[1.06] sm:text-[3.15rem]" style={{ ["--casual" as string]: 1, ["--voice-weight" as string]: 800, ["--slant" as string]: -3, color: INK }}>
            <span className="block">they build the code.</span>
            <span className="block">
              here, they <span style={{ color: CORAL }}>teach it.</span>
            </span>
          </h1>
          <p className="mt-6 max-w-[48ch] text-[1.05rem] leading-relaxed sm:text-lg" style={{ color: DIM }}>
            A ninja finishes a level, then spends a minute teaching Gloam the idea in their own words. It proves they really get it — and hands you a note for the family.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <InkButton size="lg" onClick={go("/coding/ninja")}>
              Start a check-in
            </InkButton>
            <InkButton variant="quiet" size="lg" onClick={go("/coding/belts")}>
              The belt path
            </InkButton>
            <InkButton variant="ghost" onClick={go("/coding/sensei")}>
              Sensei training
            </InkButton>
          </div>

          <button type="button" onClick={go("/coding/demo")} className="mt-4 text-[13px] font-semibold underline-offset-4 hover:underline" style={{ color: CORAL }}>
            Show someone (2-min demo, no sign-in) →
          </button>
        </motion.section>

        {/* lessons — a piece of painted paper */}
        <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.1, ease: "easeOut" }} className="mt-16">
          <Sheet tone="night" radius={22} className="w-full" bodyClassName="p-5 sm:p-7">
            <div className="flex items-baseline justify-between">
              <h2 className="font-[family-name:var(--font-fraunces)] text-xl font-semibold" style={{ color: INK }}>
                The lessons
              </h2>
              <span className="text-[13px]" style={{ color: DIM }}>
                built in — staff create nothing
              </span>
            </div>

            <div className="mt-4 grid gap-1.5 sm:grid-cols-2">
              {lessons.map((l, i) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={go(`/practice?lesson=${encodeURIComponent(l.id)}`)}
                  className="group flex items-center gap-3.5 rounded-xl px-3.5 py-3 text-left transition-colors duration-200 hover:bg-[rgba(224,122,98,0.08)]"
                >
                  <span className="font-[family-name:var(--font-fraunces)] text-sm tabular-nums" style={{ color: CORAL, opacity: 0.85 }}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="flex-1">
                    <span className="block text-[1.02rem] leading-snug font-semibold" style={{ color: INK }}>
                      {l.title}
                    </span>
                    <span className="text-[13px]" style={{ color: DIM }}>
                      a 1–2 minute teach
                    </span>
                  </span>
                  <span aria-hidden className="opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-100" style={{ color: CORAL }}>
                    →
                  </span>
                </button>
              ))}
            </div>

            {jrLessons.length > 0 && (
              <div className="mt-5 flex flex-wrap items-center gap-2 border-t pt-4 text-[13px]" style={{ borderColor: "rgba(211,221,214,0.1)" }}>
                <span className="font-semibold tracking-wide" style={{ color: DIM }}>
                  JR · ages 5–7
                </span>
                <span style={{ color: "rgba(159,178,168,0.65)" }}>no typing · read-aloud · no live AI</span>
                {jrLessons.map((l) => (
                  <button key={l.id} type="button" onClick={go(`/practice?lesson=${encodeURIComponent(l.id)}`)} className="rounded-lg border px-3 py-1.5 font-semibold transition-colors hover:bg-[rgba(224,122,98,0.08)]" style={{ borderColor: "rgba(211,221,214,0.16)", color: INK }}>
                    {l.title}
                  </button>
                ))}
              </div>
            )}
          </Sheet>
        </motion.section>

        {/* footer */}
        <footer className="mt-12 flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px]" style={{ color: DIM }}>
          <button type="button" onClick={go("/coding/dojo")} className="font-semibold underline-offset-4 hover:underline" style={{ color: INK }}>
            Director &amp; sensei sign-in →
          </button>
          <button type="button" onClick={go("/coding/privacy")} className="underline-offset-4 hover:underline">
            Nicknames only · data in Canada · no family emails
          </button>
          <a href="mailto:hello@protegedu.com" className="underline-offset-4 hover:underline">
            hello@protegedu.com
          </a>
        </footer>
      </div>
      <div className="relative z-10 mt-6 w-full">
        <DuelingNinjas />
      </div>
    </main>
  );
}
