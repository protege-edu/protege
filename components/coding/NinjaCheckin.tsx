"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { beltForLesson } from "@/lib/coding/belts";
import { CodingSky } from "./CodingSky";
import { Wordmark } from "@/components/ui/Logo";
import { InkButton } from "@/components/ui/InkButton";
import { Sheet } from "@/components/ui/Sheet";

/**
 * The NINJA CHECK-IN (coding-centre spine — see CLAUDE.md "CODING-CENTRE PROTÉGÉ" / the 12-point spec).
 * A kid finishes a level in their coding platform, comes here, taps "I finished a level" → Gloam asks about
 * THAT level's idea (the matching lesson) → their level auto-advances to the next one. A sensei can correct the
 * level in one tap. Levels map to the built-in coding lessons in order.
 *
 * TWO memory modes, same UI:
 *  - SIGNED-IN ninja (has a dojo account): the level lives in the database on their gloam row, so it follows
 *    them across any dojo laptop. We seed from `initialLevel` and POST every change to /api/coding/level.
 *  - ANONYMOUS practice (no account): the level lives in this browser (localStorage), read through
 *    useSyncExternalStore so the server renders level 0 and the client swaps in the real value with no mismatch.
 * Hooks are always called in the same order; only which value is the source of truth changes.
 *
 * VISUAL: the shared CodingSky + the senior night-valley palette — MOONMIST ink, WARM CORAL accent (never gold,
 * gold means understanding only). A professional lobby screen, not a game screen; Gloam lives in the teach loop.
 */
const CORAL = "#e07a62";
const INK = "#d3ddd6";
const DIM = "#8a9b91";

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
  const localLevel = useSyncExternalStore(subscribe, readLevel, () => 0); // anonymous path
  const [dbLevel, setDbLevel] = useState(initialLevel); // signed-in path
  const last = lessons.length - 1;
  const level = Math.max(0, Math.min(last, signedIn ? dbLevel : localLevel));
  const current = lessons[level];
  const belt = beltForLesson(current.id);

  const save = (n: number) => {
    const clamped = Math.max(0, Math.min(last, n));
    if (signedIn) {
      setDbLevel(clamped); // optimistic; a sensei can fix it if the write is lost
      void fetch("/api/coding/level", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ level: clamped }) }).catch(() => {});
    } else {
      writeLevel(clamped);
    }
  };

  const finish = () => {
    save(level + 1); // tapped "I finished a level" → remember the next one for next time
    router.push(`/practice?lesson=${encodeURIComponent(current.id)}`);
  };

  return (
    <main className="relative min-h-dvh overflow-hidden" style={{ color: INK, fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}>
      <CodingSky />

      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-[640px] flex-col justify-center px-6 py-14 sm:px-8">
        <header className="absolute inset-x-0 top-0 flex items-center justify-between px-6 py-9 sm:px-8">
          <Wordmark tone="dark" className="text-[1.5rem]" />
          <span className="text-[13px] font-medium tracking-wide" style={{ color: DIM }}>
            ninja check-in
          </span>
        </header>

        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: "easeOut" }}>
          <h1 className="voice text-[2.3rem] leading-[1.04] sm:text-[3rem]" style={{ ["--casual" as string]: 1, ["--voice-weight" as string]: 800, ["--slant" as string]: -3, color: INK }}>
            <span className="block">{ninjaName ? `nice work, ${ninjaName}.` : "nice work, ninja."}</span>
            <span className="block" style={{ color: CORAL }}>
              now teach it to Gloam.
            </span>
          </h1>
          <p className="mt-5 max-w-[46ch] text-[1.05rem] leading-relaxed" style={{ color: DIM }}>
            Finished a level? Tell Gloam what it was about — about a minute. Gloam only really gets it when you explain it.
          </p>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.1, ease: "easeOut" }} className="mt-9">
          <Sheet tone="night" radius={22} className="w-full" bodyClassName="p-5 sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px] font-medium tracking-wide" style={{ color: DIM }}>
                Your next check-in
              </span>
              {belt && (
                <span className="inline-flex items-center gap-2 text-[13px] font-semibold" style={{ color: DIM }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={belt.icon} alt="" aria-hidden="true" className="h-8 w-auto" />
                  {belt.name}
                </span>
              )}
            </div>
            <p className="mt-2 font-[family-name:var(--font-fraunces)] text-2xl font-semibold" style={{ color: INK }}>
              Level {level + 1} · {current.title}
            </p>
            <div className="mt-6">
              <InkButton size="lg" onClick={finish}>
                I finished a level — teach Gloam
              </InkButton>
            </div>
          </Sheet>
        </motion.div>

        {/* sensei: correct the level in one tap — tucked small and quiet, away from kids */}
        <details className="group mt-7 border-t pt-6" style={{ borderColor: "rgba(211,221,214,0.1)" }}>
          <summary className="cursor-pointer list-none text-[13px] font-semibold transition-colors [&::-webkit-details-marker]:hidden" style={{ color: DIM }}>
            Sensei: fix the level
          </summary>
          <div className="mt-3 flex flex-wrap gap-2">
            {lessons.map((l, i) => {
              const active = i === level;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => save(i)}
                  className="rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors"
                  style={
                    active
                      ? { borderColor: CORAL, background: "rgba(224,122,98,0.12)", color: CORAL }
                      : { borderColor: "rgba(211,221,214,0.14)", color: INK }
                  }
                >
                  {i + 1}. {l.title}
                </button>
              );
            })}
          </div>
        </details>

        {!signedIn && (
          <p className="mt-6 text-[13px] leading-relaxed" style={{ color: "rgba(138,155,145,0.7)" }}>
            This laptop remembers the level for now. When ninjas sign in to your dojo, Protégé remembers each ninja&apos;s own level instead.
          </p>
        )}
      </div>
    </main>
  );
}
