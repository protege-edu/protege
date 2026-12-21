"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { CodingSky } from "./CodingSky";

/**
 * The coding-centre home (protegedu.com/coding) — a PROFESSIONAL lobby, not a game screen (see TODO.md UI
 * direction: Gloam/immersion live in the teach loop; these pages are clean, crafted infrastructure a Code
 * Ninjas director judges). Senior palette: night-valley #0d1613 + MOONMIST ink + WARM CORAL accent (#e07a62,
 * never gold — gold means understanding only). Fraunces display, Atkinson body. Restraint + premium craft.
 */
const CORAL = "#e07a62";
const INK = "#d3ddd6";
const DIM = "#8a9b91";

export function CodingHome({ lessons, jrLessons = [] }: { lessons: { id: string; title: string }[]; jrLessons?: { id: string; title: string }[] }) {
  const calmFade = { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 } };
  return (
    <main className="relative min-h-dvh overflow-hidden" style={{ color: INK, fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}>
      <CodingSky />

      <div className="relative z-10 mx-auto w-full max-w-[940px] px-6 py-10 sm:px-10 sm:py-16">
        {/* brand */}
        <header className="flex items-center justify-between">
          <span className="font-[family-name:var(--font-fraunces)] text-lg font-semibold tracking-tight" style={{ color: INK }}>
            Protégé
          </span>
          <span className="text-[13px] font-medium tracking-wide" style={{ color: DIM }}>
            for coding centres
          </span>
        </header>

        {/* hero */}
        <motion.section {...calmFade} transition={{ duration: 0.6, ease: "easeOut" }} className="mt-20 sm:mt-28">
          <h1 className="max-w-[16ch] font-[family-name:var(--font-fraunces)] text-[2.6rem] leading-[1.05] font-semibold tracking-[-0.02em] sm:text-[3.6rem]" style={{ color: INK }}>
            They build the code.
            <br />
            Here, they <span style={{ color: CORAL }}>teach it.</span>
          </h1>
          <p className="mt-6 max-w-[52ch] text-[1.05rem] leading-relaxed sm:text-lg" style={{ color: DIM }}>
            After a ninja finishes a level, they spend a minute teaching Gloam the idea in their own words. It proves they truly understand — and gives you a note for the family.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-x-3 gap-y-3">
            <Link
              href="/coding/ninja"
              className="group inline-flex items-center gap-2 rounded-xl px-6 py-3 text-[15px] font-semibold transition-all duration-200"
              style={{ background: CORAL, color: "#1b0f0a", boxShadow: "0 10px 30px -12px rgba(224,122,98,0.6)" }}
            >
              Start a check-in
              <span className="transition-transform duration-200 group-hover:translate-x-0.5">→</span>
            </Link>
            <Link href="/coding/belts" className="rounded-xl border px-5 py-3 text-[15px] font-semibold transition-colors duration-200" style={{ borderColor: "rgba(211,221,214,0.16)", color: INK }}>
              The belt path
            </Link>
            <Link href="/coding/sensei" className="px-3 py-3 text-[15px] font-semibold underline-offset-4 transition-colors duration-200 hover:underline" style={{ color: DIM }}>
              Sensei training
            </Link>
          </div>
        </motion.section>

        {/* lessons */}
        <section className="mt-20">
          <div className="flex items-baseline justify-between">
            <h2 className="font-[family-name:var(--font-fraunces)] text-xl font-semibold" style={{ color: INK }}>
              The lessons
            </h2>
            <span className="text-[13px]" style={{ color: DIM }}>
              built in — staff create nothing
            </span>
          </div>

          <div className="mt-6 grid gap-px overflow-hidden rounded-2xl border sm:grid-cols-2" style={{ borderColor: "rgba(211,221,214,0.1)", background: "rgba(211,221,214,0.06)" }}>
            {lessons.map((l, i) => (
              <Link
                key={l.id}
                href={`/practice?lesson=${encodeURIComponent(l.id)}`}
                className="group relative flex items-center gap-4 p-5 transition-colors duration-200"
                style={{ background: "#121e1a" }}
              >
                <span className="font-[family-name:var(--font-fraunces)] text-sm tabular-nums" style={{ color: CORAL, opacity: 0.8 }}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="flex-1">
                  <span className="block font-[family-name:var(--font-fraunces)] text-lg leading-snug font-semibold transition-colors" style={{ color: INK }}>
                    {l.title}
                  </span>
                  <span className="text-[13px]" style={{ color: DIM }}>
                    a 1–2 minute teach
                  </span>
                </span>
                <span aria-hidden className="translate-x-0 opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-100" style={{ color: CORAL }}>
                  →
                </span>
              </Link>
            ))}
            {lessons.length % 2 === 1 && (
              <div className="hidden items-center p-5 sm:flex" style={{ background: "#121e1a" }}>
                <span className="text-[13px]" style={{ color: "rgba(138,155,145,0.55)" }}>
                  More belts — JavaScript, then Unity — built with your centre.
                </span>
              </div>
            )}
          </div>

          {jrLessons.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px]">
              <span className="font-semibold tracking-wide" style={{ color: DIM }}>
                JR · ages 5–7
              </span>
              <span style={{ color: "rgba(138,155,145,0.6)" }}>no typing · read-aloud · no live AI</span>
              {jrLessons.map((l) => (
                <Link key={l.id} href={`/practice?lesson=${encodeURIComponent(l.id)}`} className="rounded-lg border px-3 py-1.5 font-semibold transition-colors" style={{ borderColor: "rgba(211,221,214,0.14)", color: INK }}>
                  {l.title}
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* footer */}
        <footer className="mt-20 flex flex-wrap items-center gap-x-6 gap-y-2 border-t pt-7 text-[13px]" style={{ borderColor: "rgba(211,221,214,0.1)", color: DIM }}>
          <Link href="/coding/dojo" className="font-semibold underline-offset-4 hover:underline" style={{ color: INK }}>
            Director &amp; sensei sign-in →
          </Link>
          <Link href="/coding/privacy" className="underline-offset-4 hover:underline">
            Nicknames only · data in Canada · no family emails
          </Link>
        </footer>
      </div>
    </main>
  );
}
