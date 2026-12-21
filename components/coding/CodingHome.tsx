"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { GloamGreeter } from "./GloamGreeter";

/**
 * The coding-centre home (protegedu.com/coding) — the immersive first impression (see CLAUDE.md "CODING-CENTRE
 * PROTÉGÉ" / the IMMERSIVE REDESIGN note). A painted night valley, the REAL big animated Gloam greeting, and ONE
 * clear primary action (the ninja check-in). The lesson menu + belt path + staff tools sit below as a clearly
 * secondary, quieter strip (for senseis/directors and demos) — a kid isn't confused by choices. Dark lantern-lit
 * world, high contrast, readable on cheap laptops, responsive.
 */
export function CodingHome({ lessons, jrLessons = [] }: { lessons: { id: string; title: string }[]; jrLessons?: { id: string; title: string }[] }) {
  return (
    <main className="relative min-h-dvh overflow-hidden text-[#f3f0e6]" style={{ fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}>
      {/* painted valley, full-bleed */}
      <div aria-hidden className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url(/art/senior/journey-0-lit.webp)" }} />
      <div aria-hidden className="absolute inset-0" style={{ background: "radial-gradient(75% 60% at 50% 34%, rgba(10,18,14,0.08) 0%, rgba(9,15,12,0.76) 68%, rgba(7,12,10,0.96) 100%)" }} />
      {Array.from({ length: 10 }).map((_, i) => (
        <motion.span
          key={i}
          aria-hidden
          className="absolute h-1.5 w-1.5 rounded-full bg-[#ffd98a]"
          style={{ left: `${6 + i * 9}%`, top: `${26 + ((i * 29) % 52)}%`, filter: "blur(0.5px)" }}
          animate={{ y: [0, -24, 0], opacity: [0.12, 0.8, 0.12] }}
          transition={{ duration: 4 + (i % 4), repeat: Infinity, delay: i * 0.45, ease: "easeInOut" }}
        />
      ))}

      <div className="relative z-10 mx-auto flex min-h-dvh max-w-[900px] flex-col items-center px-5 py-10 sm:py-14">
        {/* the hero: Gloam greets */}
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <div className="relative w-[min(60vw,260px)]">
            <div aria-hidden className="absolute inset-0 -z-10" style={{ background: "radial-gradient(45% 42% at 50% 46%, rgba(255,186,92,0.4), transparent 72%)", transform: "scale(1.5)" }} />
            <GloamGreeter mood="curious" className="w-full drop-shadow-[0_18px_40px_rgba(0,0,0,0.5)]" />
          </div>
          <h1 className="mt-2 font-[family-name:var(--font-fraunces)] text-3xl leading-tight font-semibold sm:text-[2.7rem]">
            Build it. Then <span className="text-[#ffcf6b]">teach it to me.</span>
          </h1>
          <p className="mt-2 max-w-[32ch] text-lg text-[#d8e0d2]">Finish a level, teach Gloam what it was — about a minute. That&apos;s how you really get it.</p>

          <Link
            href="/coding/ninja"
            className="mt-6 inline-block rounded-[1.4rem] px-9 py-4 text-xl font-extrabold text-[#2a1808] shadow-[0_12px_0_0_#b9791f,0_22px_40px_-10px_rgba(244,183,64,0.55)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-[0_5px_0_0_#b9791f] sm:text-2xl"
            style={{ backgroundImage: "linear-gradient(to bottom, #ffd166, #f4a93b)" }}
          >
            I finished a level! →
          </Link>
        </div>

        {/* secondary, quieter: the menu + staff tools (senseis/directors/demos) */}
        <div className="mt-10 w-full rounded-2xl border border-white/10 bg-[#0b1310]/70 p-5 backdrop-blur-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold tracking-widest text-[#8ba093] uppercase">Lessons</span>
            <div className="flex flex-wrap gap-2 text-[13px] font-bold">
              <Link href="/coding/belts" className="rounded-lg border border-white/12 px-3 py-1.5 text-[#cfe0d6] transition-colors hover:border-white/30 hover:bg-white/5">Belts</Link>
              <Link href="/coding/sensei" className="rounded-lg border border-white/12 px-3 py-1.5 text-[#cfe0d6] transition-colors hover:border-white/30 hover:bg-white/5">Sensei training</Link>
              <Link href="/coding/dojo" className="rounded-lg border border-white/12 px-3 py-1.5 text-[#cfe0d6] transition-colors hover:border-white/30 hover:bg-white/5">Director</Link>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {lessons.map((l, i) => (
              <Link
                key={l.id}
                href={`/practice?lesson=${encodeURIComponent(l.id)}`}
                className="group rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-3 transition-all hover:-translate-y-0.5 hover:border-[#f4b740]/45 hover:bg-white/[0.07]"
              >
                <span className="font-[family-name:var(--font-fraunces)] text-xs text-[#5f7169] tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                <span className="mt-0.5 block text-sm leading-snug font-semibold text-[#e8ede3]">{l.title}</span>
              </Link>
            ))}
          </div>
          {jrLessons.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold tracking-widest text-[#6b8f69] uppercase">JR · ages 5–7</span>
              {jrLessons.map((l) => (
                <Link key={l.id} href={`/practice?lesson=${encodeURIComponent(l.id)}`} className="rounded-lg border border-[#8fd08a]/25 bg-[#8fd08a]/10 px-3 py-1.5 text-sm font-semibold text-[#cfeac9] transition-colors hover:border-[#8fd08a]/50">
                  {l.title}
                </Link>
              ))}
            </div>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-white/10 pt-3 text-xs text-[#7e8f86]">
            <span>Built-in lessons — staff create nothing.</span>
            <Link href="/coding/privacy" className="underline-offset-4 hover:text-[#cfe0d6] hover:underline">Nicknames only · data in Canada · no family emails</Link>
            <Link href="/coding/dojo" className="font-bold text-[#cfe0d6] underline-offset-4 hover:underline">Centre &amp; sensei sign-in →</Link>
          </div>
        </div>
      </div>
    </main>
  );
}
