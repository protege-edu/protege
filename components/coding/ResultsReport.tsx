"use client";

import Link from "next/link";
import { motion } from "motion/react";
import type { CentreReport } from "@/lib/coding/report";
import { CodingSky } from "./CodingSky";
import { Wordmark } from "@/components/ui/Logo";
import { Sheet } from "@/components/ui/Sheet";
import { InkButton } from "@/components/ui/InkButton";

/**
 * THE CENTRE RESULTS REPORT (coding-centre — the HQ evidence, see CODING-CENTRE.md "GO-TO-MARKET PLAN").
 * A premium ONE-PAGE report a director prints / saves as PDF and attaches to the HQ email. On screen it's the
 * warm storybook idiom (CodingSky, Wordmark, painted Sheets, coral accent — never gold). It PRINTS clean
 * black-on-white (print: styles, like ParentNote / CodingPrivacy) so it reads like a real report, not a game
 * screenshot. Every number comes from centreReport(), derived honestly from real usage — nothing invented.
 */
const INK = "#d3ddd6";
const DIM = "#9fb2a8";
const CORAL = "#e07a62";

export function ResultsReport({ report, date }: { report: CentreReport; date: string }) {
  const totalForBelts = report.belts.reduce((s, b) => s + b.count, 0) || 1;

  return (
    <main id="results-report" className="relative min-h-dvh overflow-hidden print:min-h-0 print:bg-white" style={{ color: INK, fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}>
      {/* Print overrides: inline light colors beat Tailwind classes, so force a clean black-on-white sheet in print. */}
      <style>{`
        @media print {
          #results-report, #results-report * { color: #1a1a1a !important; background: transparent !important; box-shadow: none !important; }
          #results-report { background: #fff !important; }
          #results-report .rr-accent { color: #b24a32 !important; }
          #results-report .rr-dim { color: #5c5c5c !important; }
          #results-report .rr-rule { border-color: rgba(0,0,0,0.15) !important; }
          #results-report .rr-bar-track { background: #fff !important; border: 1px solid rgba(0,0,0,0.25) !important; }
          #results-report .rr-bar-fill { background: #3a3a3a !important; opacity: 1 !important; }
          #results-report svg { display: none !important; }
        }
      `}</style>
      <div className="print:hidden">
        <CodingSky fireflies={5} />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-[860px] px-6 py-9 sm:px-10 sm:py-12 print:max-w-none print:px-0 print:py-0">
        {/* on-screen top bar — hidden in print */}
        <header className="flex items-center justify-between print:hidden">
          <Wordmark tone="dark" className="text-[1.4rem]" />
          <div className="flex items-center gap-3">
            <Link href="/coding/dojo" className="text-[13px] font-semibold underline-offset-4 hover:underline" style={{ color: DIM }}>
              back to your dojo
            </Link>
            <InkButton onClick={() => window.print()}>Print / save as PDF</InkButton>
          </div>
        </header>

        {/* the printable sheet */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="mt-8 print:mt-0"
        >
          <Sheet tone="night" radius={22} className="w-full print:[&_svg]:hidden" bodyClassName="p-6 sm:p-10 print:p-0">
            {/* report masthead */}
            <div className="rr-rule flex flex-wrap items-end justify-between gap-4 border-b pb-6" style={{ borderColor: "rgba(211,221,214,0.14)" }}>
              <div>
                <p className="rr-accent text-[12px] font-semibold tracking-[0.18em] uppercase" style={{ color: "rgba(224,122,98,0.85)" }}>
                  Centre results report
                </p>
                <h1 className="mt-1.5 font-[family-name:var(--font-fraunces)] text-[2rem] leading-[1.05] font-semibold sm:text-[2.4rem]" style={{ color: INK }}>
                  {report.director}&rsquo;s dojo
                </h1>
              </div>
              <div className="text-right">
                <span className="flex items-center justify-end gap-2 font-[family-name:var(--font-fraunces)] text-lg font-semibold" style={{ color: INK }}>
                  Protégé
                </span>
                <p className="rr-dim text-[13px]" style={{ color: DIM }}>
                  {date}
                </p>
              </div>
            </div>

            {report.empty ? (
              <p className="rr-dim mt-8 text-[15px] leading-relaxed" style={{ color: DIM }}>
                No ninjas have checked in yet. Once kids start teaching Gloam after their levels, this report fills in
                automatically — check-ins done, belts reached, and ideas explained — with nothing to set up.
              </p>
            ) : (
              <>
                {/* the big honest numbers */}
                <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-7 sm:grid-cols-4">
                  <Stat label="Ninjas" value={report.ninjas} sub={`across ${report.dojos} ${report.dojos === 1 ? "dojo" : "dojos"}`} />
                  <Stat label="Active ninjas" value={report.active} sub="checked in or seen recently" />
                  <Stat label="Check-ins" value={report.checkIns} sub="level teaches completed" accent />
                  <Stat label="Ideas taught" value={report.ideasTaught} sub="explained all the way" />
                </div>

                {/* belt distribution */}
                <div className="mt-10">
                  <h2 className="font-[family-name:var(--font-fraunces)] text-lg font-semibold" style={{ color: INK }}>
                    Belts reached
                  </h2>
                  <p className="rr-dim mt-1 text-[13px]" style={{ color: DIM }}>
                    Where each ninja is on the belt path — their highest belt so far.
                  </p>
                  <div className="mt-4 space-y-2.5">
                    {report.belts.map((b) => {
                      const pct = Math.round((b.count / totalForBelts) * 100);
                      return (
                        <div key={b.name} className="flex items-center gap-3">
                          <span className="w-[108px] shrink-0 text-[13px] font-semibold" style={{ color: INK }}>
                            {b.name}
                          </span>
                          <span className="rr-bar-track relative h-2.5 flex-1 overflow-hidden rounded-full" style={{ background: "rgba(211,221,214,0.1)" }}>
                            <span
                              className="rr-bar-fill absolute inset-y-0 left-0 rounded-full"
                              style={{ width: `${Math.max(b.count ? 6 : 0, pct)}%`, background: b.swatch, opacity: b.swatch === "#eef1ec" ? 0.9 : 1 }}
                            />
                          </span>
                          <span className="w-10 shrink-0 text-right text-[13px] font-semibold tabular-nums" style={{ color: b.count ? CORAL : DIM }}>
                            {b.count}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* per-dojo breakdown */}
                {report.perDojo.length > 1 && (
                  <div className="mt-10">
                    <h2 className="font-[family-name:var(--font-fraunces)] text-lg font-semibold" style={{ color: INK }}>
                      By dojo
                    </h2>
                    <div className="rr-rule mt-3 overflow-hidden rounded-xl border" style={{ borderColor: "rgba(211,221,214,0.12)" }}>
                      <table className="w-full border-collapse text-[14px]">
                        <thead>
                          <tr className="rr-dim text-left" style={{ color: DIM }}>
                            <Th>Dojo</Th>
                            <Th right>Ninjas</Th>
                            <Th right>Active</Th>
                            <Th right>Check-ins</Th>
                            <Th right>Ideas</Th>
                          </tr>
                        </thead>
                        <tbody>
                          {report.perDojo.map((d) => (
                            <tr key={d.id} className="rr-rule border-t" style={{ borderColor: "rgba(211,221,214,0.09)" }}>
                              <Td bold>{d.name}</Td>
                              <Td right>{d.ninjas}</Td>
                              <Td right>{d.active}</Td>
                              <Td right accent>{d.checkIns}</Td>
                              <Td right>{d.ideasTaught}</Td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* the honest footer: what this means + what we don't collect */}
            <p className="rr-rule rr-dim mt-10 border-t pt-5 text-[12.5px] leading-relaxed" style={{ borderColor: "rgba(211,221,214,0.12)", color: DIM }}>
              Each check-in is a ninja teaching Gloam a coding idea in their own words after finishing a level — proof
              they truly understood it, not just clicked through. A short family note is available after every
              check-in for the centre to hand over. Nicknames only, no scores, no grading, and no family emails —
              data stays in Canada.
            </p>
          </Sheet>
        </motion.section>
      </div>
    </main>
  );
}

function Stat({ label, value, sub, accent }: { label: string; value: number; sub: string; accent?: boolean }) {
  return (
    <div>
      <p className={`font-[family-name:var(--font-fraunces)] text-[2.6rem] leading-none font-semibold tabular-nums ${accent ? "rr-accent" : ""}`} style={{ color: accent ? CORAL : "#e8ede3" }}>
        {value.toLocaleString()}
      </p>
      <p className="mt-2 text-[13px] font-semibold" style={{ color: "#d3ddd6" }}>
        {label}
      </p>
      <p className="rr-dim text-[12px] leading-snug" style={{ color: "#9fb2a8" }}>
        {sub}
      </p>
    </div>
  );
}

function Th({ children, right }: { children: React.ReactNode; right?: boolean }) {
  return <th className={`px-3.5 py-2.5 text-[12px] font-semibold tracking-wide uppercase ${right ? "text-right" : "text-left"}`}>{children}</th>;
}
function Td({ children, right, bold, accent }: { children: React.ReactNode; right?: boolean; bold?: boolean; accent?: boolean }) {
  return (
    <td
      className={`px-3.5 py-2.5 tabular-nums ${accent ? "rr-accent" : !bold ? "rr-dim" : ""} ${right ? "text-right" : "text-left"} ${bold ? "font-semibold" : ""}`}
      style={{ color: accent ? CORAL : bold ? "#d3ddd6" : "#9fb2a8" }}
    >
      {children}
    </td>
  );
}
