"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { GAMES, type ArcadeGame } from "./games";

const DISPLAY = { fontFamily: "var(--font-fraunces)" } as const;
const BODY = { fontFamily: "var(--font-atkinson)" } as const;

function fmtTime(s: number) {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${r.toString().padStart(2, "0")}`;
}

/** Pull a game's best score from its localStorage meta, if it stores one. */
function useBest(game: ArcadeGame): string | null {
  const [best, setBest] = useState<string | null>(null);
  /* eslint-disable react-hooks/set-state-in-effect -- one-time client read of a best score */
  useEffect(() => {
    if (!game.metaKey) return;
    try {
      const raw = localStorage.getItem(game.metaKey);
      if (!raw) return;
      const m = JSON.parse(raw) as { bestTime?: number };
      if (m.bestTime && m.bestTime > 0) setBest(`best ${fmtTime(m.bestTime)}`);
    } catch {
      /* no storage */
    }
  }, [game.metaKey]);
  /* eslint-enable react-hooks/set-state-in-effect */
  return best;
}

export function ArcadeHome() {
  const reduce = useReducedMotion();
  const live = GAMES.filter((g) => g.status === "live");
  const soon = GAMES.filter((g) => g.status === "workshop");

  return (
    <div
      data-age-style="senior"
      style={BODY}
      className="relative min-h-dvh w-full overflow-hidden bg-[#0a0812] text-[#e8e4f0] select-none"
    >
      {/* painted backdrop, dimmed into night */}
      <div
        aria-hidden
        className="absolute inset-0 bg-cover bg-center opacity-[0.28]"
        style={{ backgroundImage: "url(/art/senior/valley-0-dark.webp)" }}
      />
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_-10%,transparent,#0a0812_72%)]" />
      <Fireflies reduce={!!reduce} />

      <main className="relative z-10 mx-auto flex min-h-dvh max-w-[1180px] flex-col px-6 py-8">
        {/* header */}
        <header className="mb-8 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="relative inline-block h-2.5 w-2.5 rounded-full bg-[#ffd27a] shadow-[0_0_14px_4px_rgb(255_210_122/0.6)]" />
            <span className="text-[13px] tracking-[0.2em] text-[#8a7fb0] uppercase">Protégé</span>
          </div>
          <h1 style={DISPLAY} className="mt-3 text-[64px] leading-[0.95] font-semibold text-[#f6efff]">
            the arcade
          </h1>
          <p className="mt-2 max-w-[46ch] text-[15px] text-[#b3abce]">
            Little games lit by Gloam&rsquo;s lantern. No lessons, no grades — just the good part. Pick one.
          </p>
        </header>

        {/* shelf */}
        <div className="flex flex-1 flex-col gap-7">
          <div className="grid gap-5 md:grid-cols-2">
            {live.map((g) => (
              <HeroTile key={g.slug} game={g} reduce={!!reduce} />
            ))}
          </div>
          {soon.length > 0 && (
            <div className="flex flex-col gap-3">
              <p style={DISPLAY} className="text-[13px] tracking-[0.15em] text-[#6f669a] uppercase">
                in the workshop
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {soon.map((g) => (
                  <WorkshopRow key={g.slug} game={g} />
                ))}
              </div>
            </div>
          )}
        </div>

        <footer className="mt-8 shrink-0 text-[13px] text-[#6f669a]">
          <Link href="/" className="rounded-sm underline-offset-4 outline-none hover:text-[#b3abce] hover:underline focus-visible:text-[#ffd27a] focus-visible:underline">
            ← back to Protégé
          </Link>
        </footer>
      </main>
    </div>
  );
}

function HeroTile({ game, reduce }: { game: ArcadeGame; reduce: boolean }) {
  const best = useBest(game);
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
    >
      <Link
        href={`/arcade/${game.slug}`}
        aria-label={`Play ${game.title}`}
        className="group relative block h-full min-h-[340px] overflow-hidden rounded-[22px] outline-none ring-[#ffd27a]/0 focus-visible:ring-2 focus-visible:ring-[#ffd27a]"
      >
        {/* art */}
        <div className="absolute inset-0 bg-cover bg-center transition-transform duration-[900ms] ease-out group-hover:scale-[1.04]" style={{ backgroundImage: `url(${game.art})` }} />
        <div className="absolute inset-0 bg-[linear-gradient(to_top,#08060f_14%,transparent_78%)]" />
        {/* lantern wash — the game's signature light, brightening on hover */}
        <div
          aria-hidden
          className="absolute -right-10 -top-10 h-56 w-56 rounded-full opacity-45 blur-2xl transition-opacity duration-500 group-hover:opacity-80"
          style={{ background: `radial-gradient(circle, ${game.accent}, transparent 68%)` }}
        />
        <div className="absolute inset-0 rounded-[22px] ring-1 ring-inset ring-white/10" />

        <div className="relative flex h-full flex-col justify-end p-6">
          <span className="text-[12px] tracking-[0.18em] uppercase" style={{ color: game.accent }}>
            {game.genre}
          </span>
          <h2 style={DISPLAY} className="mt-1.5 text-[40px] leading-none font-semibold text-white">
            {game.title}
          </h2>
          <p className="mt-2 max-w-[38ch] text-[14px] text-[#cfc7e6]">{game.blurb}</p>
          <div className="mt-4 flex items-center gap-3">
            <span
              className="inline-flex items-center rounded-full px-4 py-2 text-[14px] font-semibold text-[#1a1026] transition-transform duration-200 group-hover:translate-x-0.5"
              style={{ backgroundColor: game.accent }}
            >
              play
            </span>
            {best && <span className="text-[13px] tabular-nums text-[#9f97c0]">{best}</span>}
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

function WorkshopRow({ game }: { game: ArcadeGame }) {
  return (
    <div className="relative flex items-center gap-4 overflow-hidden rounded-[16px] border border-white/[0.06] bg-white/[0.02] px-4 py-3.5">
      {/* dim lantern — unlit, because the game isn't lit yet */}
      <span aria-hidden className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-black/30">
        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: game.accent, opacity: 0.4 }} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <h3 style={DISPLAY} className="truncate text-[18px] font-semibold text-[#d8d1ee]">
            {game.title}
          </h3>
          <span className="text-[11px] tracking-[0.14em] text-[#6f669a] uppercase">{game.genre}</span>
        </div>
        <p className="truncate text-[13px] text-[#8a82a8]">{game.blurb}</p>
      </div>
      <span className="shrink-0 rounded-full border border-white/10 px-2.5 py-1 text-[11px] text-[#8a82a8]">soon</span>
    </div>
  );
}

const FIREFLIES = Array.from({ length: 14 }, (_, i) => ({
  left: (i * 83) % 100,
  top: (i * 47 + 12) % 100,
  delay: (i % 7) * 0.8,
  dur: 6 + (i % 5) * 1.4,
  size: 2 + (i % 3),
}));

/** A few drifting fireflies for ambience. Off entirely under reduced motion. */
function Fireflies({ reduce }: { reduce: boolean }) {
  if (reduce) return null;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-0">
      {FIREFLIES.map((d, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full bg-[#ffe6a8]"
          style={{ left: `${d.left}%`, top: `${d.top}%`, width: d.size, height: d.size, boxShadow: "0 0 8px 2px rgb(255 210 122 / 0.5)" }}
          animate={{ y: [0, -22, 0], opacity: [0.15, 0.7, 0.15] }}
          transition={{ duration: d.dur, delay: d.delay, repeat: Infinity, ease: "easeInOut" }}
        />
      ))}
    </div>
  );
}
