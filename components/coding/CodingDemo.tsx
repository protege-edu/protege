"use client";

import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { CodingSky } from "./CodingSky";
import { Wordmark } from "@/components/ui/Logo";
import { InkButton } from "@/components/ui/InkButton";
import { Sheet } from "@/components/ui/Sheet";

/**
 * THE 2-MINUTE "SHOW MY MANAGER" DEMO (coding-centre — see CODING-CENTRE.md "GO-TO-MARKET PLAN").
 * No account, no setup, one obvious path: pick a lesson → teach Gloam (→ /practice) → the parent note shows up at
 * the end. A sensei hands a laptop to a manager and it just works. Warm storybook idiom (CodingHome is the
 * reference): painted valley, Wordmark, cut-paper, coral accent — never gold. Almost no words on purpose.
 */
const INK = "#d3ddd6";
const DIM = "#9fb2a8";
const CORAL = "#e07a62";

export function CodingDemo({ lessons }: { lessons: { id: string; title: string }[] }) {
  const router = useRouter();
  const first = lessons[0]?.id;

  return (
    <main className="relative min-h-dvh overflow-hidden" style={{ color: INK, fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}>
      <CodingSky />

      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-[760px] flex-col px-6 py-9 sm:px-10 sm:py-12">
        <header className="flex items-center justify-between">
          <Wordmark tone="dark" className="text-[1.4rem]" />
          <span className="text-[13px] font-medium" style={{ color: DIM }}>
            a 2-minute look
          </span>
        </header>

        <section className="flex flex-1 flex-col justify-center py-10">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: "easeOut" }}>
            <h1 className="voice text-[2.1rem] leading-[1.08] sm:text-[2.8rem]" style={{ ["--casual" as string]: 1, ["--voice-weight" as string]: 800, ["--slant" as string]: -3, color: INK }}>
              see it in two minutes.
            </h1>
            <p className="mt-5 max-w-[46ch] text-[1.05rem] leading-relaxed sm:text-lg" style={{ color: DIM }}>
              Pick a coding idea, teach Gloam like a kid would, and watch the family note appear at the end. No sign-in,
              nothing to set up.
            </p>

            {/* the one obvious path */}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              {first && (
                <InkButton size="lg" onClick={() => router.push(`/practice?lesson=${encodeURIComponent(first)}`)}>
                  Start the demo
                </InkButton>
              )}
              <span className="text-[13px]" style={{ color: DIM }}>
                teach → earn the family note
              </span>
            </div>
          </motion.div>

          {/* three tiny steps so a manager knows what they're about to see */}
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.1, ease: "easeOut" }} className="mt-10">
            <Sheet tone="night" radius={20} className="w-full" bodyClassName="p-5 sm:p-6">
              <ol className="grid gap-4 sm:grid-cols-3">
                {[
                  { t: "Pick an idea", d: "loops, variables, events — one tap." },
                  { t: "Teach Gloam", d: "explain it in plain words; it only gets it when you do." },
                  { t: "Family note", d: "a printable note of what the kid explained." },
                ].map((s, i) => (
                  <li key={s.t} className="flex gap-3">
                    <span className="font-[family-name:var(--font-fraunces)] text-lg font-semibold tabular-nums" style={{ color: CORAL }}>
                      {i + 1}
                    </span>
                    <span>
                      <span className="block text-[15px] font-semibold" style={{ color: INK }}>
                        {s.t}
                      </span>
                      <span className="text-[13px] leading-snug" style={{ color: DIM }}>
                        {s.d}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </Sheet>
          </motion.div>

          {/* or start from a specific idea */}
          {lessons.length > 1 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, delay: 0.2 }} className="mt-6 flex flex-wrap items-center gap-2">
              <span className="text-[13px] font-semibold" style={{ color: DIM }}>
                or pick one:
              </span>
              {lessons.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => router.push(`/practice?lesson=${encodeURIComponent(l.id)}`)}
                  className="rounded-lg border px-3 py-1.5 text-[13px] font-semibold transition-colors hover:bg-[rgba(224,122,98,0.08)]"
                  style={{ borderColor: "rgba(211,221,214,0.16)", color: INK }}
                >
                  {l.title}
                </button>
              ))}
            </motion.div>
          )}
        </section>

        <footer className="text-[13px]" style={{ color: DIM }}>
          <button type="button" onClick={() => router.push("/coding")} className="underline-offset-4 hover:underline">
            ← back to the lessons
          </button>
        </footer>
      </div>
    </main>
  );
}
