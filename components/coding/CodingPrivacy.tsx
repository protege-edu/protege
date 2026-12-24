"use client";

import { CodingSky } from "./CodingSky";
import { Wordmark } from "@/components/ui/Logo";
import { InkButton } from "@/components/ui/InkButton";

/**
 * CODING-CENTRE PRIVACY NOTE (coding-centre spine — the PIPEDA variant, see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * A coding centre is a PRIVATE BUSINESS, so PIPEDA (federal) governs, not the school laws the board docs cover.
 * This is a plain-language note a centre can show or print for families. Claims mirror the committed board docs
 * (docs/board/*) so nothing here over-states what Protégé does.
 *
 * VISUAL: on screen it matches the /coding look — the shared CodingSky, MOONMIST ink, WARM CORAL accent (never
 * gold). It prints clean black-on-white (the sky + chrome are print:hidden). See also ParentNote.tsx.
 */
const CORAL = "#e07a62";
const INK = "#d3ddd6";
const DIM = "#8a9b91";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-9 print:mt-6">
      <h2 className="font-[family-name:var(--font-fraunces)] text-xl font-semibold print:text-black" style={{ color: INK }}>
        {title}
      </h2>
      <div className="mt-2 space-y-2 text-[15px] leading-relaxed print:text-neutral-800" style={{ color: DIM }}>
        {children}
      </div>
    </section>
  );
}

export function CodingPrivacy() {
  return (
    <main className="relative min-h-dvh overflow-hidden print:bg-white print:text-black" style={{ color: INK, fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}>
      <div className="print:hidden">
        <CodingSky />
      </div>

      <div className="relative z-10 mx-auto max-w-[760px] px-6 py-14 sm:px-10 sm:py-20 print:py-0">
        <div className="flex items-center justify-between gap-4 print:hidden">
          <Wordmark tone="dark" className="text-[1.5rem]" />
          <InkButton variant="quiet" onClick={() => window.print()}>
            Print this
          </InkButton>
        </div>

        {/* on screen: a warm handwritten heading; in print: clean black Fraunces (print:hidden swaps them) */}
        <h1 className="voice mt-12 max-w-[20ch] text-[2.1rem] leading-[1.1] print:hidden sm:text-[2.6rem]" style={{ ["--casual" as string]: 1, ["--voice-weight" as string]: 800, ["--slant" as string]: -3, color: INK }}>
          Protégé at your centre — <span style={{ color: CORAL }}>privacy, in plain language.</span>
        </h1>
        <h1 className="hidden font-[family-name:var(--font-fraunces)] text-[1.9rem] leading-[1.12] font-semibold tracking-[-0.01em] text-black print:mt-0 print:block">
          Protégé at your centre — privacy, in plain language
        </h1>
        <p className="mt-5 text-lg leading-relaxed print:text-neutral-800" style={{ color: DIM }}>
          Protégé is where a kid teaches a confused, curious little creature called Gloam the idea they just coded — they explain it in their own words, and Gloam asks questions until it gets it. Here&apos;s exactly what Protégé does and doesn&apos;t keep. Because a coding centre is a private business, Canada&apos;s{" "}
          <span className="print:text-black" style={{ color: INK }}>
            PIPEDA
          </span>{" "}
          is the law that applies.
        </p>

        <Section title="What Protégé keeps">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              A{" "}
              <span className="print:text-black" style={{ color: INK }}>
                nickname
              </span>{" "}
              the kid picks (we ask them not to use their real name).
            </li>
            <li>
              A{" "}
              <span className="print:text-black" style={{ color: INK }}>
                secret set of pictures
              </span>{" "}
              to sign in, stored scrambled.
            </li>
            <li>
              What the kid{" "}
              <span className="print:text-black" style={{ color: INK }}>
                writes to Gloam
              </span>
              , and Gloam&apos;s replies.
            </li>
            <li>
              Gloam&apos;s estimate of how well each idea was explained —{" "}
              <span className="print:text-black" style={{ color: INK }}>
                not a score or a mark
              </span>
              ; a sensei can correct it.
            </li>
            <li>Any accessibility settings the kid chooses (bigger text, read-aloud), and the dates and times they used it.</li>
          </ul>
        </Section>

        <Section title="What Protégé never collects">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>No real names, no birthdays, no addresses.</li>
            <li>
              <span className="print:text-black" style={{ color: INK }}>
                No family emails.
              </span>{" "}
              Protégé doesn&apos;t ask for a parent&apos;s contact — the centre hands or shows the parent note itself.
            </li>
            <li>No ads, no trackers, no third-party scripts, no selling of anything.</li>
            <li>No voice leaves the device. If a kid uses voice typing or read-aloud, it happens on their own device and is never sent anywhere or saved.</li>
          </ul>
        </Section>

        <Section title="Where it lives">
          <p>
            Protégé stores its information in{" "}
            <span className="print:text-black" style={{ color: INK }}>
              Canada
            </span>{" "}
            (the app on Vercel, the database on Turso, both in a Canadian region). When Gloam needs to answer, what the kid just wrote and the last few messages go to the AI (Claude, by Anthropic, in the United States) with the lesson —{" "}
            <span className="print:text-black" style={{ color: INK }}>
              never the nickname or anything that says who the kid is
            </span>
            . By default Anthropic doesn&apos;t use it to train its AI.
          </p>
        </Section>

        <Section title="The AI, and how we turn it on">
          <p>
            Gloam can be a <span className="print:text-black" style={{ color: INK }}>live AI</span> (Claude, by Anthropic) that a ninja teaches. But it is{" "}
            <span className="print:text-black" style={{ color: INK }}>off by default</span>, and the centre turns it on for one ninja at a time — and only with that family&apos;s consent. Until it&apos;s turned on, Gloam runs on lines a grown-up prepared and approved ahead of time (no live AI at all).
          </p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>The littlest ninjas (ages 5–7) are <span className="print:text-black" style={{ color: INK }}>always</span> the prepared Gloam — no live AI, ever.</li>
            <li>For a ninja under 13, live Gloam is turned on <span className="print:text-black" style={{ color: INK }}>only after a parent says yes</span>; the centre records that consent (no emails or names collected). A sensei can turn it back off at any time.</li>
            <li>When Gloam is live, the ninja&apos;s nickname and anything that could say who they are is <span className="print:text-black" style={{ color: INK }}>never sent to the AI</span>. Gloam stays on the coding lesson, and anything concerning a kid writes is flagged for a sensei.</li>
          </ul>
        </Section>

        <Section title="How long, and your rights">
          <p>
            Information is deleted on a schedule once a centre stops using it. A parent can ask to see what Protégé keeps about their child, to correct it, or to have it deleted — just ask the centre, which can do it in the centre tools, or email Protégé at <span className="print:text-black" style={{ color: INK }}>privacy@protegedu.com</span>. Questions or a complaint can also go to the Office of the Privacy Commissioner of Canada.
          </p>
        </Section>

        <p className="mt-12 border-t pt-6 text-[13px] print:mt-8 print:border-neutral-300 print:text-neutral-500" style={{ borderColor: "rgba(211,221,214,0.1)", color: DIM }}>
          Protégé is open-source. This note describes how it is built to work; a centre fills in its own contact details before handing it to a family.
        </p>
      </div>
    </main>
  );
}
