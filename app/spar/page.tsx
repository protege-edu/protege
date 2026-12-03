"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { DuelArena, type DuelArenaHandle } from "@/components/duel/DuelArena";
import { GloamSprite } from "@/components/world/GloamSprite";
import { EurekaBurst } from "@/components/teach/EurekaBurst";
import { Shatter } from "@/components/duel/Shatter";
import * as sfx from "@/components/codex/sound";

/**
 * THE SPAR — teaching as real-time knowledge-combat. The Professor's lie warps the painted world (DuelArena: dark +
 * displaced). Glowing idea-motes drift through the arena; grab the TRUE ones to charge Gloam's lantern and heal the
 * world — a STREAK builds a combo (ascending ding, rising intensity), grabbing one of his tempting LIES breaks it and
 * cracks the lantern. He fights back, hurling lies you must SLASH before they hit Gloam. Fill the lantern → the
 * shield shatters → say WHY in one line, judged by the real AI → the campfire theory turns to ash, the valley snaps
 * to full light, Gloam levels. The skill is knowing what's true, in real time. Built isolated on the reactive arena.
 */

type Mote = { id: number; label: string; truth: boolean; x: number; y: number; vx: number; vy: number };
type Shot = { id: number; label: string; x: number; y: number; vx: number; vy: number };
type Streak = { id: number; x: number; y: number };

const TRUE = ["the axis is tilted", "we lean toward the Sun", "light hits more directly", "the tilt is ~23.5°", "longer days in summer", "direct light = more heat", "our half tips sunward", "steeper noon sun"];
const LIE = ["closer to the Sun", "a big stretched orbit", "the Sun burns hotter", "we speed up in July", "summer = closest point", "the campfire gets near", "the Sun swells up"];
const SHOTS = ["CLOSER!", "the CAMPFIRE!", "it's DISTANCE!", "HOTTER sun!", "we SPEED UP!"];
const TAUNT = ["Yes — the campfire!", "Closer is hotter. Obvious.", "Feed me that one again.", "You're coming around.", "The orbit stretches, I'm certain."];
const GOOD = ["yes — THAT.", "ohh, the tilt.", "more… more.", "it's brightening!", "that's real, keep going.", "I can feel it clicking."];

let nextId = 1;

export default function SparPage() {
  const arena = useRef<DuelArenaHandle>(null);
  const stage = useRef<HTMLDivElement>(null);
  const motesRef = useRef<Mote[]>([]);
  const shotsRef = useRef<Shot[]>([]);
  const moteNodes = useRef<Map<number, HTMLElement>>(new Map());
  const shotNodes = useRef<Map<number, HTMLElement>>(new Map());
  const chargeRef = useRef(0);
  const comboRef = useRef(0);
  const phaseRef = useRef<"spar" | "finish" | "judging" | "won">("spar");
  const freezeRef = useRef(0); // hit-stop seconds remaining
  const hoverRef = useRef<number | null>(null); // the mote the pointer is over — held still so it's clickable

  const [motes, setMotes] = useState<Mote[]>([]);
  const [shots, setShots] = useState<Shot[]>([]);
  const [streaks, setStreaks] = useState<Streak[]>([]);
  const [charge, setCharge] = useState(0);
  const [combo, setCombo] = useState(0);
  const [best, setBest] = useState(0);
  const [comboPop, setComboPop] = useState(0);
  const [phase, setPhase] = useState<"spar" | "finish" | "judging" | "won">("spar");
  const [prof, setProf] = useState("Summer is simply when the Earth swings CLOSER to the Sun. I taught Gloam that. Don't embarrass yourself.");
  const [gloam, setGloam] = useState("");
  const [shake, setShake] = useState(0);
  const [profLunge, setProfLunge] = useState(0);
  const [stagger, setStagger] = useState(false);
  const [input, setInput] = useState("");
  const [burst, setBurst] = useState(0);
  const [showBurst, setShowBurst] = useState(false);
  const [shatterN, setShatterN] = useState(0);
  const [showShatter, setShowShatter] = useState(false);
  const [level, setLevel] = useState(1);

  useEffect(() => void (phaseRef.current = phase), [phase]);

  /* eslint-disable react-hooks/purity -- spawns a RANDOM idea-mote; the RNG and the id counter ARE the point of a game spawn */
  const spawnMote = () => {
    const truth = Math.random() < 0.52;
    const taken = new Set(motesRef.current.map((m) => m.label));
    const pool = (truth ? TRUE : LIE).filter((l) => !taken.has(l));
    const label = pool.length ? pick(pool) : pick(truth ? TRUE : LIE);
    const m: Mote = { id: nextId++, label, truth, x: 12 + Math.random() * 76, y: 34 + Math.random() * 44, vx: (Math.random() - 0.5) * 4.5, vy: (Math.random() - 0.5) * 4 };
    motesRef.current.push(m);
    setMotes((l) => [...l, m]);
  };
  /* eslint-enable react-hooks/purity */
  const removeMote = (id: number) => {
    motesRef.current = motesRef.current.filter((m) => m.id !== id);
    moteNodes.current.delete(id);
    setMotes((l) => l.filter((m) => m.id !== id));
  };
  const removeShot = (id: number) => {
    shotsRef.current = shotsRef.current.filter((s) => s.id !== id);
    shotNodes.current.delete(id);
    setShots((l) => l.filter((s) => s.id !== id));
  };
  const setCh = (v: number) => {
    const n = clamp(v, 0, 100);
    chargeRef.current = n;
    setCharge(n);
    arena.current?.setHeal(n / 100);
  };
  // a lie that reached Gloam: breaks the streak, drains a little (declared before the loop that calls it)
  const hitByShot = (id: number) => {
    removeShot(id);
    if (phaseRef.current !== "spar") return;
    comboRef.current = 0;
    setCombo(0);
    setCh(chargeRef.current - 6);
    sfx.miss();
    setShake((s) => s + 1);
    setGloam("ow — his lie got through!");
  };

  // the whole real-time loop: drift motes, fall shots, spawn, write transforms imperatively
  useEffect(() => {
    arena.current?.setHeal(0);
     
    for (let i = 0; i < 6; i++) spawnMote();
    let raf = 0;
    let last = 0;
    let shotT = 0;
    const loop = (ts: number) => {
      const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
      last = ts;
      const W = stage.current?.clientWidth ?? 0;
      const H = stage.current?.clientHeight ?? 0;
      const live = phaseRef.current === "spar";
      const speed = 1 + chargeRef.current / 220; // a gentle ramp — motes stay clickable, never frantic
      const frozen = freezeRef.current > 0; // hit-stop: a brief freeze on impact makes a hit LAND
      if (frozen) freezeRef.current -= dt;
      const mv = frozen ? 0 : 1;
      const hov = hoverRef.current;

      const ms = motesRef.current;
      for (const m of ms) {
        if (m.id === hov) continue; // the mote you're reaching for holds perfectly still
        m.x += m.vx * dt * speed * mv;
        m.y += m.vy * dt * speed * mv;
        if (m.x < 6 || m.x > 94) m.vx *= -1;
        if (m.y < 32 || m.y > 82) m.vy *= -1;
        m.x = clamp(m.x, 6, 94);
        m.y = clamp(m.y, 32, 82);
      }
      // GENTLE separation so motes don't stack — a soft nudge, never a bounce (that was the click-jitter), and the
      // hovered mote is never moved at all
      for (let i = 0; i < ms.length; i++)
        for (let j = i + 1; j < ms.length; j++) {
          const a = ms[i];
          const bb = ms[j];
          const dx = bb.x - a.x;
          const dy = (bb.y - a.y) * 0.6;
          const d2 = dx * dx + dy * dy;
          if (d2 < 115 && d2 > 0.01) {
            const d = Math.sqrt(d2);
            const push = (1 - d / 10.7) * 0.2; // gentle, no oscillation
            const nx = dx / d;
            const ny = dy / d;
            if (a.id !== hov) {
              a.x = clamp(a.x - nx * push, 6, 94);
              a.y = clamp(a.y - ny * push, 32, 82);
            }
            if (bb.id !== hov) {
              bb.x = clamp(bb.x + nx * push, 6, 94);
              bb.y = clamp(bb.y + ny * push, 32, 82);
            }
          }
        }
      for (const m of ms) {
        const el = moteNodes.current.get(m.id);
        if (el) el.style.transform = `translate(-50%,-50%) translate(${(m.x / 100) * W}px, ${(m.y / 100) * H}px)`;
      }
      if (live && !frozen && ms.length < 6) spawnMote();

      // the Professor hurls lies — but he backs off near the end, so the final push to fill the lantern is winnable
      if (live && chargeRef.current > 20 && chargeRef.current < 84) {
        shotT += dt;
        const every = Math.max(3.4, 6 - chargeRef.current / 30);
        if (shotT > every) {
          shotT = 0;
          const s: Shot = { id: nextId++, label: pick(SHOTS), x: 44 + Math.random() * 10, y: 15, vx: -6 - Math.random() * 5, vy: 15 + Math.random() * 6 };
          shotsRef.current.push(s);
          setShots((l) => [...l, s]);
          setProfLunge((p) => p + 1); // he lunges forward when he hurls a lie
        }
      }
      for (const s of shotsRef.current) {
        s.x += s.vx * dt * mv;
        s.y += s.vy * dt * mv;
        const el = shotNodes.current.get(s.id);
        if (el) el.style.transform = `translate(-50%,-50%) translate(${(s.x / 100) * W}px, ${(s.y / 100) * H}px)`;
        if (s.y > 80) hitByShot(s.id);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const grab = (m: Mote) => {
    if (phaseRef.current !== "spar") return;
    hoverRef.current = null;
    removeMote(m.id);
    if (m.truth) {
      const c = comboRef.current + 1;
      comboRef.current = c;
      setCombo(c);
      setBest((b) => Math.max(b, c));
      setComboPop((p) => p + 1);
      sfx.ding(c);
      freezeRef.current = Math.min(0.1, 0.04 + c * 0.004); // hit-stop grows with the streak
      const next = chargeRef.current + 16 + Math.min(10, c * 1.6); // combo pays
      setCh(next);
      setGloam(pick(GOOD));
      const id = nextId++;
      setStreaks((s) => [...s, { id, x: m.x, y: m.y }]);
      setTimeout(() => setStreaks((s) => s.filter((k) => k.id !== id)), 500);
      if (c > 0 && c % 5 === 0) {
        arena.current?.strike(m.x / 100, m.y / 100); // combo milestone fireworks
        setShake((s) => s + 1);
      }
      if (chargeRef.current >= 100) breakShield();
    } else {
      comboRef.current = 0;
      setCombo(0);
      setCh(chargeRef.current - 14);
      sfx.miss();
      setShake((s) => s + 1);
      setProf(pick(TAUNT));
      setGloam("augh — that's his LIE, that HURT. streak gone.");
    }
  };

  const deflect = (id: number) => {
    removeShot(id);
    sfx.strike();
    freezeRef.current = Math.max(freezeRef.current, 0.04);
    if (phaseRef.current === "spar") setCh(chargeRef.current + 3); // slashing his lie out of the air HELPS you
  };

  const breakShield = () => {
    setPhase("finish");
    setStagger(true);
    freezeRef.current = 0.22; // a long hit-stop on the shatter
    setShake((s) => s + 1);
    setShatterN((n) => n + 1);
    setShowShatter(true); // the glass-shatter cinematic
    arena.current?.setHeal(1);
    arena.current?.strike(0.5, 0.42);
    sfx.flare();
    setProf("No — the world is bending BACK… what did you DO?");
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
      arena.current?.strike(0.68, 0.48);
      sfx.resolve();
      setBurst((n) => n + 1);
      setShowBurst(true);
      setLevel((l) => l + 1); // Gloam's lantern grows
      setProf("…the tilt. It was the tilt the whole time. I taught it wrong for YEARS.");
      setGloam("WE WON. the campfire's ash. you out-taught the Professor.");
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

  const again = () => {
    motesRef.current = [];
    shotsRef.current = [];
    moteNodes.current.clear();
    shotNodes.current.clear();
    comboRef.current = 0;
    chargeRef.current = 0;
    phaseRef.current = "spar";
    setMotes([]);
    setShots([]);
    setStreaks([]);
    setCombo(0);
    setCharge(0);
    setStagger(false);
    setInput("");
    setPhase("spar");
    setProf("Back for more? Summer is DISTANCE. The campfire never lies.");
    setGloam("");
    arena.current?.setHeal(0);
    for (let i = 0; i < 6; i++) spawnMote();
  };

  const judging = phase === "judging";
  const comboColor = combo >= 5 ? "#ffd166" : combo >= 3 ? "#d6ee8a" : "#cdd6c7";

  return (
    <div data-age-style="senior" lang="en" className="relative h-dvh w-full overflow-hidden bg-[#060a0c] text-ink">
      <motion.div ref={stage} animate={shake ? { x: [0, -11, 11, -7, 7, 0] } : {}} transition={{ duration: 0.4 }} className="absolute inset-0">
        <DuelArena ref={arena} />

        {/* the Professor — looms, lunges when he hurls a lie, staggers when the shield breaks */}
        <motion.div animate={stagger ? { y: [0, -10, 90], opacity: [1, 1, 0.12], rotate: [0, -5, -15] } : { y: [0, -7, 0] }} transition={stagger ? { duration: 1.3 } : { duration: 4.5, repeat: Infinity }} className="pointer-events-none absolute left-1/2 top-[1%] z-10 -translate-x-1/2">
          <motion.div key={profLunge} animate={{ y: [0, 16, 0], scaleY: [1, 1.07, 1], scaleX: [1, 0.95, 1] }} transition={{ duration: 0.45, ease: "easeOut" }}>
            <svg width="176" height="200" viewBox="0 0 100 114" aria-hidden style={{ filter: "drop-shadow(0 10px 26px rgb(0 0 0 / 0.65))" }}>
              <ellipse cx="50" cy="40" rx="31" ry="27" fill={stagger ? "#13202a" : "#1a0a12"} opacity="0.55" style={{ filter: "blur(7px)" }} />
              <path d="M50 6 C34 6 27 20 27 36 C17 44 13 74 16 104 L84 104 C87 74 83 44 73 36 C73 20 66 6 50 6 Z" fill="#0a0f15" stroke={stagger ? "#2a4455" : "#2a1824"} strokeWidth="1.5" />
              <path d="M50 6 C40 6 33 14 31 26 L69 26 C67 14 60 6 50 6 Z" fill="#05080c" />
              <circle cx="42" cy="34" r="3.6" fill={stagger ? "#8ec5dc" : "#ff5f6d"} style={{ filter: "drop-shadow(0 0 9px currentColor)" }} />
              <circle cx="58" cy="34" r="3.6" fill={stagger ? "#8ec5dc" : "#ff5f6d"} style={{ filter: "drop-shadow(0 0 9px currentColor)" }} />
            </svg>
          </motion.div>
        </motion.div>
        <div className="pointer-events-none absolute left-1/2 top-[19%] z-10 w-full max-w-lg -translate-x-1/2 px-5 text-center">
          <AnimatePresence mode="wait">
            <motion.p key={prof} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="title text-lg italic text-[#e6b4b4] drop-shadow-[0_2px_10px_rgb(0_0_0/0.9)]">
              {prof}
            </motion.p>
          </AnimatePresence>
        </div>

        {/* streaks: a true idea flying to the lantern */}
        {streaks.map((s) => (
          <Fragment key={s.id}>
            {/* a ring pops where you grabbed it… */}
            <motion.span aria-hidden className="pointer-events-none absolute z-20 rounded-full border-2 border-[#d6ee8a]" style={{ left: `${s.x}%`, top: `${s.y}%`, translateX: "-50%", translateY: "-50%" }} initial={{ width: 8, height: 8, opacity: 0.9 }} animate={{ width: 96, height: 96, opacity: 0 }} transition={{ duration: 0.45, ease: "easeOut" }} />
            {/* …and a mote of light flies to the lantern */}
            <motion.span aria-hidden className="pointer-events-none absolute z-20 h-2.5 w-2.5 rounded-full bg-[#ffe6a8]" style={{ left: 0, top: 0, boxShadow: "0 0 12px 4px #f4c66a" }} initial={{ x: `${s.x}%`, y: `${s.y}%`, opacity: 1, scale: 1 }} animate={{ left: "9%", top: "80%", opacity: 0, scale: 0.4 }} transition={{ duration: 0.5, ease: "easeIn" }} />
          </Fragment>
        ))}

        {/* idea-motes — glowing, neutral (the skill is reading the idea, not the colour) */}
        {phase === "spar" &&
          motes.map((m) => (
            <button
              key={m.id}
              ref={(el) => void (el && moteNodes.current.set(m.id, el))}
              onPointerEnter={() => void (hoverRef.current = m.id)}
              onPointerLeave={() => void (hoverRef.current === m.id && (hoverRef.current = null))}
              onPointerDown={() => grab(m)}
              className="spar-mote absolute left-0 top-0 z-20 max-w-[160px] rounded-full border border-[#cfe0b0]/35 px-4 py-2.5 text-center text-sm font-bold text-[#f2f7ea] backdrop-blur-sm transition-transform hover:scale-[1.16] active:scale-90"
              style={{ background: "radial-gradient(circle at 50% 32%, rgb(214 238 138 / 0.17), rgb(10 18 12 / 0.82) 72%)", boxShadow: "0 0 28px 6px rgb(214 238 138 / 0.22), inset 0 0 16px rgb(214 238 138 / 0.12)", textShadow: "0 1px 6px rgb(0 0 0 / 0.85)", willChange: "transform" }}
            >
              {m.label}
            </button>
          ))}

        {/* the Professor's lie-shots — slash them before they hit Gloam */}
        {shots.map((s) => (
          <button
            key={s.id}
            ref={(el) => void (el && shotNodes.current.set(s.id, el))}
            onClick={() => deflect(s.id)}
            aria-label={`Deflect: ${s.label}`}
            className="spar-shot absolute left-0 top-0 z-20 rounded-full border border-[#ff6d6d]/70 bg-[#2a0f12]/85 px-3.5 py-1.5 text-sm font-bold italic text-[#ffc0c0] transition-transform hover:scale-125"
            style={{ boxShadow: "0 0 16px 4px rgb(197 51 51 / 0.4)", willChange: "transform" }}
          >
            {s.label}
          </button>
        ))}

        {/* combo */}
        <AnimatePresence>
          {combo >= 2 && phase === "spar" && (
            <motion.div key={comboPop} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: [1.3, 1], opacity: 1 }} exit={{ opacity: 0, scale: 1.4 }} className="pointer-events-none absolute left-1/2 top-[44%] z-20 -translate-x-1/2 text-center">
              <div className="title text-5xl font-bold tabular-nums drop-shadow-[0_0_18px_rgb(244_198_106/0.7)]" style={{ color: comboColor }}>
                ×{combo}
              </div>
              <div className="text-xs font-bold uppercase tracking-widest text-[#8a9a90]">streak</div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Gloam + the lantern gauge */}
        <div className="pointer-events-none absolute bottom-6 left-6 z-30 flex items-end gap-3">
          <GloamSprite height={132} walking={false} emotion={phase === "won" ? "eureka" : charge > 55 ? "neutral" : "rattled"} />
          <div className="mb-10 w-44">
            <div className="relative h-3 w-full overflow-hidden rounded-full bg-[#0c120e] ring-1 ring-[#6b5836]/40">
              <motion.div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#f4c66a] to-[#ffe29a]" animate={{ width: `${charge}%` }} transition={{ type: "spring", stiffness: 280, damping: 28 }} style={{ boxShadow: "0 0 14px #f4c66a" }} />
            </div>
            <div className="mt-1 flex justify-between text-[10px] font-bold uppercase tracking-wide text-[#7d8d84]">
              <span>lantern</span>
              {best >= 3 && <span className="text-[#d6ee8a]">best ×{best}</span>}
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

        {/* prompt */}
        <div className="pointer-events-none absolute bottom-[13%] left-1/2 z-20 -translate-x-1/2 text-center">
          <p className="title text-sm italic text-[#cdd6c7] drop-shadow-[0_2px_8px_rgb(0_0_0/0.9)]">
            {phase === "spar" ? "Feed Gloam the TRUE ideas. Slash the lies he throws. Keep the streak." : phase === "won" ? "The Professor is beaten — out-taught." : ""}
          </p>
        </div>

        {/* finisher — rises after the shatter cinematic lands */}
        {(phase === "finish" || phase === "judging") && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.85 }} className="absolute bottom-7 left-1/2 z-30 flex w-full max-w-md -translate-x-1/2 items-center gap-2 rounded-full border border-[#6b5836]/50 bg-[#120f0a]/90 p-1.5 pl-5 backdrop-blur">
            <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && finish()} disabled={judging} autoFocus placeholder="Say why it's really summer…" className="min-w-0 flex-1 bg-transparent text-ink placeholder:text-ink-dim/60 focus:outline-none disabled:opacity-60" />
            <button onClick={finish} disabled={judging || input.trim().split(/\s+/).length < 2} className="rounded-full bg-lantern px-5 py-2 text-sm font-bold text-[#201604] transition hover:brightness-105 disabled:opacity-40">
              {judging ? "…" : "Strike"}
            </button>
          </motion.div>
        )}

        {/* won → the lantern grows, then go again */}
        {phase === "won" && (
          <>
            <motion.div initial={{ opacity: 0, scale: 0.7, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ delay: 0.3, type: "spring", stiffness: 200, damping: 16 }} className="pointer-events-none absolute left-1/2 top-[38%] z-30 -translate-x-1/2 text-center">
              <motion.div animate={{ filter: ["brightness(1)", "brightness(1.5)", "brightness(1)"] }} transition={{ duration: 1.2, repeat: Infinity }} className="text-5xl">
                🏮
              </motion.div>
              <div className="title mt-2 text-2xl font-bold italic text-lantern drop-shadow-[0_2px_14px_rgb(244_198_106/0.6)]">Gloam&rsquo;s lantern grew</div>
              <div className="mt-1 text-sm font-bold uppercase tracking-widest text-[#d6ee8a]">Lantern level {level}</div>
            </motion.div>
            <motion.button initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.8 }} onClick={again} className="absolute bottom-8 left-1/2 z-30 -translate-x-1/2 rounded-full bg-lantern px-7 py-3 font-bold text-[#201604] shadow-[0_8px_30px_rgb(244_198_106/0.4)] transition hover:brightness-105">
              Spar again →
            </motion.button>
          </>
        )}
      </motion.div>

      {showShatter && <Shatter key={shatterN} cx={50} cy={42} onDone={() => setShowShatter(false)} />}
      {showBurst && <EurekaBurst key={burst} onDone={() => setShowBurst(false)} />}

      <style>{`
        @keyframes spar-bob { 0%,100%{ filter: brightness(1) } 50%{ filter: brightness(1.25) } }
        .spar-mote { animation: spar-bob 2.4s ease-in-out infinite; }
        @keyframes spar-shot { 0%,100%{ box-shadow: 0 0 14px 4px rgb(255 70 70 / 0.35) } 50%{ box-shadow: 0 0 22px 7px rgb(255 70 70 / 0.65) } }
        .spar-shot { animation: spar-shot 0.7s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce){ .spar-mote { animation: none } }
      `}</style>
    </div>
  );
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
function pick<T>(xs: T[]): T {
  return xs[Math.floor(Math.random() * xs.length)];
}
