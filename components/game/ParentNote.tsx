"use client";

import { motion } from "motion/react";
import type { RecapItem } from "@/lib/lesson/types";

/**
 * The PARENT NOTE (coding-centre version — see CLAUDE.md "CODING-CENTRE PROTÉGÉ"). A clean, warm, PRINTABLE
 * card of what a kid just taught Gloam, so the CENTRE can hand it to a family — zero parent emails collected.
 * Deliberately LIGHT (paper) so it prints and reads like a real takeaway, not a dark game screen. The ideas
 * come straight from the lesson recap (what the kid actually explained), never invented.
 */
export function ParentNote({ lessonTitle, recap, onClose }: { lessonTitle: string; recap: RecapItem[]; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#060b09]/85 p-4 print:static print:bg-white print:p-0" role="dialog" aria-label="Parent note">
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 26 }}
        className="pn-sheet relative my-auto w-full max-w-[560px] rounded-2xl bg-[#faf7ef] px-8 py-9 text-[#2a2318] shadow-[0_30px_80px_-20px_rgb(0_0_0/0.6)] print:max-w-none print:rounded-none print:shadow-none"
      >
        {/* header: a little lantern + the mark + today */}
        <div className="flex items-center justify-between border-b border-[#e4dcc6] pb-4">
          <span className="flex items-center gap-2.5">
            <Lantern />
            <span className="font-[family-name:var(--font-fraunces)] text-lg font-semibold tracking-tight text-[#1f3a33]">Protégé</span>
          </span>
          <span className="text-xs font-bold tracking-wide text-[#9a8f73] uppercase">Today&rsquo;s learning</span>
        </div>

        <h1 className="mt-6 font-[family-name:var(--font-fraunces)] text-2xl leading-tight font-semibold text-[#1f3a33]">What your child taught Gloam today</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-[#5b5033]">
          They just finished <span className="font-semibold text-[#2a2318]">{lessonTitle}</span> — and then they <span className="italic">taught it back</span> to Gloam, a curious creature who learns only when a kid explains an idea in their own words. Here&rsquo;s what they explained:
        </p>

        <ol className="mt-5 space-y-4">
          {recap.map((r) => (
            <li key={r.id} className="flex gap-3">
              <span className="mt-0.5 shrink-0 text-[#e0a92e]" aria-hidden="true">
                <Flame />
              </span>
              <span>
                <span className="block font-[family-name:var(--font-fraunces)] text-[15px] font-semibold text-[#1f3a33]">{r.name}</span>
                <span className="text-[14px] leading-relaxed text-[#5b5033]">{r.text}</span>
              </span>
            </li>
          ))}
        </ol>

        {recap[0] && (
          <div className="mt-6 rounded-xl border border-[#e4dcc6] bg-[#f3eeddcc] px-4 py-3">
            <p className="text-[14px] leading-relaxed text-[#5b5033]">
              <span className="font-semibold text-[#2a2318]">Ask them at dinner:</span> &ldquo;{starter(recap[0].name)}&rdquo; — if they can explain it to you, they&rsquo;ve really got it.
            </p>
          </div>
        )}

        <p className="mt-5 text-[12px] leading-relaxed text-[#9a8f73]">
          Protégé never stores your child&rsquo;s real name, and collects no family emails — this note is printed and given to you by the centre. Explaining an idea out loud is one of the strongest ways to lock in learning.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-end gap-3 print:hidden">
          <button type="button" onClick={onClose} className="rounded-full px-5 py-2 text-[14px] font-bold text-[#7a6f52] hover:text-[#2a2318]">
            Close
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-full bg-[#24524b] px-6 py-2.5 text-[15px] font-bold text-[#f1f6f2] transition-transform hover:scale-[1.03]"
          >
            Print / save PDF
          </button>
        </div>
      </motion.div>
    </div>
  );
}

function starter(idea: string) {
  const i = idea.toLowerCase();
  return `can you teach me what ${i} is?`;
}

function Lantern() {
  return (
    <svg width="20" height="26" viewBox="0 0 20 26" aria-hidden="true">
      <path d="M6 7 Q 10 5 14 7 L 15 16 Q 10 18 5 16 Z" fill="#20433c" />
      <path d="M10 8 C 13 11 13 14 11.5 15.6 C 10.6 16.6 9.4 16.6 8.5 15.6 C 7 14 7 11 10 8 Z" fill="#f4b740" />
      <path d="M5 7 Q 10 3 15 7 Z" fill="#1f4a42" />
      <path d="M10 5 C 8 2 12 1 11 -1" fill="none" stroke="#3a6a60" strokeWidth="1.6" strokeLinecap="round" transform="translate(0 2)" />
    </svg>
  );
}
function Flame() {
  return (
    <svg width="14" height="18" viewBox="0 0 14 18" aria-hidden="true">
      <path d="M7 1 C 11 6 11 10 9 13 C 8 14.5 6 14.5 5 13 C 3 10 3 6 7 1 Z" fill="#f4b740" stroke="#e0a92e" strokeWidth="0.6" />
    </svg>
  );
}
