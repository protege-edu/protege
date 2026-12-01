"use client";

import { useState } from "react";
import { AnimatePresence, motion, Reorder } from "motion/react";
import { GloamSprite } from "@/components/world/GloamSprite";
import * as sfx from "@/components/codex/sound";

/**
 * Teaching move #2 — "order the steps". Gloam dropped its cards and the water cycle is jumbled; you DRAG the stages
 * into the right sequence (no typing), then explain ONE link to make it click. Another verb in the toolkit after
 * catch-the-lie; the real lesson mixes them, and the teacher can force text-only. Premium on the painted valley.
 */
type Card = { id: number; text: string };
const CORRECT = [
  { id: 0, text: "The Sun heats the water and it rises as vapor." },
  { id: 1, text: "The vapor cools high up and gathers into clouds." },
  { id: 2, text: "The clouds grow heavy and the rain falls back down." },
  { id: 3, text: "The water collects in rivers and runs to the sea." },
];
const START: Card[] = [CORRECT[2], CORRECT[0], CORRECT[3], CORRECT[1]];
const KEYS = ["cool", "cold", "condens", "temperature", "chill", "drop in temp", "colder"];
const FLIES = Array.from({ length: 16 }, (_, i) => ({ x: 6 + ((i * 83) % 88), y: 10 + ((i * 47) % 70), d: 3 + (i % 4), delay: (i % 6) * 0.5 }));

type Phase = "order" | "explain" | "done";

export default function TeachOrderPage() {
  const [cards, setCards] = useState<Card[]>(START);
  const [phase, setPhase] = useState<Phase>("order");
  const [input, setInput] = useState("");
  const [gloam, setGloam] = useState("augh — I dropped my cards and the whole water cycle's jumbled. put it back in order for me?");
  const [emotion, setEmotion] = useState<"lost" | "glad" | "eureka">("lost");

  const onReorder = (next: Card[]) => {
    if (phase !== "order") return;
    const before = cards.filter((c, i) => c.id === i).length;
    const after = next.filter((c, i) => c.id === i).length;
    setCards(next);
    if (after > before) sfx.lock();
    if (next.every((c, i) => c.id === i)) {
      setEmotion("glad");
      setGloam("YES — that's it, that's the water cycle! …okay but tell me ONE thing: why do the clouds form way up high and not down here?");
      setPhase("explain");
    }
  };

  const submit = () => {
    const t = input.toLowerCase();
    if (phase !== "explain" || input.trim().length < 8) return;
    if (KEYS.some((k) => t.includes(k))) {
      setEmotion("eureka");
      setGloam("OHH — it's COLDER up high, so the vapor cools and clumps into clouds. it all connects now.");
      setPhase("done");
    } else {
      setGloam("hmm, that's not the WHY yet. what's different about being high up? (think temperature…)");
    }
  };

  return (
    <div data-age-style="senior" lang="en" className="relative h-dvh w-full overflow-hidden bg-[#070d0c] text-ink">
      {[0, 1, 2, 3].map((k) => (
        <img key={k} src={`/art/senior/valley-${k}-lit.webp`} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
      ))}
      <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(120% 110% at 50% 38%, transparent 40%, rgb(5 10 9 / 0.78) 100%)" }} />
      {FLIES.map((f, i) => (
        <span key={i} aria-hidden className="to-fly pointer-events-none absolute rounded-full" style={{ left: `${f.x}%`, top: `${f.y}%`, width: 4, height: 4, background: "#d6ee8a", boxShadow: "0 0 10px 3px #d6ee8a", animationDuration: `${f.d}s`, animationDelay: `${f.delay}s` }} />
      ))}

      <div className="pointer-events-none absolute bottom-6 left-6 z-10 flex items-end gap-3">
        <motion.div animate={emotion === "eureka" ? { scale: [1, 1.12, 1] } : {}} transition={{ duration: 0.5 }} className="shrink-0 drop-shadow-[0_12px_16px_rgb(0_0_0/0.6)]">
          <GloamSprite height={140} walking={false} emotion={emotion === "eureka" ? "eureka" : "neutral"} />
        </motion.div>
        <AnimatePresence mode="wait">
          <motion.div key={gloam} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mb-8 max-w-sm rounded-2xl rounded-bl-sm border border-line bg-panel/95 px-4 py-2.5 shadow-xl">
            <p className={`text-sm leading-snug ${emotion === "eureka" ? "text-lantern" : "text-ink"}`}>{gloam}</p>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="absolute left-1/2 top-[12%] z-10 w-full max-w-xl -translate-x-1/2 px-5">
        <AnimatePresence mode="wait">
          <motion.p key={phase} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={`title mb-4 text-center italic drop-shadow-[0_2px_10px_rgb(0_0_0/0.8)] ${phase === "done" ? "text-2xl text-lantern" : "text-lg text-[#e8e0cf]"}`}>
            {phase === "order" ? "Drag the water cycle back into order." : phase === "explain" ? "You ordered it. Now explain one link." : "A candle lights."}
          </motion.p>
        </AnimatePresence>

        <Reorder.Group axis="y" values={cards} onReorder={onReorder} className="flex flex-col gap-2">
          {cards.map((c, i) => {
            const placed = c.id === i;
            const ordering = phase === "order";
            return (
              <Reorder.Item
                key={c.id}
                value={c}
                drag={ordering}
                whileHover={ordering ? { scale: 1.015, y: -1 } : {}}
                whileDrag={{ scale: 1.05, rotate: -1.2, boxShadow: "0 20px 44px rgba(0,0,0,0.55)", cursor: "grabbing" }}
                transition={{ type: "spring", stiffness: 520, damping: 34 }}
                className={`flex items-center gap-3 rounded-xl border px-4 py-3 shadow-lg backdrop-blur ${ordering ? (placed ? "cursor-grab border-lantern/55 bg-[#171206]/85" : "cursor-grab border-[#6b5836]/60 bg-[#120f0a]/85") : placed ? "border-lantern/50 bg-[#1a140a]/85" : "border-line bg-[#0c120e]/85"}`}
              >
                <motion.span className="title grid h-6 w-6 place-items-center rounded-full text-sm font-bold" animate={{ color: placed ? "#f4c66a" : "#8a7a58", backgroundColor: placed ? "rgba(244,198,106,0.14)" : "rgba(0,0,0,0)", scale: placed ? [1, 1.3, 1] : 1 }} transition={{ duration: 0.3 }}>
                  {i + 1}
                </motion.span>
                <span className="text-sm text-ink">{c.text}</span>
              </Reorder.Item>
            );
          })}
        </Reorder.Group>

        {phase === "explain" && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mx-auto mt-5 flex max-w-md items-center gap-2 rounded-full border border-[#6b5836]/50 bg-[#120f0a]/85 p-1.5 pl-5 backdrop-blur">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              autoFocus
              placeholder="Why do the clouds form up high?"
              className="min-w-0 flex-1 bg-transparent text-ink placeholder:text-ink-dim/60 focus:outline-none"
            />
            <button onClick={submit} disabled={input.trim().length < 8} className="rounded-full bg-lantern px-5 py-2 text-sm font-bold text-[#201604] transition hover:brightness-105 disabled:opacity-40">
              Teach
            </button>
          </motion.div>
        )}
      </div>

      <style>{`
        @keyframes to-fly { 0%,100%{transform:translate(0,0);opacity:.35} 50%{transform:translate(12px,-16px);opacity:.9} }
        .to-fly { animation-name: to-fly; animation-timing-function: ease-in-out; animation-iteration-count: infinite; }
        @media (prefers-reduced-motion: reduce){ .to-fly { animation: none !important } }
      `}</style>
    </div>
  );
}
