"use client";

import Link from "next/link";

/**
 * The coding-centre landing (protegedu.com/coding) — the centre's FIRST impression. Deliberately CLEAN and
 * professional: strong typography, calm dark palette, restrained. No big character or lantern art (the user
 * found those "too much"/chaotic). One warm gold accent, disciplined. See CLAUDE.md "CODING-CENTRE PROTÉGÉ".
 */
export function CodingHome({ lessons }: { lessons: { id: string; title: string }[] }) {
  return (
    <main
      className="relative min-h-dvh overflow-hidden text-[#e8ede3]"
      style={{ background: "radial-gradient(90% 60% at 20% -10%, #16261f 0%, #0d1613 55%)", fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}
    >
      {/* the painted night valley (real world art), fading up into the dark — atmosphere, no creature or lantern */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] bg-cover bg-bottom bg-no-repeat"
        style={{ backgroundImage: "url(/art/senior/journey-0-lit.webp)", opacity: 0.5, maskImage: "linear-gradient(to top, #000 8%, transparent 92%)", WebkitMaskImage: "linear-gradient(to top, #000 8%, transparent 92%)" }}
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(to bottom, #0d1613 18%, rgba(13,22,19,0.55) 48%, transparent 75%)" }} />

      <div className="relative mx-auto max-w-[920px] px-6 py-14 sm:px-10 sm:py-20">
        <p className="font-[family-name:var(--font-fraunces)] text-lg font-semibold tracking-tight text-[#e8ede3]">Protégé</p>

        <h1 className="mt-16 max-w-[20ch] font-[family-name:var(--font-fraunces)] text-4xl leading-[1.08] font-semibold tracking-tight text-[#e8ede3] sm:text-[3.3rem]">
          Your ninjas build code. Here, they <span className="text-[#f4b740]">teach it.</span>
        </h1>
        <p className="mt-6 max-w-[58ch] text-lg leading-relaxed text-[#9fb2a8]">
          After a kid finishes a level, they spend one or two minutes teaching <span className="text-[#e8ede3]">Gloam</span> — a curious creature that only learns when a kid explains an idea in their own words. It proves they really get it, and you print the family a note.
        </p>

        <h2 className="mt-16 text-xs font-bold tracking-widest text-[#7e8f86] uppercase">The lessons</h2>
        <div className="mt-5 grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/5 sm:grid-cols-2">
          {lessons.map((l, i) => (
            <Link
              key={l.id}
              href={`/practice?lesson=${encodeURIComponent(l.id)}`}
              className="group flex items-center justify-between gap-4 bg-[#0f1a16] px-6 py-5 transition-colors hover:bg-[#14241e]"
            >
              <span className="flex items-baseline gap-4">
                <span className="font-[family-name:var(--font-fraunces)] text-base text-[#5f7169] tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                <span className="font-[family-name:var(--font-fraunces)] text-xl font-semibold text-[#e8ede3]">{l.title}</span>
              </span>
              <span className="shrink-0 text-sm font-bold text-[#f4b740] opacity-0 transition-opacity group-hover:opacity-100">a 1–2 min teach →</span>
            </Link>
          ))}
        </div>

        <div className="mt-14 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-white/10 pt-8 text-sm text-[#7e8f86]">
          <span>Built-in lessons — staff create nothing.</span>
          <span>Nicknames only · data in Canada · no family emails.</span>
          <Link href="/teacher" className="font-bold text-[#cfe0d6] underline-offset-4 hover:underline">
            Centre &amp; sensei sign-in →
          </Link>
        </div>
      </div>
    </main>
  );
}
