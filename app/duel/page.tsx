"use client";

import { useRef } from "react";
import { DuelArena, type DuelArenaHandle } from "@/components/duel/DuelArena";

/**
 * THE DUEL — new, isolated route. Everything else (/play, /world, /codex) is left intact. For now this is a test
 * harness for the reactive arena (warped under the lie, heals as you teach); the real duel layers on once the
 * world looks right.
 */
export default function DuelPage() {
  const arena = useRef<DuelArenaHandle>(null);
  return (
    <div data-age-style="senior" lang="en" className="relative h-dvh w-full overflow-hidden bg-[#05080a] text-ink">
      <DuelArena ref={arena} />
      <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 gap-2">
        <button onClick={() => arena.current?.setHeal(0)} className="rounded-full bg-[#7c1d0b] px-4 py-2 text-sm font-bold text-white">
          Lie reigns
        </button>
        <button onClick={() => arena.current?.setHeal(0.5)} className="rounded-full bg-[#123a4a] px-4 py-2 text-sm font-bold text-white">
          Half true
        </button>
        <button onClick={() => arena.current?.setHeal(1)} className="rounded-full bg-[#1d6a4a] px-4 py-2 text-sm font-bold text-white">
          Truth wins
        </button>
        <button onClick={() => arena.current?.strike(0.5, 0.4)} className="rounded-full bg-lantern px-4 py-2 text-sm font-bold text-[#201604]">
          Strike
        </button>
      </div>
    </div>
  );
}
