"use client";

import Link from "next/link";

/**
 * THE BELT PATH (coding-centre spine — point 3 "belt-ups", see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * A coding centre runs on BELTS. This maps our built-in coding lessons onto that progression so a director
 * sees exactly how Protégé fits their curriculum, and a ninja gets a "belt-up" — the longer, culminating
 * session where they teach Gloam EVERY idea in a belt (vs the quick one-idea check-in). Launches the existing
 * teach loop per lesson; no new engine. The higher belts (JavaScript, then Unity/C#) extend the same way.
 *
 * Belt grouping is by lesson id, so it's robust to ordering. Belt swatch colours are real martial-arts belts
 * (functional UI chips, not art). Same clean, restrained /coding look.
 */
type Belt = { name: string; theme: string; swatch: string; ink: string; lessonIds: string[]; soon?: boolean };

const BELTS: Belt[] = [
  { name: "White belt", theme: "First blocks", swatch: "#eef1ec", ink: "#2a1e08", lessonIds: ["loops", "variables"] },
  { name: "Yellow belt", theme: "Making it react", swatch: "#f4c430", ink: "#2a1e08", lessonIds: ["events", "conditionals"] },
  { name: "Orange belt", theme: "Your own blocks", swatch: "#e8822b", ink: "#2a1e08", lessonIds: ["functions"] },
  { name: "Blue belt and up", theme: "Into JavaScript, then Unity", swatch: "#3f7cc4", ink: "#eef1ec", lessonIds: [], soon: true },
];

export function BeltPath({ lessons }: { lessons: { id: string; title: string }[] }) {
  const titleOf = (id: string) => lessons.find((l) => l.id === id)?.title ?? id;
  return (
    <main
      className="relative min-h-dvh overflow-hidden text-[#e8ede3]"
      style={{ background: "radial-gradient(90% 60% at 30% -10%, #16261f 0%, #0d1613 55%)", fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] bg-cover bg-bottom bg-no-repeat"
        style={{ backgroundImage: "url(/art/senior/journey-0-lit.webp)", opacity: 0.4, maskImage: "linear-gradient(to top, #000 8%, transparent 92%)", WebkitMaskImage: "linear-gradient(to top, #000 8%, transparent 92%)" }}
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(to bottom, #0d1613 18%, rgba(13,22,19,0.55) 48%, transparent 76%)" }} />

      <div className="relative mx-auto max-w-[920px] px-6 py-14 sm:px-10 sm:py-20">
        <div className="flex items-baseline justify-between gap-4">
          <p className="font-[family-name:var(--font-fraunces)] text-lg font-semibold tracking-tight text-[#e8ede3]">Protégé</p>
          <Link href="/coding" className="text-sm font-bold text-[#7e8f86] underline-offset-4 transition-colors hover:text-[#cfe0d6] hover:underline">
            ← the lessons
          </Link>
        </div>

        <h1 className="mt-16 max-w-[20ch] font-[family-name:var(--font-fraunces)] text-4xl leading-[1.08] font-semibold tracking-tight text-[#e8ede3] sm:text-[3.3rem]">
          Every belt ends the same way: <span className="text-[#f4b740]">teach it to Gloam.</span>
        </h1>
        <p className="mt-6 max-w-[58ch] text-lg leading-relaxed text-[#9fb2a8]">
          Levels are a quick one-minute check-in. A <span className="text-[#e8ede3]">belt-up</span> is the longer one — the ninja teaches Gloam every idea in the belt, and earns it by explaining, not just finishing.
        </p>

        <div className="mt-14 space-y-4">
          {BELTS.map((belt) => (
            <div key={belt.name} className="rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.05] to-white/[0.015] p-6">
              <div className="flex items-center gap-4">
                <span aria-hidden="true" className="h-7 w-12 shrink-0 rounded-md border border-black/20" style={{ background: belt.swatch }} />
                <div>
                  <h2 className="font-[family-name:var(--font-fraunces)] text-xl font-semibold text-[#e8ede3]">{belt.name}</h2>
                  <p className="text-sm text-[#7e8f86]">{belt.theme}</p>
                </div>
              </div>

              {belt.soon ? (
                <p className="mt-4 text-[15px] leading-relaxed text-[#7e8f86]">
                  The same teach loop extends into JavaScript and then Unity — the ideas get deeper, Gloam stays confused. We build these with your centre as ninjas reach them.
                </p>
              ) : (
                <>
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    {belt.lessonIds.map((id) => (
                      <Link
                        key={id}
                        href={`/practice?lesson=${encodeURIComponent(id)}`}
                        className="group inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.03] px-4 py-2.5 text-[15px] font-semibold text-[#e8ede3] transition-all hover:-translate-y-0.5 hover:border-[#f4b740]/45 hover:bg-white/[0.06]"
                      >
                        {titleOf(id)}
                        <span className="text-[#f4b740] opacity-70 transition-transform group-hover:translate-x-0.5">→</span>
                      </Link>
                    ))}
                  </div>
                  <p className="mt-4 text-sm text-[#7e8f86]">
                    Belt-up: teach all {belt.lessonIds.length} {belt.lessonIds.length === 1 ? "idea" : "ideas"} to earn the {belt.name.toLowerCase()}.
                  </p>
                </>
              )}
            </div>
          ))}
        </div>

        <p className="mt-12 max-w-[56ch] text-sm leading-relaxed text-[#7e8f86]">
          Belts here mirror a coding centre&apos;s own path — block coding first, then JavaScript. Built-in and always ready; your staff create nothing.
        </p>
      </div>
    </main>
  );
}
