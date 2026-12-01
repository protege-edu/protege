"use client";

import { useState } from "react";
import { Haven } from "@/components/haven/Haven";
import { Expedition } from "@/components/haven/Expedition";

/**
 * The Haven — isolated dev route. Grow a sanctuary of light with fireflies earned by teaching. Now with an
 * economy: lanterns SPEND fireflies to hold the dark; gardens INVEST, making fireflies over time. Spend-now vs
 * invest = the strategy. Expeditions/buildings/persistence come next.
 */
type Mode = "lantern" | "garden";
const COST: Record<Mode, number> = { lantern: 5, garden: 15 };

export default function HavenPage() {
  const [flies, setFlies] = useState(40);
  const [mode, setMode] = useState<Mode>("lantern");

  return (
    <div data-age-style="senior" lang="en" className="relative h-dvh w-full overflow-hidden bg-[#05080a] text-ink">
      <Haven mode={mode} canPlace={(m) => flies >= COST[m]} onPlace={(m) => setFlies((f) => f - COST[m])} onProduce={(n) => setFlies((f) => f + n)} />

      <Expedition onReward={(n) => setFlies((f) => f + n)} />

      <div className="pointer-events-none absolute left-5 top-5 z-10 flex items-center gap-2 rounded-full border border-[#6b5836]/50 bg-[#0c120e]/80 px-4 py-2 backdrop-blur">
        <span className="text-lg" style={{ color: "#d6ee8a" }}>
          ✦
        </span>
        <span className="font-bold text-ink">{flies}</span>
        <span className="text-xs text-ink-dim">fireflies</span>
      </div>

      <div className="absolute bottom-5 left-1/2 z-10 flex -translate-x-1/2 gap-2">
        {(["lantern", "garden"] as Mode[]).map((m) => {
          const selected = mode === m;
          const afford = flies >= COST[m];
          return (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`flex flex-col items-center rounded-2xl border px-5 py-2.5 backdrop-blur transition ${selected ? "border-lantern bg-[#1a140a]" : "border-line bg-[#0c120e]/80"} ${afford ? "" : "opacity-55"}`}
            >
              <span className="text-sm font-bold text-ink">{m === "lantern" ? "Lantern" : "Garden"}</span>
              <span className="text-xs text-ink-dim">{m === "lantern" ? `${COST.lantern} ✦ · holds the dark` : `${COST.garden} ✦ · makes ✦ over time`}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
