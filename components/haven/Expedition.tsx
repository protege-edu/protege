"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { GloamSprite } from "@/components/world/GloamSprite";

type Phase = "idle" | "out" | "choose" | "venture" | "result";

/**
 * Gloam lives in the Haven. While idle it wanders the sanctuary you've lit (walking, then pausing to breathe), so
 * the place feels inhabited. "Send Gloam into the dark" sends that same Gloam out past the light to a risk/reward
 * fork — safe grove (small sure reward) or deep ruins (big haul or nothing) — and it walks back with the loot, then
 * resumes wandering. (Costs/cooldowns + rarer loot like moths and new buildings come next.)
 */
export function Expedition({ onReward }: { onReward: (n: number) => void }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<{ text: string; flies: number } | null>(null);
  const [pos, setPos] = useState({ x: 46, y: 82 });
  const [walking, setWalking] = useState(false);

  // wander the haven while idle
  useEffect(() => {
    if (phase !== "idle") return;
    const wander = () => {
      setPos({ x: 20 + Math.random() * 56, y: 78 + Math.random() * 8 });
      setWalking(true);
    };
    const id = setInterval(wander, 4200);
    return () => clearInterval(id);
  }, [phase]);

  const send = () => {
    setWalking(true);
    setPos({ x: 86, y: 82 });
    setPhase("out");
  };

  const choose = useCallback(
    (risky: boolean) => {
      setPhase("venture");
      setWalking(true);
      setPos({ x: 112, y: 82 });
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
        setWalking(true);
        setPos({ x: 46, y: 82 });
      }, 1900);
    },
    [onReward],
  );

  const onArrive = () => {
    setWalking(false);
    if (phase === "out") setPhase("choose");
  };

  return (
    <>
      {/* Gloam, living in the haven */}
      <motion.div
        className="pointer-events-none absolute z-20"
        style={{ transform: "translate(-50%, -100%)" }}
        initial={{ left: "46%", top: "82%" }}
        animate={{ left: `${pos.x}%`, top: `${pos.y}%` }}
        transition={{ duration: phase === "result" ? 1.6 : 2.2, ease: "easeInOut" }}
        onAnimationComplete={onArrive}
      >
        <motion.div className="drop-shadow-[0_10px_14px_rgb(0_0_0/0.6)]" animate={walking ? {} : { y: [0, -4, 0] }} transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}>
          <GloamSprite height={108} walking={walking} />
        </motion.div>
      </motion.div>

      {phase === "idle" && (
        <button
          onClick={send}
          className="absolute bottom-5 right-5 z-20 rounded-full border border-[#6b5836]/60 bg-[#120f0a]/85 px-5 py-2.5 text-sm font-bold text-ink backdrop-blur transition hover:brightness-110"
        >
          Send Gloam into the dark →
        </button>
      )}

      <AnimatePresence>
        {phase === "choose" && (
          <motion.div key="choose" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute left-1/2 top-[20%] z-20 w-full max-w-md -translate-x-1/2 px-4 text-center">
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
          <motion.p key="venture" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="title absolute left-1/2 top-[24%] z-20 -translate-x-1/2 text-lg italic text-[#8ea6c2] drop-shadow-[0_2px_10px_rgb(0_0_0/0.8)]">
            Gloam slips into the dark…
          </motion.p>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {phase === "result" && result && (
          <motion.div key="result" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute left-1/2 top-[20%] z-20 w-full max-w-md -translate-x-1/2 px-4 text-center">
            <p className={`title text-lg italic drop-shadow-[0_2px_10px_rgb(0_0_0/0.8)] ${result.flies ? "text-lantern" : "text-ink-dim"}`}>{result.text}</p>
            <button
              onClick={() => {
                setResult(null);
                setPhase("idle");
              }}
              className="mt-4 rounded-full bg-lantern px-6 py-2 text-sm font-bold text-[#201604] transition hover:brightness-105"
            >
              Welcome it home
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
