"use client";

import type { ButtonHTMLAttributes } from "react";

/**
 * A gilded, engraved button for the Codex — gold leaf with a raised bevel, a warm glow, and a light that sweeps
 * across it on hover. The illuminated-manuscript answer to a flat pill. Respects prefers-reduced-motion.
 */
export function GildedButton({ children, className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      className={`gilded group relative overflow-hidden rounded-full px-7 py-3 text-sm font-bold tracking-wide transition disabled:cursor-default disabled:opacity-45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0c96a] ${className}`}
      style={{
        color: "#2a1c06",
        background: "linear-gradient(180deg,#f8e0a0 0%,#e9c06a 46%,#c6922f 100%)",
        border: "1px solid #8a6520",
        boxShadow: "inset 0 1px 0 rgba(255,247,220,.95), inset 0 -3px 5px rgba(120,80,20,.55), 0 2px 10px rgba(0,0,0,.45), 0 0 24px rgba(244,198,106,.34)",
        textShadow: "0 1px 0 rgba(255,246,214,.6)",
      }}
    >
      <span className="relative z-10">{children}</span>
      <span aria-hidden className="gilded-shine pointer-events-none absolute inset-0" />
      <style>{`
        .gilded-shine { background: linear-gradient(105deg, transparent 32%, rgba(255,255,255,.6) 48%, transparent 64%); transform: translateX(-130%); }
        .gilded:not(:disabled):hover { filter: brightness(1.06); }
        .gilded:not(:disabled):hover .gilded-shine { transition: transform .85s ease; transform: translateX(130%); }
        @media (prefers-reduced-motion: reduce) { .gilded-shine { display: none } }
      `}</style>
    </button>
  );
}
