"use client";

import { useState } from "react";
import { Haven } from "@/components/haven/Haven";

/**
 * The Haven — isolated dev route. You grow a sanctuary of light in the dark valley with fireflies earned by
 * teaching. First slice: plant lanterns, carve light out of the dark. Economy/dark-tide/expeditions come next.
 */
const COST = 5;

export default function HavenPage() {
  const [flies, setFlies] = useState(40);
  return (
    <div data-age-style="senior" lang="en" className="relative h-dvh w-full overflow-hidden bg-[#05080a] text-ink">
      <Haven canPlace={() => flies >= COST} onPlace={() => setFlies((f) => f - COST)} />

      <div className="pointer-events-none absolute left-5 top-5 z-10 flex items-center gap-2 rounded-full border border-[#6b5836]/50 bg-[#0c120e]/80 px-4 py-2 backdrop-blur">
        <span className="text-lg" style={{ color: "#d6ee8a" }}>
          ✦
        </span>
        <span className="font-bold text-ink">{flies}</span>
        <span className="text-xs text-ink-dim">fireflies</span>
      </div>

      <p className="pointer-events-none absolute bottom-5 left-1/2 z-10 -translate-x-1/2 text-center text-sm text-ink-dim">
        {flies >= COST ? `Tap the dark to plant a lantern — ${COST} ✦` : "Out of fireflies. Go teach Gloam to earn more."}
      </p>
    </div>
  );
}
