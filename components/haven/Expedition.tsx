"use client";

import { useCallback, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { GloamSprite } from "@/components/world/GloamSprite";

type Phase = "idle" | "out" | "choose" | "venture" | "result";

/**
 * Expeditions — the Haven's active strategic play. Send Gloam out past your light into the dark; it reaches a fork
 * and you choose the safe grove (a small sure reward) or the deep ruins (a big haul, or nothing). It walks back
 * with the loot. Risk/reward you actually decide — the tactical beat between building. (Costs/cooldowns + rarer
 * loot like new building types and moths come next.)
 */
export function Expedition({ onReward }: { onReward: (n: number) => void }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<{ text: string; flies: number } | null>(null);

  const choose = useCallback(
    (risky: boolean) => {
      setPhase("venture");
      setTimeout(() => {
        let flies = 0;
        let text = "";
        if (!risky) {
          flies = 8 + Math.floor(Math.random() * 8);
          text = `Gloam came back from the near grove with a handful of fireflies. +${flies} ✦`;
        } else if (Math.random() < 0.6) {
          flies = 24 + Math.floor(Math.random() * 20);
          text = `Gloam braved the deep ruins and struck a hoard! +${flies} ✦`;
        } else {
          text = "The ruins were empty and the dark pressed close — Gloam fled with nothing. (No harm done.)";
        }
        if (flies) onReward(flies);
        setResult({ text, flies });
        setPhase("result");
      }, 1900);
    },
    [onReward],
  );

  const leftFor = phase === "out" || phase === "choose" ? "84%" : phase === "venture" ? "110%" : "50%";
  const walking = phase === "out" || phase === "venture" || phase === "result";

  return (
    <>
      {phase === "idle" && (
        <button
          onClick={() => setPhase("out")}
          className="absolute bottom-5 right-5 z-20 rounded-full border border-[#6b5836]/60 bg-[#120f0a]/85 px-5 py-2.5 text-sm font-bold text-ink backdrop-blur transition hover:brightness-110"
        >
          Send Gloam into the dark →
        </button>
      )}

      {phase !== "idle" && (
        <div className="pointer-events-none absolute inset-0 z-20">
          <motion.div
            className="absolute bottom-[16%]"
            style={{ transform: "translate(-50%, 0)" }}
            initial={{ left: "50%" }}
            animate={{ left: leftFor }}
            transition={{ duration: phase === "result" ? 1.6 : 2.1, ease: "easeInOut" }}
            onAnimationComplete={() => {
              if (phase === "out") setPhase("choose");
            }}
          >
            <div className="drop-shadow-[0_10px_14px_rgb(0_0_0/0.6)]">
              <GloamSprite height={118} walking={walking} />
            </div>
          </motion.div>

          <AnimatePresence>
            {phase === "choose" && (
              <motion.div key="choose" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="pointer-events-auto absolute left-1/2 top-[20%] w-full max-w-md -translate-x-1/2 px-4 text-center">
                <p className="title text-lg italic text-[#e8e0cf] drop-shadow-[0_2px_10px_rgb(0_0_0/0.8)]">A fork in the dark. Which way do you send it?</p>
                <div className="mt-4 flex justify-center gap-3">
                  <button onClick={() => choose(false)} className="rounded-xl border border-line bg-[#0c120e]/90 px-5 py-3 text-left transition hover:brightness-110">
                    <span className="block text-sm font-bold text-ink">The near grove</span>
                    <span className="block text-xs text-ink-dim">safe · a small, sure reward</span>
                  </button>
                  <button onClick={() => choose(true)} className="rounded-xl border border-[#7a1f26]/60 bg-[#140a0b]/90 px-5 py-3 text-left transition hover:brightness-110">
                    <span className="block text-sm font-bold text-ink">The deep ruins</span>
                    <span className="block text-xs text-ink-dim">risky · a big haul, or nothing</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {phase === "venture" && (
              <motion.p key="venture" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="title absolute left-1/2 top-[24%] -translate-x-1/2 text-lg italic text-[#8ea6c2] drop-shadow-[0_2px_10px_rgb(0_0_0/0.8)]">
                Gloam slips into the dark…
              </motion.p>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {phase === "result" && result && (
              <motion.div key="result" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="pointer-events-auto absolute left-1/2 top-[20%] w-full max-w-md -translate-x-1/2 px-4 text-center">
                <p className={`title text-lg italic drop-shadow-[0_2px_10px_rgb(0_0_0/0.8)] ${result.flies ? "text-lantern" : "text-ink-dim"}`}>{result.text}</p>
                <button
                  onClick={() => {
                    setPhase("idle");
                    setResult(null);
                  }}
                  className="mt-4 rounded-full bg-lantern px-6 py-2 text-sm font-bold text-[#201604] transition hover:brightness-105"
                >
                  Welcome it home
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </>
  );
}
