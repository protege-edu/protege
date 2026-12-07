"use client";

import Link from "next/link";

/**
 * Shown when a signed-in student is out of teaching-light for a run. Never a dead end or a guilt trip — it just
 * points them back to the thing that makes light: teaching Gloam. No timers, no "come back later", no FOMO.
 */
export function NeedLight({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-[#05060b]/80 px-6"
      style={{ fontFamily: "var(--font-atkinson)" }}
      onClick={onClose}
    >
      <div className="w-full max-w-[360px] rounded-[20px] border border-white/10 bg-[#0c0e18] p-6 text-center" onClick={(e) => e.stopPropagation()}>
        <div style={{ fontFamily: "var(--font-fraunces)" }} className="text-[22px] font-semibold text-[#f6d79a]">
          ✦ out of light
        </div>
        <p className="mt-2 text-[14px] leading-relaxed text-[#b9b0d0]">{message}</p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Link href="/me" className="rounded-full bg-[#f6d79a] px-5 py-2 text-[14px] font-semibold text-[#2a1e08] transition-transform hover:scale-[1.03]">
            go teach Gloam
          </Link>
          <button onClick={onClose} className="rounded-full border border-white/15 px-4 py-2 text-[13px] text-[#cfc7e6] hover:bg-white/5">
            not now
          </button>
        </div>
      </div>
    </div>
  );
}
