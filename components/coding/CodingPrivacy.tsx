"use client";

/**
 * CODING-CENTRE PRIVACY NOTE (coding-centre spine — the PIPEDA variant, see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * A coding centre is a PRIVATE BUSINESS, so PIPEDA (federal) governs, not the school laws the board docs cover.
 * This is a plain-language note a centre can show or print for families. Claims mirror the committed board docs
 * (docs/board/*) so nothing here over-states what Protégé does. On screen it matches the /coding dark look; it
 * prints clean black-on-white. See also ParentNote.tsx (the per-child takeaway).
 */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-9 print:mt-6">
      <h2 className="font-[family-name:var(--font-fraunces)] text-xl font-semibold text-[#e8ede3] print:text-black">{title}</h2>
      <div className="mt-2 space-y-2 text-[15px] leading-relaxed text-[#9fb2a8] print:text-neutral-800">{children}</div>
    </section>
  );
}

export function CodingPrivacy() {
  return (
    <main
      className="relative min-h-dvh text-[#e8ede3] print:bg-white print:text-black"
      style={{ background: "radial-gradient(90% 60% at 50% -10%, #16261f 0%, #0d1613 55%)", fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}
    >
      <div className="relative mx-auto max-w-[760px] px-6 py-14 sm:px-10 sm:py-20 print:py-0">
        <div className="flex items-center justify-between gap-4 print:hidden">
          <p className="font-[family-name:var(--font-fraunces)] text-lg font-semibold tracking-tight text-[#e8ede3]">Protégé</p>
          <button type="button" onClick={() => window.print()} className="rounded-xl border border-white/15 px-4 py-2 text-sm font-bold text-[#cfe0d6] transition-colors hover:border-white/30 hover:bg-white/5">
            Print this
          </button>
        </div>

        <h1 className="mt-12 font-[family-name:var(--font-fraunces)] text-3xl leading-[1.12] font-semibold tracking-tight text-[#e8ede3] print:mt-0 print:text-black sm:text-4xl">
          Protégé at your centre — privacy, in plain language
        </h1>
        <p className="mt-5 text-lg leading-relaxed text-[#9fb2a8] print:text-neutral-800">
          Protégé is where a kid teaches a confused cartoon creature called Gloam the idea they just coded — they explain it in their own words, and Gloam asks questions until it gets it. Here&apos;s exactly what Protégé does and doesn&apos;t keep. Because a coding centre is a private business, Canada&apos;s <span className="text-[#e8ede3] print:text-black">PIPEDA</span> is the law that applies.
        </p>

        <Section title="What Protégé keeps">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>A <span className="text-[#e8ede3] print:text-black">nickname</span> the kid picks (we ask them not to use their real name).</li>
            <li>A <span className="text-[#e8ede3] print:text-black">secret set of pictures</span> to sign in, stored scrambled.</li>
            <li>What the kid <span className="text-[#e8ede3] print:text-black">writes to Gloam</span>, and Gloam&apos;s replies.</li>
            <li>Gloam&apos;s estimate of how well each idea was explained — <span className="text-[#e8ede3] print:text-black">not a score or a mark</span>; a sensei can correct it.</li>
            <li>Any accessibility settings the kid chooses (bigger text, read-aloud), and the dates and times they used it.</li>
          </ul>
        </Section>

        <Section title="What Protégé never collects">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>No real names, no birthdays, no addresses.</li>
            <li><span className="text-[#e8ede3] print:text-black">No family emails.</span> Protégé doesn&apos;t ask for a parent&apos;s contact — the centre hands or shows the parent note itself.</li>
            <li>No ads, no trackers, no third-party scripts, no selling of anything.</li>
            <li>No voice leaves the device. If a kid uses voice typing or read-aloud, it happens on their own device and is never sent anywhere or saved.</li>
          </ul>
        </Section>

        <Section title="Where it lives">
          <p>Protégé stores its information in <span className="text-[#e8ede3] print:text-black">Canada</span> (the app on Vercel, the database on Turso, both in a Canadian region). When Gloam needs to answer, what the kid just wrote and the last few messages go to the AI (Claude, by Anthropic, in the United States) with the lesson — <span className="text-[#e8ede3] print:text-black">never the nickname or anything that says who the kid is</span>. By default Anthropic doesn&apos;t use it to train its AI.</p>
        </Section>

        <Section title="The AI, and younger kids">
          <p>For ages 13 and up, Gloam is a live AI the kid teaches, with safeguards. For <span className="text-[#e8ede3] print:text-black">kids under 13, no live AI ever teaches them</span> — they meet a Gloam whose lines a grown-up prepared and approved ahead of time. The one AI that ever sees a younger kid&apos;s message is a <span className="text-[#e8ede3] print:text-black">safety-only check</span> — it looks for a kid who might be in trouble so staff can help, never to teach or to write Gloam&apos;s reply.</p>
        </Section>

        <Section title="How long, and your rights">
          <p>Information is deleted on a schedule once a centre stops using it. A parent can ask to see what Protégé keeps about their child, to correct it, or to have it deleted — just ask the centre, which can do it in the centre tools. Questions or a complaint can also go to the Office of the Privacy Commissioner of Canada.</p>
        </Section>

        <p className="mt-12 border-t border-white/10 pt-6 text-sm text-[#7e8f86] print:mt-8 print:border-neutral-300 print:text-neutral-500">
          Protégé is open-source. This note describes how it is built to work; a centre fills in its own contact details before handing it to a family.
        </p>
      </div>
    </main>
  );
}
