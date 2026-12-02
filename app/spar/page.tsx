"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { DuelArena, type DuelArenaHandle } from "@/components/duel/DuelArena";
import { GloamSprite } from "@/components/world/GloamSprite";
import { EurekaBurst } from "@/components/teach/EurekaBurst";
import * as sfx from "@/components/codex/sound";

/**
 * THE SPAR (prototype) — teaching as real-time knowledge-combat. The Professor's lie warps the painted world
 * (DuelArena: dark + displaced). Idea-motes drift through the arena: feed the TRUE ones to Gloam's lantern to
 * charge it and heal the world a notch; grab one of the Professor's tempting LIES and the lantern cracks, the warp
 * surges. The SKILL is knowing which ideas are true, under drift and pressure. Fill the lantern → the shield
 * shatters → Gloam turns to you: say WHY, in one line, judged by the real AI (/api/move/judge). Built isolated.
 */

type Mote = { id: number; label: string; truth: boolean; x: number; y: number; vx: number; vy: number };
const TRUE = ["the axis is tilted", "we lean toward the Sun", "light hits more directly", "the tilt is ~23.5°", "longer days in summer", "direct light, more heat", "our half tips sunward"];
const LIE = ["closer to the Sun", "a big stretched orbit", "the Sun burns hotter", "we speed up in July", "summer = closest point", "the campfire gets near"];
const TAUNT = ["Yes — the campfire!", "Closer is hotter. Obvious.", "Feed me that one again.", "The orbit stretches, I'm sure of it.", "You're coming around to my way."];
const GOOD = ["yes — THAT one.", "ohh, the tilt.", "more… give me more.", "it's getting brighter.", "that's real, keep going."];

const CHARGE_PER = 18;
let nextId = 1;

export default function SparPage() {
  const arena = useRef<DuelArenaHandle>(null);
  const stage = useRef<HTMLDivElement>(null);
  const live = useRef<Mote[]>([]);
  const nodes = useRef<Map<number, HTMLButtonElement>>(new Map());
  const [motes, setMotes] = useState<Mote[]>([]);
  const [charge, setCharge] = useState(0);
  const [phase, setPhase] = useState<"spar" | "finish" | "judging" | "won">("spar");
  const [prof, setProf] = useState("Summer is simply when the Earth swings CLOSER to the Sun. The Professor taught me. Don't embarrass yourself.");
  const [gloam, setGloam] = useState("");
  const [shake, setShake] = useState(0);
  const [stagger, setStagger] = useState(false);
  const [input, setInput] = useState("");
  const [burst, setBurst] = useState(0);
  const [showBurst, setShowBurst] = useState(false);
  const chargeRef = useRef(0);
  const phaseRef = useRef<typeof phase>("spar");
  useEffect(() => void (phaseRef.current = phase), [phase]);

  // spawn + drift loop
  useEffect(() => {
    arena.current?.setHeal(0);
    const spawn = () => {
      const truth = Math.random() < 0.5;
      const m: Mote = { id: nextId++, label: truth ? pick(TRUE) : pick(LIE), truth, x: 8 + Math.random() * 84, y: 20 + Math.random() * 58, vx: (Math.random() - 0.5) * 7, vy: (Math.random() - 0.5) * 6 };
      live.current.push(m);
      setMotes((l) => [...l, m]);
    };
    for (let i = 0; i < 6; i++) spawn();
    const spawner = setInterval(() => {
      if (phaseRef.current === "spar" && live.current.length < 7) spawn();
    }, 1400);
    let raf = 0;
    let last = 0;
    const loop = (ts: number) => {
      const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
      last = ts;
      for (const m of live.current) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.x < 5 || m.x > 95) m.vx *= -1;
        if (m.y < 16 || m.y > 82) m.vy *= -1;
        m.x = Math.max(5, Math.min(95, m.x));
        m.y = Math.max(16, Math.min(82, m.y));
        const el = nodes.current.get(m.id);
        if (el) el.style.transform = `translate(-50%, -50%) translate(${m.x / 100 * (stage.current?.clientWidth ?? 0)}px, ${m.y / 100 * (stage.current?.clientHeight ?? 0)}px)`;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      clearInterval(spawner);
      cancelAnimationFrame(raf);
    };
  }, []);

  const remove = (id: number) => {
    live.current = live.current.filter((m) => m.id !== id);
    nodes.current.delete(id);
    setMotes((l) => l.filter((m) => m.id !== id));
  };

  const grab = (m: Mote) => {
    if (phaseRef.current !== "spar") return;
    remove(m.id);
    if (m.truth) {
      const next = Math.min(100, chargeRef.current + CHARGE_PER);
      chargeRef.current = next;
      setCharge(next);
      arena.current?.setHeal(next / 100);
      sfx.connect();
      setGloam(pick(GOOD));
      if (next >= 100) winShieldBreak();
    } else {
      const next = Math.max(0, chargeRef.current - CHARGE_PER - 4);
      chargeRef.current = next;
      setCharge(next);
      arena.current?.setHeal(next / 100);
      sfx.miss();
      setShake((s) => s + 1);
      setProf(pick(TAUNT));
      setGloam("augh — no, that's his lie, that HURT.");
    }
  };

  const winShieldBreak = () => {
    setPhase("finish");
    setStagger(true);
    arena.current?.setHeal(1);
    arena.current?.strike(0.5, 0.42);
    sfx.flare();
    setProf("No — no, the world is bending back… what did you DO?");
    setGloam("the shield's cracking — SAY IT. why is it really summer? one line, make it land.");
  };

  const finish = async () => {
    if (phaseRef.current !== "finish" || input.trim().split(/\s+/).length < 2) return;
    setPhase("judging");
    let quality: string | null = "offline";
    try {
      const res = await fetch("/api/move/judge", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ targets: ["tilt", "angle", "distance"], message: input.trim(), gloamSaid: "why is it really summer?" }) });
      quality = (await res.json()).quality;
    } catch {
      quality = "offline";
    }
    if (quality === "clear") {
      arena.current?.strike(0.5, 0.4);
      arena.current?.strike(0.3, 0.55);
      sfx.resolve();
      setBurst((n) => n + 1);
      setShowBurst(true);
      setProf("…the tilt. It was the tilt the whole time. I taught it wrong for YEARS.");
      setGloam("WE WON. the campfire theory is ash. you out-taught the Professor.");
      setPhase("won");
    } else if (quality === "offline") {
      setGloam("mmf — my head's fuzzy, say it once more?");
      setPhase("finish");
    } else {
      sfx.miss();
      setProf("Ha! Even you can't say why. Perhaps I was right.");
      setGloam(quality === "partial" ? "that's PART of it — but WHY does the tilt make heat? land it." : "that's not the real reason yet. the tilt does WHAT?");
      setPhase("finish");
    }
  };

  const judging = phase === "judging";

  return (
    <div data-age-style="senior" lang="en" className="relative h-dvh w-full overflow-hidden bg-[#060a0c] text-ink">
      <motion.div ref={stage} animate={shake ? { x: [0, -10, 10, -6, 6, 0] } : {}} transition={{ duration: 0.4 }} className="absolute inset-0">
        <DuelArena ref={arena} />

        {/* the Professor — a looming dark shape, staggers when the shield breaks */}
        <motion.div animate={stagger ? { y: [0, -8, 60], opacity: [1, 1, 0.25], rotate: [0, -4, -10] } : { y: [0, -6, 0] }} transition={stagger ? { duration: 1.2 } : { duration: 4, repeat: Infinity }} className="pointer-events-none absolute left-1/2 top-[6%] z-10 -translate-x-1/2">
          <svg width="150" height="150" viewBox="0 0 100 100" aria-hidden>
            <path d="M50 8 C36 8 30 20 30 34 C22 40 18 60 20 82 L80 82 C82 60 78 40 70 34 C70 20 64 8 50 8 Z" fill="#0b1016" stroke="#223040" strokeWidth="1.5" />
            <circle cx="42" cy="36" r="3.4" fill={stagger ? "#8ec5dc" : "#e58f8f"} style={{ filter: "drop-shadow(0 0 6px currentColor)" }} />
            <circle cx="58" cy="36" r="3.4" fill={stagger ? "#8ec5dc" : "#e58f8f"} style={{ filter: "drop-shadow(0 0 6px currentColor)" }} />
          </svg>
        </motion.div>
        {/* the Professor's claim */}
        <div className="pointer-events-none absolute left-1/2 top-[30%] z-10 w-full max-w-lg -translate-x-1/2 px-5 text-center">
          <AnimatePresence mode="wait">
            <motion.p key={prof} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="title text-lg italic text-[#e6b4b4] drop-shadow-[0_2px_10px_rgb(0_0_0/0.9)]">
              {prof}
            </motion.p>
          </AnimatePresence>
        </div>

        {/* the idea-motes drifting through the arena */}
        {phase === "spar" &&
          motes.map((m) => (
            <button
              key={m.id}
              ref={(el) => {
                if (el) nodes.current.set(m.id, el);
              }}
              onClick={() => grab(m)}
              className="absolute left-0 top-0 z-20 rounded-full border px-3 py-1.5 text-sm font-bold backdrop-blur-sm transition-transform hover:scale-110 active:scale-95 border-[#6b5836]/60 bg-[#0c120e]/80 text-[#e8e0cf]"
              style={{ boxShadow: "0 0 16px 2px rgb(0 0 0 / 0.5)", willChange: "transform" }}
            >
              {m.label}
            </button>
          ))}

        {/* Gloam + the lantern charge */}
        <div className="pointer-events-none absolute bottom-6 left-6 z-30 flex items-end gap-3">
          <GloamSprite height={132} walking={false} emotion={phase === "won" ? "eureka" : charge > 55 ? "neutral" : "rattled"} />
          <div className="mb-10 w-44">
            {/* the lantern gauge */}
            <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#0c120e] ring-1 ring-[#6b5836]/40">
              <motion.div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#f4c66a] to-[#ffdf91]" animate={{ width: `${charge}%` }} transition={{ type: "spring", stiffness: 260, damping: 30 }} style={{ boxShadow: "0 0 12px #f4c66a" }} />
            </div>
            <AnimatePresence mode="wait">
              {gloam && (
                <motion.p key={gloam} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-2 rounded-xl rounded-bl-sm border border-line bg-panel/90 px-3 py-1.5 text-xs leading-snug text-ink">
                  {gloam}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* the prompt */}
        <div className="pointer-events-none absolute left-1/2 top-[15%] z-20 -translate-x-1/2 text-center">
          <p className="title text-sm italic text-[#cdd6c7] drop-shadow-[0_2px_8px_rgb(0_0_0/0.9)]">
            {phase === "spar" ? "Feed Gloam the TRUE ideas. Leave the Professor's lies alone." : phase === "won" ? "The Professor is beaten." : ""}
          </p>
        </div>

        {/* the finisher */}
        {(phase === "finish" || phase === "judging") && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="absolute bottom-7 left-1/2 z-30 flex w-full max-w-md -translate-x-1/2 items-center gap-2 rounded-full border border-[#6b5836]/50 bg-[#120f0a]/90 p-1.5 pl-5 backdrop-blur">
            <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && finish()} disabled={judging} autoFocus placeholder="Say why it's really summer…" className="min-w-0 flex-1 bg-transparent text-ink placeholder:text-ink-dim/60 focus:outline-none disabled:opacity-60" />
            <button onClick={finish} disabled={judging || input.trim().split(/\s+/).length < 2} className="rounded-full bg-lantern px-5 py-2 text-sm font-bold text-[#201604] transition hover:brightness-105 disabled:opacity-40">
              {judging ? "…" : "Strike"}
            </button>
          </motion.div>
        )}
      </motion.div>

      {showBurst && <EurekaBurst key={burst} onDone={() => setShowBurst(false)} />}
    </div>
  );
}

function pick<T>(xs: T[]): T {
  return xs[Math.floor(Math.random() * xs.length)];
}
