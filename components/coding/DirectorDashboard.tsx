"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import type { DojoClass } from "@/lib/teacher/dojo";
import { CodingSky } from "./CodingSky";
import { Wordmark } from "@/components/ui/Logo";
import { Sheet } from "@/components/ui/Sheet";

/**
 * THE DIRECTOR DASHBOARD (coding-centre spine — point 9, see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * A director (reused teacher) sees every ninja's belt + level at a glance, per dojo (reused class). The dojo
 * code is the class join code — shown big so staff put it on the laptops / read it to ninjas. Read-only view;
 * nicknames only, no scores, nothing personal.
 *
 * VISUAL: the shared CodingSky + the senior night-valley palette — MOONMIST ink, WARM CORAL accent (never
 * gold, gold means understanding only). A premium, professional reporting tool — head office judges this.
 */
const CORAL = "#e07a62";
const INK = "#d3ddd6";
const DIM = "#8a9b91";

export function DirectorDashboard({ director, dojos }: { director: string; dojos: DojoClass[] }) {
  const router = useRouter();
  return (
    <main className="relative min-h-dvh overflow-hidden" style={{ color: INK, fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}>
      <CodingSky />

      <div className="relative z-10 mx-auto w-full max-w-[920px] px-6 py-9 sm:px-10 sm:py-12">
        <header className="flex items-center justify-between gap-4">
          <Wordmark tone="dark" className="text-[1.5rem]" />
          <div className="flex items-center gap-4">
            <Link href="/coding/dojo/report" className="text-[13px] font-semibold underline-offset-4 transition-colors hover:underline" style={{ color: CORAL }}>
              Results report →
            </Link>
            <button type="button" onClick={() => router.push("/coding")} className="text-[13px] font-semibold underline-offset-4 transition-colors hover:underline" style={{ color: DIM }}>
              the lessons
            </button>
          </div>
        </header>

        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: "easeOut" }} className="mt-14 sm:mt-16">
          <h1 className="voice text-[2.3rem] leading-[1.06] sm:text-[3rem]" style={{ ["--casual" as string]: 1, ["--voice-weight" as string]: 800, ["--slant" as string]: -3, color: INK }}>
            your dojo, <span style={{ color: CORAL }}>{director}.</span>
          </h1>
          <p className="mt-5 max-w-[54ch] text-[1.05rem] leading-relaxed sm:text-lg" style={{ color: DIM }}>
            Every ninja&apos;s belt and level, at a glance. No grading, no scores — just where each kid is and what their next check-in is about.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/coding/dojo/report" className="text-[14px] font-semibold underline-offset-4 hover:underline" style={{ color: CORAL }}>
              Results report →
            </Link>
            <InviteButton />
          </div>
        </motion.section>

        {dojos.length === 0 ? (
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.1, ease: "easeOut" }} className="mt-12">
            <Sheet tone="night" radius={22} className="w-full" bodyClassName="p-5 sm:p-7">
              <p className="text-[15px] leading-relaxed" style={{ color: DIM }}>
                You don&apos;t have a dojo yet. Create one in{" "}
                <Link href="/teacher" className="font-semibold underline-offset-4 hover:underline" style={{ color: CORAL }}>
                  your centre tools
                </Link>{" "}
                — then ninjas join it with the code and start checking in.
              </p>
            </Sheet>
          </motion.div>
        ) : (
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.1, ease: "easeOut" }} className="mt-12 space-y-6">
            {dojos.map((d) => (
              <Sheet key={d.id} tone="night" radius={22} seed={d.id} className="w-full" bodyClassName="p-5 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-[family-name:var(--font-fraunces)] text-2xl font-semibold" style={{ color: INK }}>
                    {d.name}
                  </h2>
                  {d.code && (
                    <span className="inline-flex items-center gap-2.5 rounded-xl border px-3.5 py-2" style={{ borderColor: "rgba(224,122,98,0.35)", background: "rgba(224,122,98,0.12)" }}>
                      <span className="text-[11px] font-semibold tracking-widest uppercase" style={{ color: "rgba(224,122,98,0.8)" }}>
                        Dojo code
                      </span>
                      <span className="font-[family-name:var(--font-fraunces)] text-base tracking-wide tabular-nums" style={{ color: CORAL }}>
                        {d.code}
                      </span>
                    </span>
                  )}
                </div>

                {d.ninjas.length === 0 ? (
                  <p className="mt-5 text-[15px] leading-relaxed" style={{ color: DIM }}>
                    No ninjas yet. They join at <span className="font-semibold" style={{ color: INK }}>protegedu.com/join</span> with the dojo code
                    {d.code ? (
                      <>
                        {" "}
                        <span className="font-semibold" style={{ color: CORAL }}>
                          {d.code}
                        </span>
                      </>
                    ) : null}{" "}
                    and a nickname.
                  </p>
                ) : (
                  <ul className="mt-5">
                    {d.ninjas.map((n, i) => (
                      <li key={n.nickname} className="flex items-center gap-4 py-3" style={i > 0 ? { borderTop: "1px solid rgba(211,221,214,0.08)" } : undefined}>
                        {n.belt ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={n.belt.icon} alt="" title={n.belt.name} aria-hidden="true" className="h-10 w-auto shrink-0" />
                        ) : (
                          <span aria-hidden="true" className="h-10 w-7 shrink-0 rounded-sm border" style={{ borderColor: "rgba(211,221,214,0.15)" }} />
                        )}
                        <span className="min-w-0 flex-1 truncate font-semibold" style={{ color: INK }}>
                          {n.nickname}
                        </span>
                        <span className="hidden text-[13px] sm:block" style={{ color: DIM }}>
                          {n.lessonTitle}
                        </span>
                        <span className="shrink-0 text-[13px] font-semibold" style={{ color: DIM }}>
                          {n.belt?.name ?? "No belt yet"} · Lv {n.level + 1}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Sheet>
            ))}
          </motion.div>
        )}

        <p className="mt-12 max-w-[56ch] text-[13px] leading-relaxed" style={{ color: DIM }}>
          Levels update themselves as ninjas check in after each level. Nicknames only, data in Canada — no family emails, no scores.
        </p>
      </div>
    </main>
  );
}

/**
 * Centre-to-centre invite (coding-centre growth — see CODING-CENTRE.md "GO-TO-MARKET PLAN"): one owner brings
 * another in ~2 minutes. Copies a short ready-to-send message + a link to the dojo sign-up. Client-side only —
 * no payments, no accounts, nothing to set up.
 */
function InviteButton() {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = typeof window !== "undefined" ? `${window.location.origin}/coding/dojo` : "/coding/dojo";
    const message = `Hey — I've been using Protégé at my centre. After a kid finishes a level, they spend a minute teaching the idea back to a little character, which proves they really get it and gives me a note for the family. The kids love it and it's zero work for my senseis. You can start your own dojo free (no code needed) here: ${url}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Protégé for coding centres", text: message, url });
      } else {
        await navigator.clipboard.writeText(message);
        setCopied(true);
        setTimeout(() => setCopied(false), 2400);
      }
    } catch {
      try {
        await navigator.clipboard.writeText(message);
        setCopied(true);
        setTimeout(() => setCopied(false), 2400);
      } catch {
        /* nothing to do — the user can copy the link from the address bar */
      }
    }
  };
  return (
    <button type="button" onClick={share} className="text-[14px] font-semibold underline-offset-4 transition-colors hover:underline" style={{ color: copied ? INK : DIM }}>
      {copied ? "Copied — paste it to another owner" : "Invite another centre"}
    </button>
  );
}
