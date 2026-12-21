"use client";

import Link from "next/link";

/**
 * The coding-centre landing (protegedu.com/coding) — the centre's FIRST impression. Deliberately CLEAN and
 * professional: strong typography, calm dark palette, restrained. No big character or lantern art (the user
 * found those "too much"/chaotic). One warm gold accent, disciplined. See CLAUDE.md "CODING-CENTRE PROTÉGÉ".
 */
export function CodingHome({ lessons, jrLessons = [] }: { lessons: { id: string; title: string }[]; jrLessons?: { id: string; title: string }[] }) {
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

        {/* staff entry points — the two screens a sensei actually opens on a shift */}
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/coding/ninja" className="rounded-xl bg-[#f4b740] px-5 py-3 text-[15px] font-bold text-[#2a1e08] transition-transform hover:scale-[1.02]">
            Ninja check-in →
          </Link>
          <Link href="/coding/sensei" className="rounded-xl border border-white/15 px-5 py-3 text-[15px] font-bold text-[#cfe0d6] transition-colors hover:border-white/30 hover:bg-white/5">
            Sensei training
          </Link>
          <Link href="/coding/belts" className="rounded-xl border border-white/15 px-5 py-3 text-[15px] font-bold text-[#cfe0d6] transition-colors hover:border-white/30 hover:bg-white/5">
            The belt path
          </Link>
          <Link href="/coding/dojo" className="rounded-xl border border-white/15 px-5 py-3 text-[15px] font-bold text-[#cfe0d6] transition-colors hover:border-white/30 hover:bg-white/5">
            Director dashboard
          </Link>
        </div>

        <h2 className="mt-16 text-xs font-bold tracking-widest text-[#7e8f86] uppercase">The lessons</h2>
        <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
          {lessons.map((l, i) => (
            <Link
              key={l.id}
              href={`/practice?lesson=${encodeURIComponent(l.id)}`}
              className="group relative flex min-h-[7.5rem] flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.06] to-white/[0.02] p-5 transition-all duration-200 hover:-translate-y-1 hover:border-[#f4b740]/45 hover:shadow-[0_18px_40px_-16px_rgba(244,183,64,0.3)]"
            >
              <span className="font-[family-name:var(--font-fraunces)] text-sm text-[#5f7169] tabular-nums">{String(i + 1).padStart(2, "0")}</span>
              <span>
                <span className="block max-w-[14ch] font-[family-name:var(--font-fraunces)] text-xl leading-snug font-semibold text-[#e8ede3]">{l.title}</span>
                <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-[#f4b740] opacity-70 transition-opacity group-hover:opacity-100">
                  a 1–2 min teach <span className="transition-transform group-hover:translate-x-0.5">→</span>
                </span>
              </span>
            </Link>
          ))}
        </div>

        {jrLessons.length > 0 && (
          <>
            <h2 className="mt-14 flex flex-wrap items-baseline gap-x-3 text-xs font-bold tracking-widest text-[#7e8f86] uppercase">
              JR · ages 5–7
              <span className="text-[11px] font-semibold normal-case tracking-normal text-[#5f7169]">no typing · read-aloud · no AI</span>
            </h2>
            <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
              {jrLessons.map((l) => (
                <Link
                  key={l.id}
                  href={`/practice?lesson=${encodeURIComponent(l.id)}`}
                  className="group relative flex min-h-[7rem] flex-col justify-between overflow-hidden rounded-2xl border border-[#8fd08a]/20 bg-gradient-to-b from-[#8fd08a]/[0.08] to-transparent p-5 transition-all duration-200 hover:-translate-y-1 hover:border-[#8fd08a]/50 hover:shadow-[0_18px_40px_-16px_rgba(143,208,138,0.3)]"
                >
                  <span className="text-[11px] font-bold tracking-widest text-[#6b7f69] uppercase">Ages 5–7</span>
                  <span>
                    <span className="block font-[family-name:var(--font-fraunces)] text-xl font-semibold text-[#e8ede3]">{l.title}</span>
                    <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-[#8fd08a] opacity-70 transition-opacity group-hover:opacity-100">
                      tap to teach <span className="transition-transform group-hover:translate-x-0.5">→</span>
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </>
        )}

        <div className="mt-14 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-white/10 pt-8 text-sm text-[#7e8f86]">
          <span>Built-in lessons — staff create nothing.</span>
          <Link href="/coding/privacy" className="underline-offset-4 hover:text-[#cfe0d6] hover:underline">
            Nicknames only · data in Canada · no family emails
          </Link>
          <Link href="/coding/dojo" className="font-bold text-[#cfe0d6] underline-offset-4 hover:underline">
            Centre &amp; sensei sign-in →
          </Link>
        </div>
      </div>
    </main>
  );
}
