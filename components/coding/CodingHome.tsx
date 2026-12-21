"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useCalmMotion } from "@/lib/useCalmMotion";

/**
 * The coding-centre landing (protegedu.com/coding) — the centre's FIRST impression, so it has to stun.
 * Painted Gloam (FLUX, /art/teacher/gloam.webp) + glowing painted lanterns (/art/teacher/lantern.webp),
 * brought to life in code (breathing glow, gentle bob). Reuses the real painted assets — never raw SVG art.
 * See CLAUDE.md "CODING-CENTRE PROTÉGÉ". Reduced-motion safe.
 */
export function CodingHome({ lessons }: { lessons: { id: string; title: string }[] }) {
  const calm = useCalmMotion();
  return (
    <main className="relative min-h-dvh overflow-hidden text-[#e8ede3]" style={{ background: "radial-gradient(120% 80% at 70% -10%, #1c3029 0%, #0d1613 58%)", fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}>
      {/* drifting fireflies */}
      {!calm &&
        FIREFLIES.map((f, i) => (
          <motion.span
            key={i}
            aria-hidden="true"
            className="pointer-events-none absolute h-[3px] w-[3px] rounded-full"
            style={{ left: `${f.x}%`, top: `${f.y}%`, background: "#f4b740", boxShadow: "0 0 6px 1px rgba(244,183,64,0.7)" }}
            animate={{ x: [0, f.dx, 0], y: [0, f.dy, 0], opacity: [0, 0.9, 0] }}
            transition={{ duration: f.dur, delay: f.delay, repeat: Infinity, ease: "easeInOut" }}
          />
        ))}

      <div className="relative mx-auto max-w-[980px] px-6 py-12 sm:px-10 sm:py-16">
        <p className="font-[family-name:var(--font-fraunces)] text-lg font-semibold tracking-tight text-[#e8ede3]">Protégé</p>

        {/* hero: words + the painted Gloam */}
        <div className="mt-10 flex flex-col items-start gap-6 sm:mt-14 sm:flex-row sm:items-center sm:gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="max-w-[16ch] font-[family-name:var(--font-fraunces)] text-4xl leading-[1.06] font-semibold tracking-tight text-[#e8ede3] sm:text-[3.4rem]">
              Your ninjas build code. Here, they <span className="text-[#f4b740]">teach it.</span>
            </h1>
            <p className="mt-5 max-w-[52ch] text-lg leading-relaxed text-[#9fb2a8]">
              After a kid finishes a level, they spend one or two minutes teaching <span className="text-[#e8ede3]">Gloam</span> — a curious creature that only learns when a kid explains an idea in their own words. It proves they really get it, and you print the family a note.
            </p>
          </div>
          <Gloam calm={calm} />
        </div>

        <h2 className="mt-14 text-xs font-bold tracking-widest text-[#8a9b92] uppercase">Pick a lesson to try it</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {lessons.map((l, i) => (
            <Link
              key={l.id}
              href={`/practice?lesson=${encodeURIComponent(l.id)}`}
              className="group relative flex min-h-[9.5rem] flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition-all hover:-translate-y-1 hover:border-[#f4b740]/45 hover:bg-white/[0.07]"
            >
              <CardLantern calm={calm} />
              <span className="relative text-[11px] font-bold tracking-widest text-[#8a9b92] uppercase">Lesson {i + 1}</span>
              <div className="relative">
                <h3 className="max-w-[12ch] font-[family-name:var(--font-fraunces)] text-xl leading-snug font-semibold text-[#e8ede3]">{l.title}</h3>
                <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-[#f4b740]">
                  a 1–2 minute teach
                  <span className="transition-transform group-hover:translate-x-0.5">→</span>
                </span>
              </div>
            </Link>
          ))}
        </div>

        <div className="mt-14 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-white/10 pt-8 text-sm text-[#8a9b92]">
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

const FIREFLIES = [
  { x: 20, y: 24, dx: 14, dy: -10, dur: 8, delay: 0 },
  { x: 58, y: 16, dx: -12, dy: 12, dur: 9, delay: 1.4 },
  { x: 78, y: 32, dx: 10, dy: 14, dur: 7.5, delay: 0.7 },
  { x: 40, y: 40, dx: 8, dy: -14, dur: 10, delay: 2.6 },
  { x: 88, y: 20, dx: -10, dy: -8, dur: 8.5, delay: 3.2 },
];

/** the painted Gloam (FLUX), with a breathing lantern glow + a gentle bob */
function Gloam({ calm }: { calm: boolean }) {
  return (
    <div className="relative hidden h-[240px] w-[150px] shrink-0 sm:block" aria-hidden="true">
      <motion.div
        className="pointer-events-none absolute left-1/2 top-[-4%] h-[38%] w-[90%] -translate-x-1/2 rounded-full"
        style={{ background: "radial-gradient(circle, rgba(255,206,94,0.55) 0%, rgba(244,183,64,0.28) 42%, transparent 72%)", filter: "blur(8px)" }}
        animate={calm ? { opacity: 0.7 } : { opacity: [0.55, 0.9, 0.55], scale: [1, 1.08, 1] }}
        transition={calm ? undefined : { duration: 5, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="relative h-full w-full bg-contain bg-bottom bg-no-repeat"
        style={{ backgroundImage: "url(/art/teacher/gloam.webp)" }}
        animate={calm ? undefined : { y: [0, -5, 0] }}
        transition={calm ? undefined : { duration: 4.6, repeat: Infinity, ease: "easeInOut" }}
      />
    </div>
  );
}

/** a painted lantern tucked in the card corner, glowing */
function CardLantern({ calm }: { calm: boolean }) {
  return (
    <div className="pointer-events-none absolute -right-3 -top-6 h-28 w-20" aria-hidden="true">
      <motion.div
        className="absolute left-1/2 top-[38%] h-[46%] w-[120%] -translate-x-1/2 rounded-full"
        style={{ background: "radial-gradient(circle, rgba(244,183,64,0.4) 0%, transparent 70%)", filter: "blur(5px)" }}
        animate={calm ? { opacity: 0.6 } : { opacity: [0.4, 0.75, 0.4] }}
        transition={calm ? undefined : { duration: 4, repeat: Infinity, ease: "easeInOut" }}
      />
      <div className="relative h-full w-full bg-contain bg-center bg-no-repeat opacity-85 transition-opacity group-hover:opacity-100" style={{ backgroundImage: "url(/art/teacher/lantern.webp)" }} />
    </div>
  );
}
