"use client";

import Link from "next/link";

/**
 * SENSEI TRAINING MODE (coding-centre spine — point 7 of the definitive build spec, see CLAUDE.md).
 * Teen staff are new to running Protégé. Here they (a) PRACTISE explaining each coding idea to Gloam
 * themselves — the same teach loop a ninja gets, so they feel it before their shift — and (b) learn the
 * dead-simple routine for running a ninja's check-in. Reuses the whole existing teach loop; no new engine.
 * Same clean, restrained look as /coding (Fraunces, calm dark palette, one gold accent).
 */
export function SenseiHome({ lessons }: { lessons: { id: string; title: string }[] }) {
  const steps = [
    { n: "1", t: "A ninja finishes a level", d: "On their own platform (MakeCode, Scratch). Then they come to the check-in screen on any dojo laptop." },
    { n: "2", t: "They teach Gloam, about a minute", d: "Gloam is confused and asks about that level's idea. The ninja explains it in their own words — that's the whole point." },
    { n: "3", t: "Their level moves up on its own", d: "Next time they check in, it's the next level. If it's wrong, tap \"Sensei: fix the level\" and pick the right one. That's it." },
  ];
  return (
    <main
      className="relative min-h-dvh overflow-hidden text-[#e8ede3]"
      style={{ background: "radial-gradient(90% 60% at 80% -10%, #16261f 0%, #0d1613 55%)", fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[58%] bg-cover bg-bottom bg-no-repeat"
        style={{ backgroundImage: "url(/art/senior/journey-0-lit.webp)", opacity: 0.42, maskImage: "linear-gradient(to top, #000 8%, transparent 92%)", WebkitMaskImage: "linear-gradient(to top, #000 8%, transparent 92%)" }}
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(to bottom, #0d1613 18%, rgba(13,22,19,0.55) 48%, transparent 76%)" }} />

      <div className="relative mx-auto max-w-[920px] px-6 py-14 sm:px-10 sm:py-20">
        <div className="flex items-baseline justify-between gap-4">
          <p className="font-[family-name:var(--font-fraunces)] text-lg font-semibold tracking-tight text-[#e8ede3]">Protégé</p>
          <Link href="/coding" className="text-sm font-bold text-[#7e8f86] underline-offset-4 transition-colors hover:text-[#cfe0d6] hover:underline">
            ← the lessons
          </Link>
        </div>

        <h1 className="mt-16 max-w-[22ch] font-[family-name:var(--font-fraunces)] text-4xl leading-[1.08] font-semibold tracking-tight text-[#e8ede3] sm:text-[3.3rem]">
          Sensei, before your shift — <span className="text-[#f4b740]">teach it yourself.</span>
        </h1>
        <p className="mt-6 max-w-[58ch] text-lg leading-relaxed text-[#9fb2a8]">
          You guide ninjas best when you&apos;ve felt it. Pick an idea and teach it to Gloam — the exact thing a ninja does. You&apos;ll know in a minute whether you can explain it cold. (This is practice: nothing is saved, no one sees it.)
        </p>

        <h2 className="mt-16 text-xs font-bold tracking-widest text-[#7e8f86] uppercase">Practise an idea</h2>
        <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
          {lessons.map((l) => (
            <Link
              key={l.id}
              href={`/practice?lesson=${encodeURIComponent(l.id)}`}
              className="group relative flex min-h-[6.5rem] flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.06] to-white/[0.02] p-5 transition-all duration-200 hover:-translate-y-1 hover:border-[#f4b740]/45 hover:shadow-[0_18px_40px_-16px_rgba(244,183,64,0.3)]"
            >
              <span className="font-[family-name:var(--font-fraunces)] text-xl leading-snug font-semibold text-[#e8ede3]">{l.title}</span>
              <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-[#f4b740] opacity-70 transition-opacity group-hover:opacity-100">
                practise teaching it <span className="transition-transform group-hover:translate-x-0.5">→</span>
              </span>
            </Link>
          ))}
        </div>

        <h2 className="mt-16 text-xs font-bold tracking-widest text-[#7e8f86] uppercase">Running a check-in</h2>
        <ol className="mt-5 space-y-3.5">
          {steps.map((s) => (
            <li key={s.n} className="flex gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <span className="font-[family-name:var(--font-fraunces)] text-2xl font-semibold text-[#f4b740] tabular-nums">{s.n}</span>
              <span>
                <span className="block font-[family-name:var(--font-fraunces)] text-lg font-semibold text-[#e8ede3]">{s.t}</span>
                <span className="mt-1 block text-[15px] leading-relaxed text-[#9fb2a8]">{s.d}</span>
              </span>
            </li>
          ))}
        </ol>

        <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link href="/coding/ninja" className="rounded-xl bg-[#f4b740] px-6 py-3.5 text-base font-bold text-[#2a1e08] transition-transform hover:scale-[1.02]">
            Open a ninja check-in →
          </Link>
          <span className="max-w-[40ch] text-sm leading-relaxed text-[#7e8f86]">
            Takes about a minute per ninja. No grading, no setup — the lessons are built in.
          </span>
        </div>
      </div>
    </main>
  );
}
