"use client";

import Link from "next/link";
import type { CentreReport } from "@/lib/coding/report";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/teacher/kit";
import { Wordmark } from "@/components/ui/Logo";

/**
 * THE CENTRE RESULTS REPORT (coding-centre — the HQ evidence, see CODING-CENTRE.md "GO-TO-MARKET PLAN").
 * A premium ONE-PAGE report a director prints / saves as PDF and attaches to the HQ email. It uses the SAME light
 * "field journal" product theme (data-theme="teacher") as the director dashboard, so every management surface is
 * consistent, and it PRINTS clean black-on-white (print: styles). Every number comes from centreReport(), derived
 * honestly from real usage — nothing invented.
 */
export function ResultsReport({ report, date }: { report: CentreReport; date: string }) {
  const totalForBelts = report.belts.reduce((s, b) => s + b.count, 0) || 1;
  // the renewal argument, derived honestly: the share of ninjas still teaching Gloam (active = checked in / seen
  // recently). Teaching-to-learn is the retention thesis — kids who explain what they learned come back for the next belt.
  const activeRate = report.ninjas ? Math.round((report.active / report.ninjas) * 100) : 0;

  return (
    <div id="results-report" data-theme="teacher" className="min-h-dvh bg-[var(--t-bg)] print:min-h-0 print:bg-white">
      {/* Print overrides: a clean black-on-white sheet, like a real report, not a screen grab. */}
      <style>{`
        @media print {
          #results-report, #results-report * { color: #1a1a1a !important; background: transparent !important; box-shadow: none !important; }
          #results-report { background: #fff !important; }
          #results-report .rr-accent { color: #1f5a50 !important; }
          #results-report .rr-dim { color: #5c5c5c !important; }
          #results-report .rr-rule { border-color: rgba(0,0,0,0.15) !important; }
          #results-report .rr-bar-track { background: #fff !important; border: 1px solid rgba(0,0,0,0.25) !important; }
          #results-report .rr-bar-fill { background: #3a3a3a !important; opacity: 1 !important; }
          #results-report svg { display: none !important; }
          #results-report .rr-quote:empty { display: none !important; }
        }
        #results-report .rr-quote:empty:before { content: attr(data-placeholder); color: var(--t-dim, #8a8a8a); font-style: normal; }
      `}</style>

      <div className="mx-auto w-full max-w-[860px] px-5 pb-20 sm:px-8 print:max-w-none print:px-0 print:pb-0">
        {/* on-screen top bar — hidden in print */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-4 print:hidden">
          <Link href="/coding/dojo" className="inline-flex min-h-11 items-center text-lg text-ink" aria-label="Protégé, home">
            <Wordmark tone="light" />
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/coding/dojo" className="min-h-11 content-center rounded-md px-3 text-sm font-bold text-ink-dim hover:text-ink">
              Back to your dojo
            </Link>
            <Button onClick={() => window.print()}>Print / save as PDF</Button>
          </div>
        </header>

        {/* the printable sheet */}
        <div className="mt-8 print:mt-0">
          <Sheet tone="day" radius={18} className="w-full print:[&_svg]:hidden" bodyClassName="p-6 sm:p-10 print:p-0">
            {/* report masthead */}
            <div className="rr-rule flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
              <div>
                <p className="rr-accent text-[12px] font-semibold tracking-[0.18em] uppercase text-[var(--t-accent)]">Centre results report</p>
                <h1 className="mt-1.5 font-[family-name:var(--font-fraunces)] text-[2rem] leading-[1.05] font-semibold text-ink sm:text-[2.4rem]">{report.director}&rsquo;s dojo</h1>
              </div>
              <div className="text-right">
                <span className="inline-flex text-lg text-ink">
                  <Wordmark tone="light" />
                </span>
                <p className="rr-dim text-[13px] text-ink-dim">{date}</p>
              </div>
            </div>

            {report.empty ? (
              <p className="rr-dim mt-8 text-[15px] leading-relaxed text-ink-dim">
                No ninjas have checked in yet. Once kids start teaching Gloam after their levels, this report fills in automatically — check-ins done, belts reached, and ideas explained — with nothing to set up.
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

                {/* the renewal argument — what these numbers MEAN for a centre, not just that kids used it */}
                <div className="rr-rule mt-8 rounded-xl border border-line bg-chip/40 p-5 print:bg-transparent">
                  <p className="rr-accent text-[12px] font-semibold tracking-[0.16em] uppercase text-[var(--t-accent)]">Why this renews</p>
                  <p className="mt-1.5 max-w-[66ch] text-[15px] leading-relaxed text-ink">
                    <span className="font-semibold">{activeRate}% of your ninjas are still teaching Gloam.</span> The kids who can explain what they learned are the kids who come back for the next belt — and their families get a note home every time, in the child&rsquo;s own ideas. Teaching-to-learn is the retention that renews a centre.
                  </p>
                </div>

                {/* belt distribution */}
                <div className="mt-10">
                  <h2 className="font-[family-name:var(--font-fraunces)] text-lg font-semibold text-ink">Belts reached</h2>
                  <p className="rr-dim mt-1 text-[13px] text-ink-dim">Where each ninja is on the belt path — their highest belt so far.</p>
                  <div className="mt-4 space-y-2.5">
                    {report.belts.map((b) => {
                      const pct = Math.round((b.count / totalForBelts) * 100);
                      return (
                        <div key={b.name} className="flex items-center gap-3">
                          <span className="w-[108px] shrink-0 text-[13px] font-semibold text-ink">{b.name}</span>
                          <span className="rr-bar-track relative h-2.5 flex-1 overflow-hidden rounded-full border border-line bg-chip">
                            <span className="rr-bar-fill absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.max(b.count ? 6 : 0, pct)}%`, background: b.swatch, opacity: b.swatch === "#eef1ec" ? 0.9 : 1 }} />
                          </span>
                          <span className={`w-10 shrink-0 text-right text-[13px] font-semibold tabular-nums ${b.count ? "rr-accent text-[var(--t-accent)]" : "rr-dim text-ink-dim"}`}>{b.count}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* per-dojo breakdown */}
                {report.perDojo.length > 1 && (
                  <div className="mt-10">
                    <h2 className="font-[family-name:var(--font-fraunces)] text-lg font-semibold text-ink">By dojo</h2>
                    <div className="rr-rule mt-3 overflow-hidden rounded-xl border border-line">
                      <table className="w-full border-collapse text-[14px]">
                        <thead>
                          <tr className="rr-dim text-left text-ink-dim">
                            <Th>Dojo</Th>
                            <Th right>Ninjas</Th>
                            <Th right>Active</Th>
                            <Th right>Check-ins</Th>
                            <Th right>Ideas</Th>
                          </tr>
                        </thead>
                        <tbody>
                          {report.perDojo.map((d) => (
                            <tr key={d.id} className="rr-rule border-t border-line">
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
                {/* a pull-quote the director adds before printing — a sensei or family's own words (prints only if filled) */}
                <div className="mt-10">
                  <blockquote
                    contentEditable
                    suppressContentEditableWarning
                    data-placeholder="Add a word from a sensei or a family here (optional) — it prints on the report."
                    className="rr-quote rr-rule min-h-[46px] rounded-lg border border-dashed border-line px-4 py-3 text-[15px] leading-relaxed text-ink italic outline-none focus:border-[var(--t-accent)]"
                  />
                </div>
              </>
            )}

            {/* the honest footer */}
            <p className="rr-rule rr-dim mt-10 border-t border-line pt-5 text-[12.5px] leading-relaxed text-ink-dim">
              Each check-in is a ninja teaching Gloam a coding idea in their own words after finishing a level — proof they truly understood it, not just clicked through. A short family note is available after every check-in for the centre to hand over. Nicknames only, no scores, no grading, and no family emails — data stays in Canada.
            </p>
          </Sheet>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, sub, accent }: { label: string; value: number; sub: string; accent?: boolean }) {
  return (
    <div>
      <p className={`font-[family-name:var(--font-fraunces)] text-[2.6rem] leading-none font-semibold tabular-nums ${accent ? "rr-accent text-[var(--t-accent)]" : "text-ink"}`}>{value.toLocaleString()}</p>
      <p className="mt-2 text-[13px] font-semibold text-ink">{label}</p>
      <p className="rr-dim text-[12px] leading-snug text-ink-dim">{sub}</p>
    </div>
  );
}

function Th({ children, right }: { children: React.ReactNode; right?: boolean }) {
  return <th className={`px-3.5 py-2.5 text-[12px] font-semibold tracking-wide uppercase ${right ? "text-right" : "text-left"}`}>{children}</th>;
}
function Td({ children, right, bold, accent }: { children: React.ReactNode; right?: boolean; bold?: boolean; accent?: boolean }) {
  return <td className={`px-3.5 py-2.5 tabular-nums ${accent ? "rr-accent text-[var(--t-accent)]" : bold ? "font-semibold text-ink" : "rr-dim text-ink-dim"} ${right ? "text-right" : "text-left"}`}>{children}</td>;
}
