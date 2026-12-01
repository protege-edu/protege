"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { GloamSprite } from "@/components/world/GloamSprite";

type Phase = "idle" | "out" | "choose" | "venture" | "result";
const SAFE = 8;
const RISKY = 25;

/**
 * Gloam lives in the Haven (wandering while idle). An expedition is a GAMBLE of fireflies, never a source of them:
 * you stake fireflies to send Gloam out, and the reward is MOTHS (a collectible), not fireflies. The near grove is
 * a cheap, sure moth; the deep ruins stakes a lot for rare moths, or loses the whole stake. So you can never farm
 * fireflies here — the only way to get them is teaching.
 */
export function Expedition({ flies, onSpend, onMoths }: { flies: number; onSpend: (n: number) => void; onMoths: (n: number) => void }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<{ text: string; good: boolean } | null>(null);
  const [pos, setPos] = useState({ x: 46, y: 82 });
  const [walking, setWalking] = useState(false);

  useEffect(() => {
    if (phase !== "idle") return;
    const w = () => {
      setPos({ x: 20 + Math.random() * 56, y: 78 + Math.random() * 8 });
      setWalking(true);
    };
    const id = setInterval(w, 4200);
    return () => clearInterval(id);
  }, [phase]);

  const send = () => {
    setWalking(true);
    setPos({ x: 86, y: 82 });
    setPhase("out");
  };

  const choose = useCallback(
    (risky: boolean) => {
      onSpend(risky ? RISKY : SAFE); // stake is paid up front
      setPhase("venture");
      setWalking(true);
      setPos({ x: 112, y: 82 });
      setTimeout(() => {
        let text = "";
        let good = false;
        let moths = 0;
        if (!risky) {
          moths = 1;
          good = true;
          text = "Gloam came back from the near grove with a moth for your collection.";
        } else if (Math.random() < 0.55) {
          moths = 2 + Math.floor(Math.random() * 2);
          good = true;
          text = `Gloam braved the deep ruins and brought back ${moths} rare moths!`;
        } else {
          text = `The ruins were empty and the dark pressed close. Gloam lost the ${RISKY} ✦ stake and barely escaped.`;
        }
        if (moths) onMoths(moths);
        setResult({ text, good });
        setPhase("result");
        setWalking(true);
        setPos({ x: 46, y: 82 });
      }, 1900);
    },
    [onSpend, onMoths],
  );

  const onArrive = () => {
    setWalking(false);
    if (phase === "out") setPhase("choose");
  };

  const panel = phase === "choose" || phase === "venture" || phase === "result";

  return (
    <>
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
          disabled={flies < SAFE}
          className="absolute bottom-5 right-5 z-20 rounded-full border border-[#6b5836]/60 bg-[#120f0a]/85 px-5 py-2.5 text-sm font-bold text-ink backdrop-blur transition hover:brightness-110 disabled:opacity-45"
        >
          Send Gloam into the dark →
        </button>
      )}

      <AnimatePresence>
        {panel && (
          <motion.div key="exp" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-20 flex items-end justify-center pb-24" style={{ background: "linear-gradient(to top, rgb(5 8 10 / 0.8), transparent 46%)" }}>
            <div className="pointer-events-auto w-full max-w-lg px-4 text-center">
              {phase === "choose" && (
                <>
                  <p className="title text-xl italic text-[#e8e0cf]">A fork in the dark. Which way do you send it?</p>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <button onClick={() => choose(false)} disabled={flies < SAFE} className="rounded-xl border border-line bg-[#0c120e]/95 p-4 text-left transition hover:brightness-110 disabled:opacity-45">
                      <span className="block text-sm font-bold text-ink">The near grove</span>
                      <span className="block text-xs text-ink-dim">{SAFE} ✦ · a moth, for sure</span>
                    </button>
                    <button onClick={() => choose(true)} disabled={flies < RISKY} className="rounded-xl border border-[#7a1f26]/60 bg-[#140a0b]/95 p-4 text-left transition hover:brightness-110 disabled:opacity-45">
                      <span className="block text-sm font-bold text-ink">The deep ruins</span>
                      <span className="block text-xs text-ink-dim">{RISKY} ✦ · rare moths, or lose it all</span>
                    </button>
                  </div>
                </>
              )}
              {phase === "venture" && <p className="title text-xl italic text-[#8ea6c2]">Gloam slips into the dark…</p>}
              {phase === "result" && result && (
                <>
                  <p className={`title text-xl italic ${result.good ? "text-lantern" : "text-[#c98b8b]"}`}>{result.text}</p>
                  <button
                    onClick={() => {
                      setResult(null);
                      setPhase("idle");
                    }}
                    className="mt-4 rounded-full bg-lantern px-6 py-2 text-sm font-bold text-[#201604] transition hover:brightness-105"
                  >
                    Welcome it home
                  </button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
