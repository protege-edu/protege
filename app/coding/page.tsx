import type { Metadata } from "next";
import Link from "next/link";
import { CODING_LESSONS } from "@/lib/lesson";

export const metadata: Metadata = {
  title: "Protégé for coding centres",
  description: "Kids teach Gloam the coding idea they just learned.",
  robots: { index: false, follow: false }, // not a public page — centres bookmark it; schools never see it
};

/**
 * The coding-centre home: ONE memorable URL (protegedu.com/coding) so staff never touch a raw link.
 * A warm menu of the built-in coding lessons, each a kid teaching Gloam. NOT linked from the public homepage,
 * so a visiting school never sees anything coding-centre. See CLAUDE.md "CODING-CENTRE PROTÉGÉ".
 */
export default function CodingHome() {
  return (
    <main
      className="min-h-dvh text-[#e8ede3]"
      style={{ background: "radial-gradient(120% 80% at 50% -10%, #1c3029 0%, #0d1613 60%)", fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}
    >
      <div className="mx-auto max-w-[920px] px-6 py-14 sm:px-10 sm:py-20">
        <p className="font-[family-name:var(--font-fraunces)] text-lg font-semibold tracking-tight text-[#e8ede3]">Protégé</p>

        <h1 className="mt-10 max-w-[18ch] font-[family-name:var(--font-fraunces)] text-4xl leading-[1.08] font-semibold tracking-tight text-[#e8ede3] sm:text-5xl">
          Your ninjas build code. Here, they <span className="text-[#f4b740]">teach it.</span>
        </h1>
        <p className="mt-5 max-w-[56ch] text-lg leading-relaxed text-[#9fb2a8]">
          After a kid finishes a level, they spend one or two minutes teaching <span className="text-[#e8ede3]">Gloam</span> — a curious little creature that only learns when a kid explains an idea in their own words. It proves they actually get it, and you print the family a note. Pick a lesson to try it.
        </p>

        <div className="mt-12 grid gap-4 sm:grid-cols-2">
          {CODING_LESSONS.map((l, i) => (
            <Link
              key={l.id}
              href={`/practice?lesson=${encodeURIComponent(l.id)}`}
              className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-6 transition-all hover:-translate-y-0.5 hover:border-[#f4b740]/40 hover:bg-white/[0.06]"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-6 -top-10 h-32 w-24 bg-contain bg-center bg-no-repeat opacity-45 transition-opacity group-hover:opacity-80"
                style={{ backgroundImage: "url(/art/teacher/lantern.webp)" }}
              />
              <span className="text-xs font-bold tracking-widest text-[#8a9b92] uppercase">Lesson {i + 1}</span>
              <h2 className="mt-2 max-w-[14ch] font-[family-name:var(--font-fraunces)] text-2xl font-semibold text-[#e8ede3]">{l.title}</h2>
              <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-[#f4b740]">
                a 1–2 minute teach
                <span className="transition-transform group-hover:translate-x-0.5">→</span>
              </span>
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
