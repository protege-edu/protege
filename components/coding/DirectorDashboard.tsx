"use client";

import Link from "next/link";
import type { DojoClass } from "@/lib/teacher/dojo";

/**
 * THE DIRECTOR DASHBOARD (coding-centre spine — point 9, see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * A director (reused teacher) sees every ninja's belt + level at a glance, per dojo (reused class). The dojo
 * code is the class join code — shown big so staff put it on the laptops / read it to ninjas. Read-only view;
 * nicknames only, no scores, nothing personal. Same clean, restrained /coding look.
 */
export function DirectorDashboard({ director, dojos }: { director: string; dojos: DojoClass[] }) {
  return (
    <main
      className="relative min-h-dvh overflow-hidden text-[#e8ede3]"
      style={{ background: "radial-gradient(90% 60% at 50% -10%, #16261f 0%, #0d1613 55%)", fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[48%] bg-cover bg-bottom bg-no-repeat"
        style={{ backgroundImage: "url(/art/senior/journey-0-lit.webp)", opacity: 0.35, maskImage: "linear-gradient(to top, #000 8%, transparent 92%)", WebkitMaskImage: "linear-gradient(to top, #000 8%, transparent 92%)" }}
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(to bottom, #0d1613 16%, rgba(13,22,19,0.6) 46%, transparent 78%)" }} />

      <div className="relative mx-auto max-w-[920px] px-6 py-14 sm:px-10 sm:py-20">
        <div className="flex items-baseline justify-between gap-4">
          <p className="font-[family-name:var(--font-fraunces)] text-lg font-semibold tracking-tight text-[#e8ede3]">Protégé</p>
          <Link href="/coding" className="text-sm font-bold text-[#7e8f86] underline-offset-4 transition-colors hover:text-[#cfe0d6] hover:underline">
            the lessons →
          </Link>
        </div>

        <h1 className="mt-14 font-[family-name:var(--font-fraunces)] text-4xl leading-[1.08] font-semibold tracking-tight text-[#e8ede3] sm:text-[3rem]">
          Your dojo, <span className="text-[#f4b740]">{director}.</span>
        </h1>
        <p className="mt-5 max-w-[56ch] text-lg leading-relaxed text-[#9fb2a8]">Every ninja&apos;s belt and level, at a glance. No grading, no scores — just where each kid is and what their next check-in is about.</p>

        {dojos.length === 0 ? (
          <div className="mt-12 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
            <p className="text-[15px] leading-relaxed text-[#9fb2a8]">
              You don&apos;t have a dojo yet. Create one in <Link href="/teacher" className="font-bold text-[#f4b740] underline-offset-4 hover:underline">your centre tools</Link> — then ninjas join it with the code and start checking in.
            </p>
          </div>
        ) : (
          <div className="mt-12 space-y-8">
            {dojos.map((d) => (
              <section key={d.id} className="rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.05] to-white/[0.015] p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-[family-name:var(--font-fraunces)] text-2xl font-semibold text-[#e8ede3]">{d.name}</h2>
                  {d.code && (
                    <span className="inline-flex items-center gap-2 rounded-xl border border-[#f4b740]/30 bg-[#f4b740]/10 px-3.5 py-2 text-sm font-bold text-[#f4b740]">
                      <span className="text-[11px] font-bold tracking-widest text-[#f4b740]/70 uppercase">Dojo code</span>
                      <span className="font-[family-name:var(--font-fraunces)] text-base tracking-wide tabular-nums">{d.code}</span>
                    </span>
                  )}
                </div>

                {d.ninjas.length === 0 ? (
                  <p className="mt-5 text-[15px] leading-relaxed text-[#7e8f86]">
                    No ninjas yet. They join at <span className="font-bold text-[#cfe0d6]">protegedu.com/join</span> with the dojo code{d.code ? <> <span className="font-bold text-[#f4b740]">{d.code}</span></> : null} and a nickname.
                  </p>
                ) : (
                  <ul className="mt-5 divide-y divide-white/8">
                    {d.ninjas.map((n) => (
                      <li key={n.nickname} className="flex items-center gap-4 py-3">
                        {n.belt ? (
                          <span aria-hidden="true" title={n.belt.name} className="h-5 w-8 shrink-0 rounded-sm border border-black/25" style={{ background: n.belt.swatch }} />
                        ) : (
                          <span aria-hidden="true" className="h-5 w-8 shrink-0 rounded-sm border border-white/15" />
                        )}
                        <span className="min-w-0 flex-1 truncate font-semibold text-[#e8ede3]">{n.nickname}</span>
                        <span className="hidden text-sm text-[#7e8f86] sm:block">{n.lessonTitle}</span>
                        <span className="shrink-0 text-sm font-bold text-[#9fb2a8]">
                          {n.belt?.name ?? "No belt yet"} · Lv {n.level + 1}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        )}

        <p className="mt-12 max-w-[56ch] text-sm leading-relaxed text-[#7e8f86]">
          Levels update themselves as ninjas check in after each level. Nicknames only, data in Canada — no family emails, no scores.
        </p>
      </div>
    </main>
  );
}
