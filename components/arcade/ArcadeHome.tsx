"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion, type Variants } from "motion/react";
import { GloamSprite } from "@/components/world/GloamSprite";
import { Wordmark } from "@/components/ui/Logo";
import { InkButton } from "@/components/ui/InkButton";
import { ArcadeAtmosphere, type AtmosphereHandle } from "./ArcadeAtmosphere";
import { GAMES, type ArcadeGame } from "./games";

function fmtTime(s: number) {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${r.toString().padStart(2, "0")}`;
}

/** A game's best score from its own localStorage meta, if it keeps one. */
function useBest(game: ArcadeGame): string | null {
  const [best, setBest] = useState<string | null>(null);
  /* eslint-disable react-hooks/set-state-in-effect -- one-time client read of a best score */
  useEffect(() => {
    if (!game.metaKey) return;
    try {
      const raw = localStorage.getItem(game.metaKey);
      if (!raw) return;
      const m = JSON.parse(raw) as { bestScore?: number; bestTime?: number };
      if (m.bestScore && m.bestScore > 0) setBest(`best ${m.bestScore.toLocaleString()}`);
      else if (m.bestTime && m.bestTime > 0) setBest(`best ${fmtTime(m.bestTime)}`);
    } catch {
      /* no storage */
    }
  }, [game.metaKey]);
  /* eslint-enable react-hooks/set-state-in-effect */
  return best;
}

const hexNum = (hex: string) => parseInt(hex.replace("#", ""), 16) || 0xf4dba0;

export function ArcadeHome() {
  const reduce = useReducedMotion();
  const router = useRouter();
  const atmo = useRef<AtmosphereHandle | null>(null);
  const live = GAMES.filter((g) => g.status === "live");
  const soon = GAMES.filter((g) => g.status === "workshop");

  const container: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.11, delayChildren: 0.15 } } };
  const item: Variants = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] } } };

  const summon = (game: ArcadeGame) => () => atmo.current?.pulse(0.6, hexNum(game.accent));

  return (
    <div data-age-style="senior" className="relative h-dvh w-full overflow-hidden bg-bg text-ink">
      {/* the painted valley (instant paint + the no-WebGL fallback) */}
      <div aria-hidden className="absolute inset-0 z-0 bg-cover bg-center" style={{ backgroundImage: "url(/art/senior/valley-0-dark.webp)" }} />
      {/* the living night: drifting fireflies + a breathing lantern pool, GPU, over the valley */}
      <ArcadeAtmosphere ref={atmo} reduce={!!reduce} />

      {/* Gloam, standing in the valley on the right, its own lantern lit */}
      <motion.div
        aria-hidden
        className="absolute right-[4vw] bottom-0 z-[2] hidden origin-bottom min-[52rem]:block"
        initial={reduce ? false : { opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
      >
        <motion.div animate={reduce ? undefined : { y: [0, -9, 0] }} transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}>
          <GloamSprite height={360} emotion="smug" />
        </motion.div>
      </motion.div>

      {/* scrim: dark on the left (where the words are) and along the bottom, clear on the right so Gloam stays lit */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[3] bg-[linear-gradient(90deg,rgb(var(--t-scrim)/0.95),rgb(var(--t-scrim)/0.72)_42%,rgb(var(--t-scrim)/0)_72%),linear-gradient(0deg,rgb(var(--t-scrim)/0.82),rgb(var(--t-scrim)/0)_38%)]"
      />

      <motion.main
        variants={reduce ? undefined : container}
        initial={reduce ? false : "hidden"}
        animate="show"
        className="relative z-10 flex h-full w-full flex-col justify-center overflow-y-auto px-[6vw] py-8 min-[52rem]:w-[min(640px,56vw)]"
      >
        <motion.div variants={item}>
          <Wordmark tone="dark" className="text-md" />
        </motion.div>

        <motion.h1 variants={item} className="mt-6 text-[clamp(2.6rem,7vw,3.6rem)] leading-[0.95] font-bold text-ink" style={{ fontFamily: "var(--font-title)" }}>
          the arcade
        </motion.h1>
        <motion.p variants={item} className="voice mt-3 max-w-[42ch] text-md text-ink" style={{ ["--casual" as string]: 1, ["--slant" as string]: -5 }}>
          fine. games. no lessons, no candles to light — just the fun part. go on.
        </motion.p>

        {/* the games — a hand-set list; hovering one calls the fireflies toward it */}
        <motion.ul variants={item} className="mt-8 divide-y divide-dashed divide-line border-y border-dashed border-line">
          {live.map((g) => (
            <LiveRow key={g.slug} game={g} onPlay={() => router.push(`/arcade/${g.slug}`)} onEye={summon(g)} />
          ))}
          {soon.map((g) => (
            <SoonRow key={g.slug} game={g} />
          ))}
        </motion.ul>

        <motion.div variants={item} className="mt-7">
          <InkButton variant="ghost" onClick={() => router.push("/")}>
            back to Protégé
          </InkButton>
        </motion.div>
      </motion.main>
    </div>
  );
}

function LiveRow({ game, onPlay, onEye }: { game: ArcadeGame; onPlay: () => void; onEye: () => void }) {
  const best = useBest(game);
  return (
    <li className="group flex flex-wrap items-center gap-x-5 gap-y-2 py-4 transition-[padding] duration-200 hover:pl-1" onPointerEnter={onEye} onFocusCapture={onEye}>
      <div className="min-w-48 flex-1">
        <p className="text-lg leading-tight font-bold text-ink" style={{ fontFamily: "var(--font-title)" }}>
          {game.title}
          <span className="ml-2 inline-block align-middle text-sm font-normal whitespace-nowrap text-ink-dim">{game.genre}</span>
        </p>
        <p className="mt-1 max-w-[42ch] text-sm text-ink-dim">{game.blurb}</p>
      </div>
      <div className="flex items-center gap-3">
        {best && <span className="text-sm text-ink-dim tabular-nums">{best}</span>}
        <InkButton variant="primary" onClick={onPlay}>
          play
        </InkButton>
      </div>
    </li>
  );
}

function SoonRow({ game }: { game: ArcadeGame }) {
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-1 py-4 opacity-55">
      <div className="min-w-48 flex-1">
        <p className="text-lg leading-tight font-bold text-ink" style={{ fontFamily: "var(--font-title)" }}>
          {game.title}
          <span className="ml-2 inline-block align-middle text-sm font-normal whitespace-nowrap text-ink-dim">{game.genre}</span>
        </p>
        <p className="mt-1 max-w-[42ch] text-sm text-ink-dim">{game.blurb}</p>
      </div>
      <span className="text-sm text-ink-dim">still being built</span>
    </li>
  );
}
