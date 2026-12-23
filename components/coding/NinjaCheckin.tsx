"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { beltForLesson } from "@/lib/coding/belts";
import { useCalmMotion } from "@/lib/useCalmMotion";
import { swish } from "@/lib/sound";
import { CodingSky } from "./CodingSky";
import { Stage } from "@/components/game/Stage";
import { getAgeStyle } from "@/lib/age-styles";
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
 * The sensei level-fix is TUCKED AWAY from kids: a tiny, low-contrast "sensei" word in the corner opens the
 * level picker — a kid won't tap it by accident, a sensei knows where it is. On the main tap, a quick classy
 * celebration (a warm light bloom + a soft chime, like a restrained eureka) plays before Gloam opens.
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
  const calm = useCalmMotion();
  const localLevel = useSyncExternalStore(subscribe, readLevel, () => 0); // anonymous path
  const [dbLevel, setDbLevel] = useState(initialLevel); // signed-in path
  const [picker, setPicker] = useState(false); // the sensei level-fix popover
  const [celebrating, setCelebrating] = useState(false);
  const last = lessons.length - 1;
  const level = Math.max(0, Math.min(last, signedIn ? dbLevel : localLevel));
  const current = lessons[level];
  const belt = beltForLesson(current.id);
  // THE RELATIONSHIP (the moat): the copy says "teach it to Gloam", so Gloam is actually HERE — the real painted
  // senior rig in its dim night valley, lantern a low ember, waiting to be lit by what the ninja explains. A framed
  // vignette (not a full game screen), so the lobby stays clean. Reduced-motion safe (the valley holds still).
  const gloamStyle = getAgeStyle("senior");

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
    if (celebrating) return;
    // NOTE: do NOT advance the level here. The level advances only when the ninja ACTUALLY finishes the lesson
    // (a completed teach session) — see lib/student/coding.ts. Tapping + skipping must never fake progress.
    const target = `/practice?lesson=${encodeURIComponent(current.id)}`;
    if (calm) {
      router.push(target);
      return;
    }
    // a NEUTRAL transition before Gloam opens — a soft light bloom + a quiet swish, NOT a celebration. The real
    // "you earned it" (RewardBurst + level-up) is reserved for genuinely finishing the teach, so a tap-and-skip
    // never fakes the reward.
    setCelebrating(true);
    try {
      swish();
    } catch {
      /* audio is best-effort; never block the check-in */
    }
    setTimeout(() => router.push(target), 680);
  };

  return (
    <main className="relative min-h-dvh overflow-hidden" style={{ color: INK, fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}>
      <CodingSky />

      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-[640px] flex-col px-6 pb-14 sm:px-8">
        <header className="flex items-center justify-between py-8">
          <Wordmark tone="dark" className="text-[1.5rem]" />
          <span className="text-[13px] font-medium tracking-wide" style={{ color: DIM }}>
            ninja check-in
          </span>
        </header>

        <div className="flex flex-1 flex-col justify-center">
        {/* Gloam, in its dim valley, waiting — a framed window into the world the ninja teaches */}
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: "easeOut" }}
          className="relative mb-8 h-[clamp(176px,30vh,272px)] w-full overflow-hidden rounded-[22px]"
          style={{ border: "1px solid rgba(211,221,214,0.1)", boxShadow: "inset 0 -44px 64px -34px rgba(6,11,9,0.92), 0 20px 50px -28px rgba(0,0,0,0.6)" }}
        >
          <Stage
            style={gloamStyle}
            mood="curious"
            brightness={0.2}
            concepts={[]}
            understanding={{}}
            flash={null}
            typingTick={0}
            eurekaTick={0}
            focus={0.5}
            groundAt={0.86}
            gloamScale={0.82}
            showCandles={false}
            journey={{ talking: false, waiting: true, level: 1, levels: [], stop: 0 }}
          />
        </motion.div>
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
          <p className="mt-3 text-[13px]" style={{ color: "rgba(138,155,145,0.7)" }}>
            Gloam is a computer character — a friendly robot, not a real person.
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
            <div className="relative mt-6">
              {/* the celebration bloom — a warm light swelling out from the button before Gloam opens */}
              <AnimatePresence>
                {celebrating && (
                  <motion.span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-8 top-1/2 -z-[1] rounded-full"
                    style={{ width: 64, height: 64, x: "-50%", y: "-50%", background: "radial-gradient(circle, rgba(255,222,170,0.95), rgba(224,122,98,0.35) 45%, transparent 70%)", mixBlendMode: "screen" }}
                    initial={{ scale: 0.3, opacity: 0 }}
                    animate={{ scale: 7, opacity: [0, 0.9, 0] }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.82, ease: "easeOut" }}
                  />
                )}
              </AnimatePresence>
              <InkButton size="lg" onClick={finish} className="whitespace-nowrap text-[0.95rem] sm:text-md" disabled={celebrating}>
                {celebrating ? "opening Gloam…" : "I finished a level — teach Gloam"}
              </InkButton>
            </div>
          </Sheet>
        </motion.div>

        {!signedIn && (
          <p className="mt-6 text-[13px] leading-relaxed" style={{ color: "rgba(138,155,145,0.7)" }}>
            This laptop remembers the level for now. When ninjas sign in to your dojo, Protégé remembers each ninja&apos;s own level instead.
          </p>
        )}
        </div>
      </div>

      {/* sensei: fix the level — a tiny, low-contrast word in the corner, out of a kid's way. Opens a picker. */}
      <button
        type="button"
        onClick={() => setPicker(true)}
        className="absolute bottom-3 right-4 z-20 text-[11px] font-medium tracking-wide underline-offset-2 transition-colors hover:underline"
        style={{ color: "rgba(138,155,145,0.42)" }}
      >
        sensei
      </button>

      <AnimatePresence>
        {picker && (
          <motion.div
            className="absolute inset-0 z-30 flex items-end justify-center p-4 sm:items-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setPicker(false)}
            style={{ background: "rgba(6,11,9,0.55)", backdropFilter: "blur(2px)" }}
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ y: 16, opacity: 0, scale: 0.98 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 10, opacity: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="w-full max-w-[460px]"
            >
              <Sheet tone="night" radius={20} seed="sensei-fix" className="w-full" bodyClassName="p-5 sm:p-6">
                <div className="flex items-baseline justify-between">
                  <h2 className="font-[family-name:var(--font-fraunces)] text-lg font-semibold" style={{ color: INK }}>
                    Sensei: fix the level
                  </h2>
                  <button type="button" onClick={() => setPicker(false)} className="text-[13px] font-semibold underline-offset-4 hover:underline" style={{ color: DIM }}>
                    close
                  </button>
                </div>
                <p className="mt-1 text-[13px]" style={{ color: DIM }}>
                  Tap the ninja&apos;s real next level.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {lessons.map((l, i) => {
                    const active = i === level;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => {
                          save(i);
                          setPicker(false);
                        }}
                        className="rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors"
                        style={active ? { borderColor: CORAL, background: "rgba(224,122,98,0.12)", color: CORAL } : { borderColor: "rgba(211,221,214,0.14)", color: INK }}
                      >
                        {i + 1}. {l.title}
                      </button>
                    );
                  })}
                </div>
              </Sheet>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
