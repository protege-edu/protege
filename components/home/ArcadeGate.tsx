"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useCalmMotion } from "@/lib/useCalmMotion";
import { InkButton } from "@/components/ui/InkButton";
import { Sheet } from "@/components/ui/Sheet";

/**
 * The secret knock. The arcade doesn't open from a plain button — Gloam makes up a lantern knock that's
 * DIFFERENT every single time, flashes it once, and you knock it back. A ritual, not a password. Procedural
 * (never an AI call — arcade entry must stay free), and FORGIVING: if you can't do it, after two tries Gloam
 * opens it anyway, so it's never a lock-out (accessibility). Keyboard + reduced-motion safe.
 */
const PADS = 3;
const INTRO = [
  "the arcade door's got a secret knock today. do it with me.",
  "ah ah ah — no knock, no games. watch close.",
  "the door only opens for the knock. here it is, once.",
  "new knock today. i just made it up. watch.",
  "psst. the password's a knock now. follow along.",
];
const NOPE = ["almost — from the top.", "close! watch again.", "nope nope. once more.", "hah. no. again."];
const WIN = ["that's the one. get in there.", "knock knock — you're in.", "perfect. go, go.", "the door remembers you. in you go."];
const MERCY = ["ok ok — you clearly know it. go on.", "fine. the door likes you. in you go.", "close enough, you've got the spirit. go."];

// module-scope so the randomness never counts as impurity during render (it's only ever called from event handlers)
const rand = (n: number) => Math.floor(Math.random() * n);
const pick = (a: string[]) => a[rand(a.length)];

export function ArcadeGate({ label, jar }: { label: string; jar: number }) {
  const router = useRouter();
  const calm = useCalmMotion();
  const [open, setOpen] = useState(false);
  const [seq, setSeq] = useState<number[]>([]);
  const [glow, setGlow] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState<"watch" | "go" | "win">("watch");
  const [line, setLine] = useState("");
  const [say, setSay] = useState(""); // a screen-reader announce of the lit lantern during the watch
  const fails = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clear, []);

  const playback = (s: number[], intro: string) => {
    clear();
    setPhase("watch");
    setStep(0);
    setLine(intro);
    setGlow(null);
    const beat = calm ? 760 : 500;
    s.forEach((pad, k) => {
      timers.current.push(
        setTimeout(() => {
          setGlow(pad);
          setSay(`Lantern ${pad + 1}`);
        }, 700 + k * beat),
      );
      timers.current.push(setTimeout(() => setGlow(null), 700 + k * beat + beat * 0.58));
    });
    timers.current.push(
      setTimeout(() => {
        setPhase("go");
        setLine("now you — knock it back.");
        setSay("");
      }, 700 + s.length * beat + 200),
    );
  };

  const start = () => {
    fails.current = 0;
    const len = rand(3) === 0 ? 4 : 3; // mostly 3, sometimes 4
    const s = Array.from({ length: len }, () => rand(PADS));
    setSeq(s);
    setOpen(true);
    playback(s, pick(INTRO));
  };

  const enter = (merciful: boolean) => {
    setPhase("win");
    setLine(pick(merciful ? MERCY : WIN));
    setGlow(null);
    clear();
    timers.current.push(setTimeout(() => router.push("/arcade"), 1250));
  };

  const flash = (pad: number) => {
    setGlow(pad);
    timers.current.push(setTimeout(() => setGlow((g) => (g === pad ? null : g)), 220));
  };

  const tap = (i: number) => {
    if (phase !== "go") return;
    if (i === seq[step]) {
      flash(i);
      if (step + 1 === seq.length) return enter(false);
      setStep(step + 1);
    } else {
      fails.current += 1;
      if (fails.current >= 2) return enter(true); // never lock a kid out
      setStep(0);
      setLine(pick(NOPE));
      timers.current.push(setTimeout(() => playback(seq, pick(NOPE)), 650));
    }
  };

  const close = () => {
    clear();
    setOpen(false);
  };

  const won = phase === "win";
  return (
    <>
      <InkButton variant="quiet" onClick={start}>
        {label}
        <span className="ml-1.5 text-[var(--color-lantern)]" aria-label={`${jar} light`}>{`✦ ${jar}`}</span>
      </InkButton>

      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-50 flex items-center justify-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
            <button type="button" aria-label="Close" className="absolute inset-0 cursor-default bg-[#060b09]/85" onClick={close} />
            <motion.div
              initial={calm ? false : { scale: 0.9, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={calm ? undefined : { scale: 0.95, opacity: 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 26 }}
              className="relative w-full max-w-[26rem]"
            >
              <Sheet seed="arcade-gate" tone="night" radius={24} className="px-7 py-7">
                <h2 className="voice text-center text-xl font-bold text-[var(--color-lantern)]">the secret knock</h2>
                <p className="voice mt-2 min-h-[3.25rem] text-center text-md text-ink" aria-live="polite">
                  {line}
                </p>
                <div className="mt-4 flex items-end justify-center gap-4">
                  {Array.from({ length: PADS }, (_, i) => (
                    <Pad key={i} i={i} on={glow === i || won} dim={phase === "watch"} calm={calm} onTap={() => tap(i)} />
                  ))}
                </div>
                {won && !calm && <WinBurst />}
                <button type="button" onClick={close} className="mt-6 block w-full text-center text-sm font-bold text-ink-dim hover:text-ink">
                  never mind
                </button>
                <span className="sr-only" aria-live="assertive">
                  {say}
                </span>
              </Sheet>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/** One lantern pad — the painted lantern, dark until it's lit (in the knock, or when you tap it). */
function Pad({ i, on, dim, calm, onTap }: { i: number; on: boolean; dim: boolean; calm: boolean; onTap: () => void }) {
  return (
    <button
      type="button"
      onClick={onTap}
      aria-label={`Lantern ${i + 1}`}
      className="group relative h-28 w-[4.5rem] shrink-0 cursor-pointer rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-lantern)]"
    >
      {on && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[46%] -translate-x-1/2 -translate-y-1/2"
          style={{ width: "150%", height: "70%", borderRadius: "9999px", background: "radial-gradient(circle, rgba(255,206,94,0.6) 0%, rgba(244,183,64,0.3) 42%, transparent 72%)", filter: "blur(5px)" }}
          initial={calm ? false : { scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
        />
      )}
      <div
        className="relative h-full w-full bg-contain bg-center bg-no-repeat transition-[filter,opacity,transform] duration-150"
        style={{
          backgroundImage: "url(/art/teacher/lantern.webp)",
          opacity: on ? 1 : 0.5,
          filter: on ? "none" : "grayscale(0.5) brightness(0.55)",
          transform: on && !calm ? "scale(1.08)" : "scale(1)",
        }}
      />
      {/* a hint while Gloam shows the knock, so it's always followable (never a true barrier) */}
      {dim && <span className="pointer-events-none absolute inset-x-0 -bottom-5 text-center text-xs text-ink-dim">{i + 1}</span>}
    </button>
  );
}

/** A quick burst of light when the door opens. */
function WinBurst() {
  const sparks = Array.from({ length: 14 }, (_, i) => i);
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {sparks.map((i) => {
        const a = (i / 14) * Math.PI * 2;
        return (
          <motion.span
            key={i}
            className="absolute left-1/2 top-1/2 h-1 w-1 rounded-full bg-[#ffd98a] shadow-[0_0_7px_2px_rgb(255_210_130/0.6)]"
            initial={{ x: 0, y: 0, opacity: 1 }}
            animate={{ x: Math.cos(a) * 150, y: Math.sin(a) * 110, opacity: 0 }}
            transition={{ duration: 0.9, ease: "easeOut" }}
          />
        );
      })}
    </div>
  );
}
