"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { BELTS } from "@/lib/coding/belts";
import { GloamGreeter } from "./GloamGreeter";

/**
 * THE BELT PATH (coding-centre — point 3 "belt-ups", see CLAUDE.md "CODING-CENTRE PROTÉGÉ" / IMMERSIVE REDESIGN).
 * A coding centre runs on BELTS. Each belt is a milestone ceremony: teach Gloam every idea in it to earn it.
 * Immersive painted-valley world with the big living Gloam, belts drawn as bold colour bands, lessons as tappable
 * chips. Maps our built-in lessons onto a centre's real progression (block → JavaScript → Unity). No core-loop
 * changes — each chip launches the existing teach loop. Belt data is shared from lib/coding/belts.ts.
 */
export function BeltPath({ lessons }: { lessons: { id: string; title: string }[] }) {
  const titleOf = (id: string) => lessons.find((l) => l.id === id)?.title ?? id;
  return (
    <main className="relative min-h-dvh overflow-hidden text-[#f3f0e6]" style={{ fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}>
      <div aria-hidden className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url(/art/senior/journey-0-lit.webp)" }} />
      <div aria-hidden className="absolute inset-0" style={{ background: "radial-gradient(80% 60% at 50% 20%, rgba(10,18,14,0.1) 0%, rgba(9,15,12,0.82) 60%, rgba(7,12,10,0.97) 100%)" }} />
      {Array.from({ length: 8 }).map((_, i) => (
        <motion.span key={i} aria-hidden className="absolute h-1.5 w-1.5 rounded-full bg-[#ffd98a]" style={{ left: `${10 + i * 11}%`, top: `${18 + ((i * 31) % 40)}%`, filter: "blur(0.5px)" }} animate={{ y: [0, -22, 0], opacity: [0.12, 0.75, 0.12] }} transition={{ duration: 4 + (i % 4), repeat: Infinity, delay: i * 0.5, ease: "easeInOut" }} />
      ))}

      <div className="relative z-10 mx-auto max-w-[760px] px-5 py-10 sm:py-14">
        <div className="flex items-center justify-between">
          <Link href="/coding" className="text-sm font-bold text-[#a9bcae] underline-offset-4 transition-colors hover:text-[#f3f0e6] hover:underline">← back</Link>
        </div>

        <div className="mt-2 flex flex-col items-center text-center">
          <div className="relative w-[min(44vw,190px)]">
            <div aria-hidden className="absolute inset-0 -z-10" style={{ background: "radial-gradient(45% 42% at 50% 46%, rgba(255,186,92,0.38), transparent 72%)", transform: "scale(1.5)" }} />
            <GloamGreeter mood="curious" className="w-full drop-shadow-[0_18px_40px_rgba(0,0,0,0.5)]" />
          </div>
          <h1 className="mt-1 font-[family-name:var(--font-fraunces)] text-3xl leading-tight font-semibold sm:text-4xl">
            Earn every belt by <span className="text-[#ffcf6b]">teaching.</span>
          </h1>
          <p className="mt-2 max-w-[34ch] text-base text-[#d8e0d2]">A level is a quick check-in. A belt-up is the big one — teach Gloam the whole belt.</p>
        </div>

        <div className="mt-10 space-y-4">
          {BELTS.map((belt, b) => (
            <motion.div
              key={belt.name}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: b * 0.06 }}
              className="overflow-hidden rounded-2xl border border-white/10 bg-[#0b1310]/75 backdrop-blur-sm"
            >
              {/* the belt itself: a bold colour band */}
              <div className="flex items-center gap-3 px-5 py-3" style={{ background: `linear-gradient(90deg, ${belt.swatch}22, transparent 60%)` }}>
                <span aria-hidden className="h-6 w-14 shrink-0 rounded-md border border-black/25 shadow-inner" style={{ background: belt.swatch }} />
                <div>
                  <h2 className="font-[family-name:var(--font-fraunces)] text-xl font-semibold text-[#f3f0e6]">{belt.name}</h2>
                  <p className="text-[13px] text-[#9fb2a8]">{belt.theme}</p>
                </div>
              </div>

              <div className="px-5 pb-5 pt-1">
                {belt.soon ? (
                  <p className="text-[15px] leading-relaxed text-[#8ba093]">The same teach loop keeps going into JavaScript, then Unity. We build these with your centre as ninjas reach them.</p>
                ) : (
                  <>
                    <div className="flex flex-wrap gap-2">
                      {belt.lessonIds.map((id) => (
                        <Link key={id} href={`/practice?lesson=${encodeURIComponent(id)}`} className="group inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-4 py-2.5 text-[15px] font-semibold text-[#f3f0e6] transition-all hover:-translate-y-0.5 hover:border-[#f4b740]/50 hover:bg-white/[0.08]">
                          {titleOf(id)}
                          <span className="text-[#ffcf6b] transition-transform group-hover:translate-x-0.5">→</span>
                        </Link>
                      ))}
                    </div>
                    <p className="mt-3 text-[13px] font-semibold text-[#8ba093]">Belt-up: teach all {belt.lessonIds.length} {belt.lessonIds.length === 1 ? "idea" : "ideas"} to earn it.</p>
                  </>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </main>
  );
}
