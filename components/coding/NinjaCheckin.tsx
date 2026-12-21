"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { beltForLesson } from "@/lib/coding/belts";
import { GloamGreeter } from "./GloamGreeter";
import { levelUp, swish, tap } from "@/lib/sound";

/**
 * THE NINJA CHECK-IN — an immersive game screen (coding-centre redesign, see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * A kid finishes a level in their coding platform and comes here. Gloam is BIG, alive, curious, and asks to be
 * taught. ONE giant button. Almost no words. Tapping it = a loud happy win (sound + Gloam hops + light burst),
 * then it drops into the full teach loop (/practice) for that level's idea, and the level auto-advances.
 *
 * Memory: a SIGNED-IN ninja's level is in the database (follows them across laptops); anonymous practice uses
 * localStorage. Hooks are always called in the same order. The sensei control is tucked in a corner, away from kids.
 */
const KEY = "protege.ninja.level";
const listeners = new Set<() => void>();
function readLevel(): number {
  if (typeof window === "undefined") return 0;
  const raw = Number(window.localStorage.getItem(KEY) ?? "0");
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
}
function writeLevel(n: number) {
  window.localStorage.setItem(KEY, String(n));
  listeners.forEach((l) => l());
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

export function NinjaCheckin({ lessons, signedIn = false, initialLevel = 0, ninjaName }: { lessons: { id: string; title: string }[]; signedIn?: boolean; initialLevel?: number; ninjaName?: string }) {
  const router = useRouter();
  const localLevel = useSyncExternalStore(subscribe, readLevel, () => 0);
  const [dbLevel, setDbLevel] = useState(initialLevel);
  const [cheer, setCheer] = useState(0);
  const [going, setGoing] = useState(false);
  const [fixOpen, setFixOpen] = useState(false);

  const last = lessons.length - 1;
  const level = Math.max(0, Math.min(last, signedIn ? dbLevel : localLevel));
  const current = lessons[level];
  const belt = beltForLesson(current.id);

  const save = (n: number) => {
    const clamped = Math.max(0, Math.min(last, n));
    if (signedIn) {
      setDbLevel(clamped);
      void fetch("/api/coding/level", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ level: clamped }) }).catch(() => {});
    } else {
      writeLevel(clamped);
    }
  };

  const finish = () => {
    if (going) return;
    setGoing(true);
    setCheer((c) => c + 1);
    try {
      swish();
      setTimeout(() => levelUp(), 120);
    } catch {}
    save(level + 1);
    setTimeout(() => router.push(`/practice?lesson=${encodeURIComponent(current.id)}`), 1050);
  };

  return (
    <main className="relative h-dvh overflow-hidden text-[#f3f0e6]" style={{ fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}>
      {/* the painted night valley, full-bleed */}
      <div aria-hidden className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url(/art/senior/journey-0-lit.webp)" }} />
      <div aria-hidden className="absolute inset-0" style={{ background: "radial-gradient(70% 55% at 50% 42%, rgba(10,18,14,0.1) 0%, rgba(9,15,12,0.72) 70%, rgba(7,12,10,0.94) 100%)" }} />

      {/* drifting fireflies */}
      {Array.from({ length: 9 }).map((_, i) => (
        <motion.span
          key={i}
          aria-hidden
          className="absolute h-1.5 w-1.5 rounded-full bg-[#ffd98a]"
          style={{ left: `${8 + i * 10}%`, top: `${30 + ((i * 37) % 50)}%`, filter: "blur(0.5px)" }}
          animate={{ y: [0, -22, 0], opacity: [0.15, 0.85, 0.15] }}
          transition={{ duration: 4 + (i % 4), repeat: Infinity, delay: i * 0.5, ease: "easeInOut" }}
        />
      ))}

      {/* win burst */}
      <AnimatePresence>
        {going && (
          <motion.div aria-hidden className="pointer-events-none absolute inset-0 z-20" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {[0, 1, 2].map((r) => (
              <motion.span
                key={r}
                className="absolute left-1/2 top-[38%] rounded-full border-2 border-[#ffd27a]"
                style={{ translateX: "-50%", translateY: "-50%" }}
                initial={{ width: 40, height: 40, opacity: 0.8 }}
                animate={{ width: 900, height: 900, opacity: 0 }}
                transition={{ duration: 1.1, delay: r * 0.12, ease: "easeOut" }}
              />
            ))}
            <motion.div className="absolute inset-0" style={{ background: "radial-gradient(40% 40% at 50% 38%, rgba(255,210,122,0.5), transparent 70%)" }} initial={{ opacity: 0 }} animate={{ opacity: [0, 0.9, 0] }} transition={{ duration: 1 }} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* content */}
      <div className="relative z-10 mx-auto flex h-full max-w-[560px] flex-col items-center justify-center px-5 text-center">
        {/* belt + level, iconic not wordy */}
        <div className="flex items-center gap-2.5 rounded-full border border-white/15 bg-black/30 px-4 py-1.5 backdrop-blur-sm">
          {belt && <span aria-hidden className="h-3.5 w-6 rounded-sm border border-black/30" style={{ background: belt.swatch }} />}
          <span className="text-sm font-bold tracking-wide text-[#f3f0e6]">{belt?.name ?? "Ninja"} · Lv {level + 1}</span>
        </div>

        {/* BIG Gloam, on a soft warm pool of lantern light */}
        <div className="relative mt-1 w-[min(74vw,340px)]">
          <div aria-hidden className="absolute inset-0 -z-10" style={{ background: "radial-gradient(45% 42% at 50% 46%, rgba(255,186,92,0.4), transparent 72%)", transform: "scale(1.5)" }} />
          <GloamGreeter mood={going ? "happy" : "curious"} cheerTick={cheer} className="w-full drop-shadow-[0_18px_40px_rgba(0,0,0,0.5)]" />
        </div>

        {/* Gloam's short ask */}
        <h1 className="-mt-1 font-[family-name:var(--font-fraunces)] text-[1.9rem] leading-tight font-semibold text-[#f3f0e6] sm:text-4xl">
          {going ? "Yesss! Teach me!" : ninjaName ? `Hi ${ninjaName}!` : "Did you finish a level?"}
        </h1>
        <p className="mt-1.5 text-lg text-[#d8e0d2]">{going ? "" : "Teach me what it was about."}</p>

        {/* ONE giant button */}
        <motion.button
          type="button"
          onClick={finish}
          disabled={going}
          whileTap={{ scale: 0.96 }}
          className="mt-5 w-full max-w-[420px] rounded-[1.4rem] px-7 py-5 text-xl font-extrabold text-[#2a1808] shadow-[0_14px_0_0_#b9791f,0_22px_40px_-10px_rgba(244,183,64,0.6)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-[0_6px_0_0_#b9791f] disabled:opacity-80 sm:text-2xl"
          style={{ backgroundImage: "linear-gradient(to bottom, #ffd166, #f4a93b)" }}
        >
          {going ? "Let's go! →" : "I finished a level!"}
        </motion.button>
      </div>

      {/* sensei control — tucked in the corner, away from kids */}
      <div className="absolute bottom-3 right-3 z-30">
        <button
          type="button"
          onClick={() => {
            tap();
            setFixOpen((v) => !v);
          }}
          className="rounded-lg border border-white/10 bg-black/40 px-2.5 py-1 text-[11px] font-bold tracking-wide text-white/35 backdrop-blur-sm transition-colors hover:text-white/70"
        >
          sensei
        </button>
        <AnimatePresence>
          {fixOpen && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="absolute bottom-10 right-0 w-[min(84vw,320px)] rounded-xl border border-white/12 bg-[#0d1613]/95 p-3 backdrop-blur-md"
            >
              <p className="mb-2 text-xs font-bold tracking-widest text-[#7e8f86] uppercase">Set the level</p>
              <div className="flex flex-wrap gap-1.5">
                {lessons.map((l, i) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => {
                      tap();
                      save(i);
                      setFixOpen(false);
                    }}
                    className={`rounded-full border px-2.5 py-1 text-xs font-bold transition-colors ${i === level ? "border-[#f4b740] bg-[#f4b740]/15 text-[#f4b740]" : "border-white/15 text-[#cfe0d6] hover:bg-white/5"}`}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}
