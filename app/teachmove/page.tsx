"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { GloamSprite } from "@/components/world/GloamSprite";
import * as sfx from "@/components/codex/sound";

/**
 * A teaching MOVE (isolated dev route) — proving teaching isn't just typing. "Catch the lie": Gloam says something
 * confidently wrong, you TAP the mistake (no typing), Gloam reels, and then you fix it in one line. Tap + one
 * sentence, not a wall of text. This is one move in a toolkit (order-the-steps, build-it, connect-it) that the real
 * lesson will mix; the teacher picks text-only vs mixed. Premium on the painted valley.
 */

// the lie, as words you can tap. The wrong word is the one that makes it false.
const LIE = "Easy — it gets hotter in summer because the Earth moves CLOSER to the Sun.".split(" ");
const WRONG = LIE.findIndex((w) => w.replace(/[^A-Za-z]/g, "") === "CLOSER");
const KEYS = ["tilt", "tilted", "tips", "tipped", "axis", "lean", "leans", "angle", "angled", "direct"];

const FLIES = Array.from({ length: 16 }, (_, i) => ({ x: 6 + ((i * 83) % 88), y: 10 + ((i * 47) % 70), d: 3 + (i % 4), delay: (i % 6) * 0.5 }));

type Phase = "lie" | "fix" | "done";

export default function TeachMovePage() {
  const [phase, setPhase] = useState<Phase>("lie");
  const [caught, setCaught] = useState<number | null>(null);
  const [wrongTap, setWrongTap] = useState(false);
  const [input, setInput] = useState("");
  const [gloam, setGloam] = useState("Seasons? easy. it gets hotter in summer because the Earth moves CLOSER to the sun. the Professor told me.");
  const [emotion, setEmotion] = useState<"smug" | "rattled" | "eureka">("smug");

  const tapWord = (i: number) => {
    if (phase !== "lie") return;
    if (i === WRONG) {
      sfx.strike();
      setCaught(i);
      setEmotion("rattled");
      setGloam("…wait. “closer”? that's… not the reason? okay. then WHY does it get hotter? tell me.");
      setPhase("fix");
    } else {
      sfx.miss();
      setWrongTap(true);
      setEmotion("smug");
      setGloam("nope, that part's fine. the Professor was very confident. keep looking.");
      setTimeout(() => setWrongTap(false), 700);
    }
  };

  const submitFix = () => {
    const t = input.toLowerCase();
    if (phase !== "fix" || input.trim().length < 8) return;
    if (KEYS.some((k) => t.includes(k))) {
      setEmotion("eureka");
      setGloam("OHHH. it's the TILT. we LEAN toward the sun, so the light hits harder. …the Professor lied to me.");
      setPhase("done");
    } else {
      setGloam("hmm. that doesn't tell me WHY it's warmer. what's actually different about summer? (try “tilt”…ish.)");
    }
  };

  return (
    <div data-age-style="senior" lang="en" className="relative h-dvh w-full overflow-hidden bg-[#070d0c] text-ink">
      {/* the painted valley */}
      {[0, 1, 2, 3].map((k) => (
        <img key={k} src={`/art/senior/valley-${k}-lit.webp`} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
      ))}
      <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(120% 110% at 50% 40%, transparent 42%, rgb(5 10 9 / 0.72) 100%)" }} />
      {FLIES.map((f, i) => (
        <span key={i} aria-hidden className="tm-fly pointer-events-none absolute rounded-full" style={{ left: `${f.x}%`, top: `${f.y}%`, width: 4, height: 4, background: "#d6ee8a", boxShadow: "0 0 10px 3px #d6ee8a", animationDuration: `${f.d}s`, animationDelay: `${f.delay}s` }} />
      ))}

      {/* Gloam + its voice */}
      <div className="pointer-events-none absolute bottom-6 left-6 z-10 flex items-end gap-3">
        <motion.div initial={false} animate={emotion === "eureka" ? { scale: [1, 1.12, 1] } : {}} transition={{ duration: 0.5 }} className="shrink-0 drop-shadow-[0_12px_16px_rgb(0_0_0/0.6)]">
          <GloamSprite height={140} walking={false} emotion={emotion} />
        </motion.div>
        <AnimatePresence mode="wait">
          <motion.div key={gloam} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mb-8 max-w-sm rounded-2xl rounded-bl-sm border border-line bg-panel/95 px-4 py-2.5 shadow-xl">
            <p className={`text-sm leading-snug ${emotion === "eureka" ? "text-lantern" : "text-ink"}`}>{gloam}</p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* the move */}
      <div className="absolute left-1/2 top-[16%] z-10 w-full max-w-2xl -translate-x-1/2 px-5 text-center">
        <AnimatePresence mode="wait">
          {phase === "lie" && (
            <motion.p key="prompt" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="title mb-4 text-lg italic text-[#e8e0cf] drop-shadow-[0_2px_10px_rgb(0_0_0/0.8)]">
              {"Gloam's got it wrong. Tap the mistake."}
            </motion.p>
          )}
          {phase === "fix" && (
            <motion.p key="fixp" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="title mb-4 text-lg italic text-[#e8e0cf] drop-shadow-[0_2px_10px_rgb(0_0_0/0.8)]">
              You caught it. Now tell Gloam the truth.
            </motion.p>
          )}
          {phase === "done" && (
            <motion.p key="donep" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="title mb-4 text-2xl italic text-lantern drop-shadow-[0_2px_14px_rgb(0_0_0/0.8)]">
              A candle lights.
            </motion.p>
          )}
        </AnimatePresence>

        {/* the sentence, as tappable chips */}
        <motion.div animate={wrongTap ? { x: [0, -7, 7, -5, 5, 0] } : {}} transition={{ duration: 0.38 }} className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-2">
          {LIE.map((w, i) => {
            const isCaught = caught === i;
            const live = phase === "lie";
            return (
              <motion.button
                key={i}
                onClick={() => tapWord(i)}
                disabled={!live}
                whileHover={live ? { y: -3, backgroundColor: "rgba(255,255,255,0.1)" } : {}}
                whileTap={live ? { scale: 0.88 } : {}}
                animate={isCaught ? { scale: [1, 1.18, 1] } : {}}
                transition={{ duration: 0.3 }}
                className={`title relative rounded-lg px-1.5 text-xl italic sm:text-2xl ${isCaught ? "text-[#d98b8b]" : "text-[#e8e0cf]"} ${live ? "cursor-pointer" : "cursor-default"}`}
              >
                {w}
                {isCaught && (
                  <motion.span aria-hidden className="pointer-events-none absolute inset-x-0.5 top-1/2 h-[2.5px] rounded-full bg-[#d98b8b]" style={{ transformOrigin: "left", boxShadow: "0 0 8px #d98b8b" }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.28, ease: "easeOut" }} />
                )}
              </motion.button>
            );
          })}
        </motion.div>

        {phase === "fix" && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mx-auto mt-6 flex max-w-md items-center gap-2 rounded-full border border-[#6b5836]/50 bg-[#120f0a]/85 p-1.5 pl-5 backdrop-blur">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submitFix()}
              autoFocus
              placeholder="So why is it really warmer in summer?"
              className="min-w-0 flex-1 bg-transparent text-ink placeholder:text-ink-dim/60 focus:outline-none"
            />
            <button onClick={submitFix} disabled={input.trim().length < 8} className="rounded-full bg-lantern px-5 py-2 text-sm font-bold text-[#201604] transition hover:brightness-105 disabled:opacity-40">
              Teach
            </button>
          </motion.div>
        )}
      </div>

      <style>{`
        @keyframes tm-fly { 0%,100%{transform:translate(0,0);opacity:.35} 50%{transform:translate(12px,-16px);opacity:.9} }
        .tm-fly { animation-name: tm-fly; animation-timing-function: ease-in-out; animation-iteration-count: infinite; }
        @media (prefers-reduced-motion: reduce){ .tm-fly { animation: none !important } }
      `}</style>
    </div>
  );
}
