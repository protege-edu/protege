"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Overworld } from "@/components/world/Overworld";
import { Spar } from "@/components/duel/Spar";
import { conceptFor } from "@/lib/duel/concepts";

/**
 * THE QUEST — the world and the duel, one loop. You walk Gloam through the painted valley (Overworld); reach a doubt
 * that believes something loudly wrong, and the camera dives into THE SPAR — real-time knowledge-combat. Out-teach
 * it and the doubt is banished: you return to the valley a little brighter, forever (saved on this device). The RPG
 * spine: lessons are places, wrong ideas are enemies, the world lights up as you teach. More regions + a real boss
 * come next; for now the "doubt in the dark" (the campfire lie) is the first encounter.
 */

const KEY = "protege-quest-v1";

export default function QuestPage() {
  const [cleared, setCleared] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [duel, setDuel] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [sweep, setSweep] = useState(0);
  const [showSweep, setShowSweep] = useState(false);

  /* eslint-disable react-hooks/set-state-in-effect -- one-time client-only load from localStorage; the `ready` gate below means SSR and the first client render match, so this is correct, not a cascading-render bug. */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setCleared((JSON.parse(raw).cleared as string[]) ?? []);
    } catch {
      /* no storage */
    }
    setReady(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const flash = (msg: string, ms = 3400) => {
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? null : t)), ms);
  };

  const enter = (id: string) => {
    if (id.startsWith("foe")) setDuel(id);
    else flash("That place is still sleeping — more of the valley is coming.");
  };

  const win = () => {
    setDuel((d) => {
      if (d) {
        const next = cleared.includes(d) ? cleared : [...cleared, d];
        setCleared(next);
        try {
          localStorage.setItem(KEY, JSON.stringify({ cleared: next }));
        } catch {
          /* no storage */
        }
        flash(d === "foe-boss" ? "The Professor is undone. The whole valley is yours." : "The doubt is banished. The valley brightens.", d === "foe-boss" ? 5000 : 3400);
      }
      return null;
    });
    setSweep((s) => s + 1); // a wave of light washes over the valley as you return
    setShowSweep(true);
    setTimeout(() => setShowSweep(false), 1500);
  };

  if (!ready) return <div data-age-style="senior" className="h-dvh bg-[#0d1613]" />;

  return (
    <div data-age-style="senior" lang="en" className="relative h-dvh w-full overflow-hidden bg-[#0d1613]">
      <Overworld onEnter={enter} cleared={cleared} />

      {/* the camera dives into the encounter */}
      <AnimatePresence>
        {duel && (
          <motion.div key="duel" initial={{ opacity: 0, scale: 1.18 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.1 }} transition={{ duration: 0.5, ease: "easeOut" }} className="absolute inset-0 z-50">
            <Spar concept={conceptFor(duel)} onWin={win} onFlee={() => setDuel(null)} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* a quiet HUD of your progress (hidden under the duel) */}
      {!duel && (
        <div className="pointer-events-none absolute right-5 top-5 z-40 rounded-full border border-[#6b5836]/40 bg-[#0c120e]/70 px-4 py-1.5 text-xs font-bold text-[#d6ee8a] backdrop-blur">
          doubts banished: {cleared.length}
        </div>
      )}

      {/* the valley floods with warm light as you return victorious */}
      {showSweep && <motion.div key={sweep} aria-hidden className="pointer-events-none absolute inset-0 z-40" style={{ background: "radial-gradient(circle at 50% 50%, rgb(244 206 122 / 0.5), transparent 62%)" }} initial={{ opacity: 0 }} animate={{ opacity: [0, 0.85, 0] }} transition={{ duration: 1.5, ease: "easeOut" }} />}

      <AnimatePresence>
        {toast && (
          <motion.div key={toast} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="pointer-events-none absolute left-1/2 top-6 z-40 -translate-x-1/2 rounded-full border border-lantern/40 bg-[#160f08]/90 px-5 py-2 text-center text-sm font-bold text-lantern backdrop-blur">
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
