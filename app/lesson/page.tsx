"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, Reorder } from "motion/react";
import { GloamSprite } from "@/components/world/GloamSprite";
import { EurekaBurst } from "@/components/teach/EurekaBurst";
import * as sfx from "@/components/codex/sound";

/**
 * A whole mini-lesson in one loop (isolated dev route) — the vision, connected. You teach one concept with a
 * VARIED move (catch-the-lie: tap), a candle lights, then another concept with another move (order-the-steps:
 * drag), a second candle lights — and the fireflies you earn FLOW INTO YOUR HAVEN (written to its save). Teaching
 * (varied, not just typing) → candles → fireflies → the reward you actually want. One topic: the water cycle.
 */

const LIE = "Rain falls because the clouds get too TIRED to hold the water.".split(" ");
const LIE_WRONG = LIE.findIndex((w) => w.replace(/[^A-Za-z]/g, "") === "TIRED");
const LIE_KEYS = ["heav", "big", "droplet", "grow", "weight", "condens", "cool", "merge"];

type Card = { id: number; text: string };
const STEPS = [
  { id: 0, text: "The Sun heats the water and it rises as vapor." },
  { id: 1, text: "The vapor cools up high and gathers into clouds." },
  { id: 2, text: "The droplets grow heavy and rain falls down." },
  { id: 3, text: "The water collects in rivers and runs to the sea." },
];
const STEP_START: Card[] = [STEPS[2], STEPS[0], STEPS[3], STEPS[1]];
const STEP_KEYS = ["cool", "cold", "condens", "temperature", "colder", "chill"];

const FLIES = Array.from({ length: 16 }, (_, i) => ({ x: 6 + ((i * 83) % 88), y: 8 + ((i * 47) % 70), d: 3 + (i % 4), delay: (i % 6) * 0.5 }));
const REWARD = 18;

type Phase = "m1tap" | "m1fix" | "m2order" | "m2fix" | "reward";

function creditHaven(n: number) {
  try {
    const raw = localStorage.getItem("protege-haven-v1");
    const s = raw ? JSON.parse(raw) : { flies: 0, lanterns: [], gardens: [], groves: [] };
    s.flies = (s.flies ?? 0) + n;
    s.lastSeen = Date.now();
    localStorage.setItem("protege-haven-v1", JSON.stringify(s));
  } catch {
    /* no storage */
  }
}

export default function LessonPage() {
  const [phase, setPhase] = useState<Phase>("m1tap");
  const [caught, setCaught] = useState<number | null>(null);
  const [cards, setCards] = useState<Card[]>(STEP_START);
  const [input, setInput] = useState("");
  const [candles, setCandles] = useState(0);
  const [gloam, setGloam] = useState("okay, the water cycle. rain falls because the clouds get too TIRED to hold the water. …right?");
  const [emotion, setEmotion] = useState<"smug" | "rattled" | "glad" | "eureka">("smug");
  const [burstN, setBurstN] = useState(0);
  const [showBurst, setShowBurst] = useState(false);
  const [wrongTap, setWrongTap] = useState(0); // bump to shake the sentence on a wrong guess

  const say = (t: string, e: typeof emotion) => {
    setGloam(t);
    setEmotion(e);
  };
  const fireEureka = () => {
    setBurstN((n) => n + 1);
    setShowBurst(true);
  };

  // parallax: the painted valley layers drift against each other (slow idle sway + cursor), imperatively so there
  // are no per-frame re-renders.
  const layerRefs = useRef<(HTMLImageElement | null)[]>([]);
  const mouse = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let t = 0;
    let last = 0;
    const loop = (ts: number) => {
      const dt = last ? (ts - last) / 1000 : 0;
      last = ts;
      t += dt;
      const px = reduce ? 0 : Math.sin(t * 0.3) * 0.4 + mouse.current.x * 0.6;
      const py = reduce ? 0 : Math.cos(t * 0.24) * 0.25 + mouse.current.y * 0.5;
      layerRefs.current.forEach((el, k) => {
        if (el) el.style.transform = `translate(${px * (k + 1) * 9}px, ${py * (k + 1) * 7}px) scale(1.16)`;
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const tapWord = (i: number) => {
    if (phase !== "m1tap") return;
    if (i === LIE_WRONG) {
      sfx.strike();
      setCaught(i);
      say("…clouds don't get tired? okay. then WHY does the rain actually fall? tell me.", "rattled");
      setPhase("m1fix");
    } else {
      sfx.miss();
      setWrongTap((n) => n + 1);
      say("no, that bit's fine. keep looking.", "smug");
    }
  };

  const fix1 = () => {
    if (input.trim().length < 8) return;
    if (LIE_KEYS.some((k) => input.toLowerCase().includes(k))) {
      setCandles(1);
      setInput("");
      fireEureka();
      say("OH — the droplets grow HEAVY until they fall. one candle lit. now, my cards are jumbled…", "glad");
      setPhase("m2order");
    } else say("hmm, that's not the real reason yet. what happens to the little droplets?", "rattled");
  };

  const onReorder = (next: Card[]) => {
    if (phase !== "m2order") return;
    const before = cards.filter((c, i) => c.id === i).length;
    const after = next.filter((c, i) => c.id === i).length;
    setCards(next);
    if (after > before) sfx.lock(); // a card just landed in its right slot
    if (next.every((c, i) => c.id === i)) {
      say("that's the cycle! last thing — why do the clouds form way up high?", "glad");
      setPhase("m2fix");
    }
  };

  const fix2 = () => {
    if (input.trim().length < 8) return;
    if (STEP_KEYS.some((k) => input.toLowerCase().includes(k))) {
      setCandles(2);
      creditHaven(REWARD);
      fireEureka();
      say("it's COLDER up high, so the vapor cools into clouds. …I actually get it now.", "eureka");
      setPhase("reward");
    } else say("not quite — what's different about being high up? (temperature…)", "glad");
  };

  return (
    <div
      data-age-style="senior"
      lang="en"
      className="relative h-dvh w-full overflow-hidden bg-[#070d0c] text-ink"
      onMouseMove={(e) => (mouse.current = { x: (e.clientX / window.innerWidth - 0.5) * 2, y: (e.clientY / window.innerHeight - 0.5) * 2 })}
    >
      {[0, 1, 2, 3].map((k) => (
        <img
          key={k}
          ref={(el) => {
            layerRefs.current[k] = el;
          }}
          src={`/art/senior/valley-${k}-lit.webp`}
          alt=""
          aria-hidden
          className="absolute inset-0 h-full w-full object-cover"
          style={{ willChange: "transform" }}
        />
      ))}
      <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(120% 110% at 50% 38%, transparent 40%, rgb(5 10 9 / 0.78) 100%)" }} />
      {FLIES.map((f, i) => (
        <span key={i} aria-hidden className="ls-fly pointer-events-none absolute rounded-full" style={{ left: `${f.x}%`, top: `${f.y}%`, width: 4, height: 4, background: "#d6ee8a", boxShadow: "0 0 10px 3px #d6ee8a", animationDuration: `${f.d}s`, animationDelay: `${f.delay}s` }} />
      ))}

      {/* candle meter */}
      <div className="absolute left-1/2 top-5 z-10 flex -translate-x-1/2 items-center gap-3 rounded-full border border-[#6b5836]/50 bg-[#0c120e]/80 px-5 py-2 backdrop-blur">
        {[0, 1].map((i) => (
          <motion.span key={i} animate={{ color: candles > i ? "#f4c66a" : "#45505f", textShadow: candles > i ? "0 0 12px rgba(244,198,106,.8)" : "none" }} className="text-xl leading-none">
            ✦
          </motion.span>
        ))}
        <span className="text-xs text-ink-dim">the water cycle</span>
      </div>

      {/* Gloam */}
      <div className="pointer-events-none absolute bottom-6 left-6 z-10 flex items-end gap-3">
        <motion.div animate={emotion === "eureka" ? { scale: [1, 1.12, 1] } : {}} transition={{ duration: 0.5 }} className="shrink-0 drop-shadow-[0_12px_16px_rgb(0_0_0/0.6)]">
          <GloamSprite height={138} walking={false} emotion={emotion === "glad" ? "neutral" : emotion} />
        </motion.div>
        <AnimatePresence mode="wait">
          <motion.div key={gloam} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mb-8 max-w-sm rounded-2xl rounded-bl-sm border border-line bg-panel/95 px-4 py-2.5 shadow-xl">
            <p className={`text-sm leading-snug ${emotion === "eureka" ? "text-lantern" : "text-ink"}`}>{gloam}</p>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="absolute left-1/2 top-[14%] z-10 w-full max-w-xl -translate-x-1/2 px-5 text-center">
        <AnimatePresence mode="wait">
          <motion.p key={phase} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="title mb-4 text-lg italic text-[#e8e0cf] drop-shadow-[0_2px_10px_rgb(0_0_0/0.8)]">
            {phase === "m1tap" ? "Gloam's got it wrong. Tap the mistake." : phase === "m1fix" ? "You caught it — now tell it the truth." : phase === "m2order" ? "Drag the water cycle into order." : phase === "m2fix" ? "Explain the last link." : "The lesson is done."}
          </motion.p>
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {/* move 1: catch the lie — tappable word-chips that lift on hover, press down, and get a drawn-on strike */}
          {(phase === "m1tap" || phase === "m1fix") && (
            <motion.div key="move1" initial={{ opacity: 0, x: -28 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -44, filter: "blur(4px)" }} transition={{ type: "spring", stiffness: 260, damping: 26 }}>
              <motion.div animate={wrongTap ? { x: [0, -7, 7, -5, 5, 0] } : {}} transition={{ duration: 0.38 }} className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-2">
                {LIE.map((w, i) => {
                  const isCaught = caught === i;
                  const live = phase === "m1tap";
                  return (
                    <motion.button
                      key={i}
                      onClick={() => tapWord(i)}
                      disabled={!live}
                      whileHover={live ? { y: -3, backgroundColor: "rgba(255,255,255,0.1)" } : {}}
                      whileTap={live ? { scale: 0.88 } : {}}
                      animate={isCaught ? { scale: [1, 1.18, 1] } : {}}
                      transition={{ duration: 0.3 }}
                      className={`title relative rounded-lg px-1.5 text-xl italic ${isCaught ? "text-[#d98b8b]" : "text-[#e8e0cf]"} ${live ? "cursor-pointer" : "cursor-default"}`}
                    >
                      {w}
                      {isCaught && (
                        <motion.span aria-hidden className="pointer-events-none absolute inset-x-0.5 top-1/2 h-[2.5px] rounded-full bg-[#d98b8b]" style={{ transformOrigin: "left", boxShadow: "0 0 8px #d98b8b" }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.28, ease: "easeOut" }} />
                      )}
                    </motion.button>
                  );
                })}
              </motion.div>
            </motion.div>
          )}

          {/* move 2: order the steps — cards lift to the cursor, tilt as they drag, and snap gold when they land in place */}
          {(phase === "m2order" || phase === "m2fix") && (
            <motion.div key="move2" initial={{ opacity: 0, x: 28 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ type: "spring", stiffness: 260, damping: 26 }}>
              <Reorder.Group axis="y" values={cards} onReorder={onReorder} className="flex flex-col gap-2">
                {cards.map((c, i) => {
                  const placed = c.id === i;
                  const ordering = phase === "m2order";
                  return (
                    <Reorder.Item
                      key={c.id}
                      value={c}
                      drag={ordering}
                      whileHover={ordering ? { scale: 1.015, y: -1 } : {}}
                      whileDrag={{ scale: 1.05, rotate: -1.2, boxShadow: "0 20px 44px rgba(0,0,0,0.55)", cursor: "grabbing" }}
                      transition={{ type: "spring", stiffness: 520, damping: 34 }}
                      className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left shadow-lg backdrop-blur ${ordering ? (placed ? "cursor-grab border-lantern/55 bg-[#171206]/85" : "cursor-grab border-[#6b5836]/60 bg-[#120f0a]/85") : placed ? "border-lantern/50 bg-[#1a140a]/85" : "border-line bg-[#0c120e]/85"}`}
                    >
                      <motion.span className="title grid h-6 w-6 place-items-center rounded-full text-sm font-bold" animate={{ color: placed ? "#f4c66a" : "#8a7a58", backgroundColor: placed ? "rgba(244,198,106,0.14)" : "rgba(0,0,0,0)", scale: placed ? [1, 1.3, 1] : 1 }} transition={{ duration: 0.3 }}>
                        {i + 1}
                      </motion.span>
                      <span className="text-sm text-ink">{c.text}</span>
                    </Reorder.Item>
                  );
                })}
              </Reorder.Group>
            </motion.div>
          )}
        </AnimatePresence>

        {/* the one typed line per move */}
        {(phase === "m1fix" || phase === "m2fix") && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mx-auto mt-5 flex max-w-md items-center gap-2 rounded-full border border-[#6b5836]/50 bg-[#120f0a]/85 p-1.5 pl-5 backdrop-blur">
            <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (phase === "m1fix" ? fix1() : fix2())} autoFocus placeholder={phase === "m1fix" ? "So why does rain really fall?" : "Why do clouds form up high?"} className="min-w-0 flex-1 bg-transparent text-ink placeholder:text-ink-dim/60 focus:outline-none" />
            <button onClick={() => (phase === "m1fix" ? fix1() : fix2())} disabled={input.trim().length < 8} className="rounded-full bg-lantern px-5 py-2 text-sm font-bold text-[#201604] transition hover:brightness-105 disabled:opacity-40">
              Teach
            </button>
          </motion.div>
        )}

        {/* reward → the Haven */}
        {phase === "reward" && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-center">
            <p className="title text-2xl italic text-lantern drop-shadow-[0_2px_14px_rgb(0_0_0/0.8)]">Both candles lit.</p>
            <p className="mt-2 text-sm text-ink-dim">You taught the water cycle — and earned {REWARD} ✦ for your Haven.</p>
            <Link href="/haven" className="mt-5 rounded-full bg-lantern px-6 py-2.5 text-sm font-bold text-[#201604] transition hover:brightness-105">
              Go tend your Haven →
            </Link>
          </motion.div>
        )}
      </div>

      {showBurst && <EurekaBurst key={burstN} onDone={() => setShowBurst(false)} />}

      <style>{`
        @keyframes ls-fly { 0%,100%{transform:translate(0,0);opacity:.35} 50%{transform:translate(12px,-16px);opacity:.9} }
        .ls-fly { animation-name: ls-fly; animation-timing-function: ease-in-out; animation-iteration-count: infinite; }
        @media (prefers-reduced-motion: reduce){ .ls-fly { animation: none !important } }
      `}</style>
    </div>
  );
}
