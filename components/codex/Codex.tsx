"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { GloamSprite } from "@/components/world/GloamSprite";
import { CodexStage, type CodexStageHandle } from "./CodexStage";
import { CodexWorld } from "./CodexWorld";
import { GildedButton } from "./GildedButton";
import * as sfx from "./sound";

/**
 * THE CODEX — the first page. Gloam believes a lie a liar (the Professor) scrawled into the book; it defends the
 * lie and only a real explanation of the truth rewrites the page. When you land it, the illustration rewrites
 * itself in a GPU cinematic, the lie is struck out, the true page is written, and Gloam turns on its source.
 * This is the vertical slice: one page, one lie, hand-authored — to prove the rewrite moment feels like magic.
 */

const ART = {
  lie: "/art/senior/codex/seasons_lie.webp",
  truth: "/art/senior/codex/seasons_true.webp",
  parchment: "/art/senior/codex/parchment.webp",
  cover: "/art/senior/codex/cover.webp",
};

const LIE_TEXT = "And so the world grows warm in summer because the Earth draws CLOSER to the Sun.";
const TRUE_TEXT = "And so the world grows warm because the Earth is tilted — in summer your half leans toward the Sun, and its light falls more directly.";

// does the explanation actually carry the real idea? (the slice's stand-in for the real Zod judge)
const KEYS = ["tilt", "tilted", "tips", "tipped", "axis", "lean", "leans", "leaning", "angle", "angled", "direct", "directly"];
const landsTheTruth = (s: string) => {
  const t = s.toLowerCase();
  return s.trim().length > 14 && KEYS.some((k) => t.includes(k));
};

const OPENING = "seasons? easy. we get CLOSER to the sun in summer. the Professor told me — small guy, big hat. he has never once been wrong.";
const PUSHBACK = [
  "you said that like it's a magic word. the Professor said CLOSER is warmer. tell me WHY closer is wrong, or he stays right.",
  "hm. keep going. if it were just closeness, the whole planet would be hot at once — so why is it summer up here and winter down there at the SAME time? the Professor never mentioned that.",
];
const NUDGE = "...okay. i'm listening. think about the two halves of the earth at the same moment — what's different about how the sunlight hits them?";
const CRACK = "...oh. OH. it's the TILT. we LEAN toward it. ...the Professor lied to me. i trusted a guy in a big hat. say it one more time so i know it's real.";

type Phase = "lie" | "rewriting" | "true";

export function Codex() {
  const stage = useRef<CodexStageHandle>(null);
  const [opened, setOpened] = useState(false);
  const [inWorld, setInWorld] = useState(false);
  const [ventured, setVentured] = useState(false);
  const [phase, setPhase] = useState<Phase>("lie");
  const [gloamLine, setGloamLine] = useState(OPENING);
  const [input, setInput] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [emotion, setEmotion] = useState<"smug" | "thinking" | "eureka">("smug");

  const submit = async () => {
    const said = input.trim();
    if (!said || phase !== "lie") return;
    setInput("");

    if (landsTheTruth(said)) {
      setPhase("rewriting");
      setEmotion("thinking");
      setGloamLine("...wait.");
      sfx.strike();
      sfx.flare();
      await stage.current?.rewrite();
      sfx.resolve();
      setEmotion("eureka");
      setGloamLine(CRACK);
      setPhase("true");
      return;
    }

    // the lie holds — Gloam defends, escalating, then softens with a hint (never the answer)
    const n = attempts + 1;
    setAttempts(n);
    sfx.pageTurn();
    setEmotion("thinking");
    setGloamLine(n >= 3 ? NUDGE : PUSHBACK[Math.min(n - 1, PUSHBACK.length - 1)]);
  };

  return (
    <div className="relative flex h-dvh w-full flex-col items-center justify-center gap-5 overflow-hidden bg-[#0b100f] px-4 py-5" style={{ perspective: "1800px" }}>
      {/* the room: a pool of lantern light in the dark */}
      <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(62% 58% at 50% 40%, rgb(42 33 17 / 0.55), transparent 72%)" }} />

      {/* the closed tome — a full-bleed splash you open to begin (opaque, so nothing shows behind it) */}
      <AnimatePresence>
        {!opened && (
          <motion.div
            key="cover"
            className="absolute inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#070908]"
            style={{ transformOrigin: "left center", transformStyle: "preserve-3d" }}
            exit={{ rotateY: -112, opacity: 0, transition: { duration: 1, ease: "easeIn" } }}
          >
            <motion.img
              src={ART.cover}
              alt="An ancient tome lit by a hanging lantern"
              className="absolute inset-0 h-full w-full object-cover"
              initial={{ scale: 1.12, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 1.3, ease: "easeOut" }}
            />
            <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(120% 95% at 50% 38%, transparent 26%, rgb(5 8 7 / 0.9) 100%)" }} />
            <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(34% 26% at 50% 52%, rgb(4 7 6 / 0.66), transparent 72%)" }} />
            <div className="relative z-10 flex flex-col items-center gap-7 text-center">
              <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.9 }} className="title text-4xl font-bold text-[#f0d99a] drop-shadow-[0_2px_18px_rgb(0_0_0/0.9)] sm:text-5xl">
                The Codex
              </motion.h1>
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }}>
                <GildedButton
                  onClick={() => {
                    sfx.pageTurn();
                    sfx.flare();
                    sfx.resolve();
                    setOpened(true);
                  }}
                >
                  Open the Codex
                </GildedButton>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* the venture — the book falls away and you drop into the world you just made */}
      <AnimatePresence>
        {inWorld && (
          <CodexWorld
            scene={ART.truth}
            onDone={() => {
              setInWorld(false);
              setVentured(true);
            }}
          />
        )}
      </AnimatePresence>

      {/* a warm pool of lantern light cradling the book */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[92%] w-[74%] -translate-x-1/2 -translate-y-1/2" style={{ background: "radial-gradient(ellipse at center, rgb(126 90 34 / 0.4), transparent 72%)", filter: "blur(22px)" }} />

      {/* the open book: a leather-and-gold edge around a parchment page */}
      <div className="relative w-full max-w-2xl rounded-[14px] p-[3px] shadow-[0_40px_95px_rgb(0_0_0/0.72)]" style={{ background: "linear-gradient(150deg,#45371b,#1b130a)" }}>
        <div className="rounded-[12px] px-6 py-6 sm:px-9 sm:py-8" style={{ backgroundImage: `url(${ART.parchment})`, backgroundSize: "cover", backgroundPosition: "center", boxShadow: "inset 0 0 80px rgb(30 18 6 / 0.5)" }}>
          {/* chapter heading */}
          <p className="title mb-3 text-center text-sm italic tracking-wide text-[#8a6a2e]/90">Chapter the First · The Crooked Seasons</p>

          {/* the illuminated plate, in a gold frame with corner flourishes */}
          <div className="relative mx-auto aspect-[16/9] max-h-[38vh] w-full">
            <div className="absolute inset-0 overflow-hidden rounded-[5px]" style={{ boxShadow: "inset 0 0 0 2px rgb(190 152 70 / 0.6), inset 0 0 40px rgb(14 9 3 / 0.65), 0 2px 10px rgb(0 0 0 / 0.5)" }}>
              <CodexStage ref={stage} lie={ART.lie} truth={ART.truth} />
              {phase === "true" && (
                <motion.div aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(circle at 50% 42%, rgb(244 198 106 / 0.16), transparent 62%)" }} />
              )}
            </div>
            {[
              ["left-[-5px] top-[-5px] border-l-2 border-t-2"],
              ["right-[-5px] top-[-5px] border-r-2 border-t-2"],
              ["left-[-5px] bottom-[-5px] border-l-2 border-b-2"],
              ["right-[-5px] bottom-[-5px] border-r-2 border-b-2"],
            ].map(([c], i) => (
              <span key={i} className={`pointer-events-none absolute h-4 w-4 border-[#c6a24d] ${c}`} />
            ))}
          </div>

          {/* the page's hand, written with an illuminated initial */}
          <div className="relative mt-5 min-h-[6rem]">
            <AnimatePresence mode="wait">
              {phase === "true" ? (
                <motion.div key="true" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
                  <p className="title text-sm italic leading-relaxed text-[#6b5836]/70 line-through decoration-[#7a1f26]/80 decoration-2">{LIE_TEXT}</p>
                  <motion.p
                    className="title mt-2 text-lg italic leading-relaxed text-[#7a5c16] sm:text-xl"
                    initial={{ clipPath: "inset(0 100% 0 0)" }}
                    animate={{ clipPath: "inset(0 0% 0 0)" }}
                    transition={{ delay: 0.35, duration: 1.1, ease: "easeInOut" }}
                  >
                    <span className="title float-left mr-2 mt-1 text-[2.7em] font-bold leading-[0.66] text-[#9a7420]">{TRUE_TEXT.charAt(0)}</span>
                    {TRUE_TEXT.slice(1)}
                  </motion.p>
                </motion.div>
              ) : (
                <motion.p
                  key="lie"
                  className="title text-lg italic leading-relaxed text-[#4a3012] sm:text-xl"
                  animate={phase === "rewriting" ? { opacity: [1, 0.4, 1], x: [0, -2, 2, 0] } : {}}
                  transition={{ duration: 0.3, repeat: phase === "rewriting" ? Infinity : 0 }}
                >
                  <span className="title float-left mr-2 mt-1 text-[2.7em] font-bold leading-[0.66] text-[#7a1f26]">{LIE_TEXT.charAt(0)}</span>
                  {LIE_TEXT.slice(1)}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Gloam speaks, and you answer — grouped so they never collide */}
      <div className="relative z-10 flex w-full max-w-2xl items-end gap-3">
        <div className="shrink-0 drop-shadow-[0_10px_16px_rgb(0_0_0/0.6)]">
          <GloamSprite height={104} walking={false} />
        </div>
        <div className="flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={gloamLine}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mb-2 rounded-2xl rounded-bl-sm border border-line bg-panel/95 px-4 py-2.5 shadow-xl"
            >
              <p className={`text-sm leading-snug ${emotion === "eureka" ? "text-lantern" : "text-ink"}`}>{gloamLine}</p>
            </motion.div>
          </AnimatePresence>

          {phase !== "true" ? (
            <div className="flex items-center gap-2 rounded-full border border-[#6b5836]/50 bg-[#120f0a]/85 p-1.5 pl-5 backdrop-blur">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submit()}
                disabled={phase === "rewriting"}
                placeholder="Explain why the seasons really change…"
                aria-label="Explain the truth to rewrite the page"
                className="min-w-0 flex-1 bg-transparent text-ink placeholder:text-ink-dim/60 focus:outline-none"
              />
              <GildedButton onClick={submit} disabled={phase === "rewriting" || !input.trim()} className="!px-5 !py-2">
                Teach
              </GildedButton>
            </div>
          ) : !ventured ? (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }}>
              <GildedButton
                onClick={() => {
                  sfx.pageTurn();
                  setInWorld(true);
                }}
              >
                Step into the page →
              </GildedButton>
            </motion.div>
          ) : (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="pl-2 text-sm text-ink-dim">
              One lie down — and that liar will be back. The next page waits.
            </motion.p>
          )}
        </div>
      </div>
    </div>
  );
}
