"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Haven, type HavenSave } from "@/components/haven/Haven";
import { Expedition } from "@/components/haven/Expedition";

/**
 * The Haven — isolated dev route. The economy: fireflies come ONLY from teaching; the Haven only ever SPENDS them.
 * Lanterns hold the dark; gardens draw moths (a collectible) but wilt if over-lit; expeditions GAMBLE fireflies for
 * moths. Every building costs more than the last, so you can't blanket the screen. It persists and grows offline.
 * (Teaching → fireflies isn't wired here yet; a starting pot stands in.)
 */
type Mode = "lantern" | "garden";
const KEY = "protege-haven-v1";
const MOTHS_PER_GARDEN_PER_SEC = 1.5 / 3600;
const costOf = (m: Mode, count: number) => (m === "lantern" ? 5 + count * 3 : 15 + count * 8);

export default function HavenPage() {
  const [ready, setReady] = useState(false);
  const [initial, setInitial] = useState<HavenSave | null>(null);
  const [flies, setFlies] = useState(60);
  const [moths, setMoths] = useState(0);
  const [mode, setMode] = useState<Mode>("lantern");
  const [welcome, setWelcome] = useState<string | null>(null);
  const [counts, setCounts] = useState({ lanterns: 0, gardens: 0 });
  const buildings = useRef<HavenSave>({ lanterns: [], gardens: [] });
  const fliesRef = useRef(60);
  const mothsRef = useRef(0);
  fliesRef.current = flies;
  mothsRef.current = moths;

  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ flies: fliesRef.current, moths: mothsRef.current, ...buildings.current, lastSeen: Date.now() }));
    } catch {
      /* unavailable */
    }
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = JSON.parse(raw) as { flies?: number; moths?: number; lanterns?: [number, number][]; gardens?: [number, number][]; lastSeen?: number };
        const elapsed = Math.max(0, (Date.now() - (s.lastSeen ?? Date.now())) / 1000);
        const offMoths = Math.floor(elapsed * (s.gardens?.length ?? 0) * MOTHS_PER_GARDEN_PER_SEC);
        setFlies(s.flies ?? 60);
        fliesRef.current = s.flies ?? 60;
        const mstart = (s.moths ?? 0) + offMoths;
        setMoths(mstart);
        mothsRef.current = mstart;
        const init = { lanterns: s.lanterns ?? [], gardens: s.gardens ?? [] };
        setInitial(init);
        buildings.current = init;
        setCounts({ lanterns: init.lanterns.length, gardens: init.gardens.length });
        if (offMoths > 0) setWelcome(`While you were away, your gardens drew ${offMoths} moth${offMoths > 1 ? "s" : ""}.`);
      }
    } catch {
      /* corrupt save */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const id = setInterval(save, 10000);
    const onHide = () => document.hidden && save();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("beforeunload", save);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("beforeunload", save);
      save();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  useEffect(() => {
    if (!welcome) return;
    const t = setTimeout(() => setWelcome(null), 5000);
    return () => clearTimeout(t);
  }, [welcome]);

  if (!ready) return <div data-age-style="senior" className="h-dvh bg-[#05080a]" />;

  const list = (m: Mode) => (m === "lantern" ? "lanterns" : "gardens") as "lanterns" | "gardens";

  return (
    <div data-age-style="senior" lang="en" className="relative h-dvh w-full overflow-hidden bg-[#05080a] text-ink">
      <Haven
        mode={mode}
        initial={initial}
        onChange={(s) => {
          buildings.current = s;
          setCounts({ lanterns: s.lanterns.length, gardens: s.gardens.length });
          save();
        }}
        canPlace={(m) => flies >= costOf(m, buildings.current[list(m)].length)}
        onPlace={(m) => setFlies((f) => f - costOf(m, buildings.current[list(m)].length))}
        onProduce={(n) => setMoths((x) => x + n)}
      />
      <Expedition flies={flies} onSpend={(n) => setFlies((f) => f - n)} onMoths={(n) => setMoths((x) => x + n)} />

      {/* HUD */}
      <div className="absolute left-5 top-5 z-10 flex gap-2">
        <div className="flex items-center gap-2 rounded-full border border-[#6b5836]/50 bg-[#0c120e]/80 px-4 py-2 backdrop-blur">
          <span className="text-lg leading-none text-[#d6ee8a]">✦</span>
          <span className="font-bold text-ink">{flies}</span>
          <span className="text-xs text-ink-dim">fireflies</span>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-[#6b5836]/50 bg-[#0c120e]/80 px-4 py-2 backdrop-blur">
          <span className="text-sm leading-none text-[#c9b3e6]">❋</span>
          <span className="font-bold text-ink">{moths}</span>
          <span className="text-xs text-ink-dim">moths</span>
        </div>
      </div>

      <AnimatePresence>
        {welcome && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute left-1/2 top-5 z-10 -translate-x-1/2 rounded-full border border-[#c9b3e6]/40 bg-[#160f1c]/90 px-5 py-2 text-sm text-[#c9b3e6] backdrop-blur">
            {welcome}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="absolute bottom-5 left-1/2 z-10 flex -translate-x-1/2 gap-2">
        {(["lantern", "garden"] as Mode[]).map((m) => {
          const cost = costOf(m, counts[list(m)]);
          const selected = mode === m;
          const afford = flies >= cost;
          return (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`flex flex-col items-center rounded-2xl border px-5 py-2.5 backdrop-blur transition ${selected ? "border-lantern bg-[#1a140a]" : "border-line bg-[#0c120e]/80"} ${afford ? "" : "opacity-55"}`}
            >
              <span className="text-sm font-bold text-ink">{m === "lantern" ? "Lantern" : "Garden"}</span>
              <span className="text-xs text-ink-dim">
                {cost} ✦ · {m === "lantern" ? "holds the dark" : "draws moths"}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
