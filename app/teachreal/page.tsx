"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { GloamSprite } from "@/components/world/GloamSprite";
import { EurekaBurst } from "@/components/teach/EurekaBurst";
import * as sfx from "@/components/codex/sound";

/**
 * THE BRIDGE (isolated dev route). The same catch-the-lie move, but built from a REAL concept of the real seasons
 * lesson, and the typed fix is judged by the REAL AI judge (/api/move/judge → judgeTargets), not a keyword stub.
 * Gloam's misconception, the lie word, and the ideas being taught all come from lib/lesson/seasons.ts. This is the
 * step that turns the toolkit from a demo into Protégé: a hands-on move running on a real lesson with the real brain.
 */

// Gloam's real misconception for the "distance" concept: "Summer happens because Earth gets closer to the sun."
const LIE = "Summer happens because the Earth gets CLOSER to the Sun.".split(" ");
const LIE_WRONG = LIE.findIndex((w) => w.replace(/[^A-Za-z]/g, "") === "CLOSER");
// a real explanation of why summer is warm should teach the tilt, the sun's angle, or correctly reject distance
const TARGETS = ["tilt", "angle", "distance"];
const FLIES = Array.from({ length: 16 }, (_, i) => ({ x: 6 + ((i * 83) % 88), y: 10 + ((i * 47) % 70), d: 3 + (i % 4), delay: (i % 6) * 0.5 }));

type Phase = "lie" | "fix" | "judging" | "done";

export default function TeachRealPage() {
  const [phase, setPhase] = useState<Phase>("lie");
  const [caught, setCaught] = useState<number | null>(null);
  const [wrongTap, setWrongTap] = useState(0);
  const [input, setInput] = useState("");
  const [gloam, setGloam] = useState("ok so i figured out seasons by myself: summer = earth gets CLOSER to the sun. like a campfire. …right?");
  const [emotion, setEmotion] = useState<"smug" | "rattled" | "curious" | "eureka">("smug");
  const [burst, setBurst] = useState(0);
  const [showBurst, setShowBurst] = useState(false);

  const say = (t: string, e: typeof emotion) => {
    setGloam(t);
    setEmotion(e);
  };

  const tapWord = (i: number) => {
    if (phase !== "lie") return;
    if (i === LIE_WRONG) {
      sfx.strike();
      setCaught(i);
      say("…closer isn't it? the campfire was a LIE? ugh. okay — then why is summer actually hotter? tell me.", "rattled");
      setPhase("fix");
    } else {
      sfx.miss();
      setWrongTap((n) => n + 1);
      say("no, that part's fine. keep looking.", "smug");
    }
  };

  const submit = async () => {
    if (phase !== "fix" || input.trim().split(/\s+/).length < 2) return;
    const message = input.trim();
    setPhase("judging");
    say("hm. let me actually think about that…", "curious");
    let quality: string | null = "offline";
    try {
      const res = await fetch("/api/move/judge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ targets: TARGETS, message, gloamSaid: "then why is summer actually hotter?" }),
      });
      quality = (await res.json()).quality;
    } catch {
      quality = "offline";
    }

    if (quality === "clear") {
      sfx.flare();
      setEmotion("eureka");
      setGloam("OHHHH. it's the TILT — our half LEANS toward the sun, so the light hits harder. the campfire theory is in the trash where it belongs. …you're good at this.");
      setBurst((n) => n + 1);
      setShowBurst(true);
      setPhase("done");
    } else if (quality === "partial") {
      say("okay — that's PART of it. but WHY does that make the ground hotter? give me the actual reason.", "curious");
      setPhase("fix");
    } else if (quality === "wrong") {
      sfx.miss();
      say("see? you don't know either. it's the campfire. it's DEFINITELY the campfire. …explain it properly or i'm keeping my theory.", "smug");
      setPhase("fix");
    } else if (quality === "offline") {
      say("mmf… my head's gone fuzzy, i can't think straight right now. try me again in a sec?", "curious");
      setPhase("fix");
    } else {
      // null — too vague to count as teaching
      say("that's not really an explanation yet. tell me WHY, like you mean it.", "rattled");
      setPhase("fix");
    }
  };

  const judging = phase === "judging";

  return (
    <div data-age-style="senior" lang="en" className="relative h-dvh w-full overflow-hidden bg-[#070d0c] text-ink">
      {[0, 1, 2, 3].map((k) => (
        <img key={k} src={`/art/senior/valley-${k}-lit.webp`} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover" />
      ))}
      <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(120% 110% at 50% 40%, transparent 42%, rgb(5 10 9 / 0.76) 100%)" }} />
      {FLIES.map((f, i) => (
        <span key={i} aria-hidden className="tr-fly pointer-events-none absolute rounded-full" style={{ left: `${f.x}%`, top: `${f.y}%`, width: 4, height: 4, background: "#d6ee8a", boxShadow: "0 0 10px 3px #d6ee8a", animationDuration: `${f.d}s`, animationDelay: `${f.delay}s` }} />
      ))}

      {/* a quiet badge marking this as the real lesson + real judge */}
      <div className="absolute left-5 top-5 z-20 rounded-full border border-[#6b5836]/50 bg-[#0c120e]/80 px-3 py-1.5 text-[11px] text-ink-dim backdrop-blur">
        real lesson · <span className="text-[#d6ee8a]">seasons</span> · judged by Gloam&rsquo;s brain
      </div>

      {/* Gloam + its voice (decoration — never eats pointer events) */}
      <div className="pointer-events-none absolute bottom-6 left-6 z-10 flex items-end gap-3">
        <motion.div animate={emotion === "eureka" ? { scale: [1, 1.12, 1] } : {}} transition={{ duration: 0.5 }} className="shrink-0 drop-shadow-[0_12px_16px_rgb(0_0_0/0.6)]">
          <GloamSprite height={140} walking={false} emotion={emotion === "curious" ? "neutral" : emotion} />
        </motion.div>
        <AnimatePresence mode="wait">
          <motion.div key={gloam} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mb-8 max-w-sm rounded-2xl rounded-bl-sm border border-line bg-panel/95 px-4 py-2.5 shadow-xl">
            <p className={`text-sm leading-snug ${emotion === "eureka" ? "text-lantern" : "text-ink"}`}>{gloam}</p>
            {judging && (
              <span className="mt-1 inline-flex gap-1">
                {[0, 1, 2].map((d) => (
                  <motion.span key={d} className="h-1.5 w-1.5 rounded-full bg-ink-dim" animate={{ opacity: [0.2, 1, 0.2] }} transition={{ duration: 1, repeat: Infinity, delay: d * 0.2 }} />
                ))}
              </span>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="absolute left-1/2 top-[15%] z-10 w-full max-w-2xl -translate-x-1/2 px-5 text-center">
        <AnimatePresence mode="wait">
          <motion.p key={phase === "judging" ? "fix" : phase} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={`title mb-4 italic drop-shadow-[0_2px_10px_rgb(0_0_0/0.8)] ${phase === "done" ? "text-2xl text-lantern" : "text-lg text-[#e8e0cf]"}`}>
            {phase === "lie" ? "Gloam's got it wrong. Tap the mistake." : phase === "done" ? "A candle lights — for real." : "You caught it. Now teach it the truth."}
          </motion.p>
        </AnimatePresence>

        {/* the lie, as tappable chips with a drawn-on strike */}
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
                {isCaught && <motion.span aria-hidden className="pointer-events-none absolute inset-x-0.5 top-1/2 h-[2.5px] rounded-full bg-[#d98b8b]" style={{ transformOrigin: "left", boxShadow: "0 0 8px #d98b8b" }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.28, ease: "easeOut" }} />}
              </motion.button>
            );
          })}
        </motion.div>

        {(phase === "fix" || phase === "judging") && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mx-auto mt-6 flex max-w-lg items-center gap-2 rounded-full border border-[#6b5836]/50 bg-[#120f0a]/85 p-1.5 pl-5 backdrop-blur">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              disabled={judging}
              autoFocus
              placeholder="So why is summer actually hotter? (teach Gloam)"
              className="min-w-0 flex-1 bg-transparent text-ink placeholder:text-ink-dim/60 focus:outline-none disabled:opacity-60"
            />
            <button onClick={submit} disabled={judging || input.trim().split(/\s+/).length < 2} className="rounded-full bg-lantern px-5 py-2 text-sm font-bold text-[#201604] transition hover:brightness-105 disabled:opacity-40">
              {judging ? "…" : "Teach"}
            </button>
          </motion.div>
        )}

        {phase === "done" && (
          <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-5 text-sm text-ink-dim">
            That explanation was judged real by the same brain the whole lesson uses.
          </motion.p>
        )}
      </div>

      {showBurst && <EurekaBurst key={burst} onDone={() => setShowBurst(false)} />}

      <style>{`
        @keyframes tr-fly { 0%,100%{transform:translate(0,0);opacity:.35} 50%{transform:translate(12px,-16px);opacity:.9} }
        .tr-fly { animation-name: tr-fly; animation-timing-function: ease-in-out; animation-iteration-count: infinite; }
        @media (prefers-reduced-motion: reduce){ .tr-fly { animation: none !important } }
      `}</style>
    </div>
  );
}
