"use client";

import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { CodingSky } from "./CodingSky";
import { Wordmark } from "@/components/ui/Logo";
import { InkButton } from "@/components/ui/InkButton";
import { Sheet } from "@/components/ui/Sheet";

/**
 * THE DIRECTOR ONBOARDING (coding-centre spine — point 8, see CODING-CENTRE.md "GO-TO-MARKET PLAN").
 * Shown when nobody is signed in at /coding/dojo. The self-serve, zero-HQ start: an owner signs up free
 * (no setup code, no staff code — reuses the solo-trial path), gets a dojo code, and ninjas join with it.
 *
 * VISUAL: the warm storybook idiom (CodingHome is the reference, see STYLE.md "WARM STORYBOOK, NEVER
 * NEWSPAPER/SAAS") — the painted CodingSky, the Wordmark, cut-paper InkButtons (warm coral, never gold) and a
 * painted-paper Sheet for the three steps. Not a boxy SaaS onboarding — a cozy, crafted lobby.
 */
const INK = "#d3ddd6";
const DIM = "#9fb2a8";
const CORAL = "#e07a62";

export function DojoOnboarding() {
  const router = useRouter();
  const go = (href: string) => () => router.push(href);
  const steps = [
    { n: "1", t: "Start your dojo free", d: "Sign up as a director — no setup code, no staff code. You get a dojo and its join code right away." },
    { n: "2", t: "Put the code on the laptops", d: "A dojo is a group of ninjas. Its join code is what goes on the centre laptops." },
    { n: "3", t: "Ninjas join and check in", d: "They join at protegedu.com/join with the code, a nickname, and a picture key — then teach Gloam after each level." },
  ];

  return (
    <main className="relative min-h-dvh overflow-hidden" style={{ color: INK, fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}>
      <CodingSky />

      <div className="relative z-10 mx-auto w-full max-w-[920px] px-6 py-9 sm:px-10 sm:py-12">
        <header className="flex items-center justify-between">
          <Wordmark tone="dark" className="text-[1.5rem]" />
          <span className="text-[13px] font-medium tracking-wide" style={{ color: DIM }}>
            for coding centres
          </span>
        </header>

        {/* hero */}
        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: "easeOut" }} className="mt-16 sm:mt-24">
          <h1 className="voice text-[2.3rem] leading-[1.06] sm:text-[3.15rem]" style={{ ["--casual" as string]: 1, ["--voice-weight" as string]: 800, ["--slant" as string]: -3, color: INK }}>
            <span className="block">start your</span>
            <span className="block">
              <span style={{ color: CORAL }}>dojo</span> in a minute.
            </span>
          </h1>
          <p className="mt-6 max-w-[52ch] text-[1.05rem] leading-relaxed sm:text-lg" style={{ color: DIM }}>
            Sign up once — free, no code needed — and you get a dojo code for the laptops. Ninjas join with that code, a nickname, and a secret picture key. No emails, nicknames only.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <InkButton size="lg" onClick={go("/teacher")}>
              Start your dojo free
            </InkButton>
            <InkButton variant="ghost" onClick={go("/teacher")}>
              Already have a dojo? Sign in
            </InkButton>
          </div>
        </motion.section>

        {/* the three steps, on a piece of painted paper */}
        <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.1, ease: "easeOut" }} className="mt-16">
          <Sheet tone="night" radius={22} seed="dojo-onboarding" className="w-full" bodyClassName="p-5 sm:p-7">
            <div className="flex items-baseline justify-between">
              <h2 className="font-[family-name:var(--font-fraunces)] text-xl font-semibold" style={{ color: INK }}>
                How it works
              </h2>
              <span className="text-[13px]" style={{ color: DIM }}>
                nothing to set up
              </span>
            </div>

            <ol className="mt-5 space-y-5">
              {steps.map((s) => (
                <li key={s.n} className="flex gap-4">
                  <span className="font-[family-name:var(--font-fraunces)] text-2xl font-semibold tabular-nums" style={{ color: CORAL, opacity: 0.9 }}>
                    {s.n}
                  </span>
                  <span>
                    <span className="block font-[family-name:var(--font-fraunces)] text-lg font-semibold" style={{ color: INK }}>
                      {s.t}
                    </span>
                    <span className="mt-1 block text-[15px] leading-relaxed" style={{ color: DIM }}>
                      {s.d}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </Sheet>
        </motion.section>

        {/* footer */}
        <footer className="mt-12 flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px]" style={{ color: DIM }}>
          <button type="button" onClick={go("/coding")} className="font-semibold underline-offset-4 hover:underline" style={{ color: INK }}>
            See the lessons →
          </button>
          <button type="button" onClick={go("/coding/privacy")} className="underline-offset-4 hover:underline">
            Nicknames only · data in Canada · no family emails
          </button>
        </footer>
      </div>
    </main>
  );
}
