"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useCalmMotion } from "@/lib/useCalmMotion";
import { InkButton } from "@/components/ui/InkButton";
import { Sheet } from "@/components/ui/Sheet";

/**
 * The arcade doesn't open from a plain button — Gloam makes you do a little RITUAL, and the ritual is a
 * DIFFERENT KIND every single time (a lantern knock, a conjured magic word, catching a firefly), each one
 * randomized within itself too. A ritual, not a password. All procedural (NEVER an AI call — arcade entry must
 * stay free), and FORGIVING (every one lets you in rather than locking a kid out). Keyboard + reduced-motion safe.
 */
const WIN = ["the door remembers you. in you go.", "that's it — get in there.", "the way opens. go, go.", "knew you had it. in you go."];

const rand = (n: number) => Math.floor(Math.random() * n); // module scope so it's never "impure during render" (only called in handlers)
const pick = <T,>(a: T[]): T => a[rand(a.length)];

type RitualKind = "knock" | "word" | "firefly";
const KINDS: RitualKind[] = ["knock", "word", "firefly"];
const TITLE: Record<RitualKind, string> = { knock: "the secret knock", word: "the magic word", firefly: "catch the firefly" };

// a made-up magic word, conjured fresh each time
const HEAD = ["GL", "ZIB", "VEX", "LUN", "BRA", "FIZ", "NOK", "WIM", "DAX", "POR", "QUI", "SNA", "MO", "GRU", "PLI"];
const TAIL = ["BY", "AR", "ON", "IX", "UM", "EL", "OO", "ORA", "IK", "UNK", "EEP", "AZ"];
function conjureWord() {
  return pick(HEAD) + pick(TAIL).toLowerCase();
}

export function ArcadeGate({ label, jar }: { label: string; jar: number }) {
  const router = useRouter();
  const calm = useCalmMotion();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<RitualKind>("knock");
  const [seed, setSeed] = useState<{ seq: number[]; word: string; tiles: Tile[] }>({ seq: [], word: "", tiles: [] });
  const [won, setWon] = useState(false);
  const [winLine, setWinLine] = useState("");
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clearAll = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearAll, []);

  const start = () => {
    const k = pick(KINDS);
    const len = rand(3) === 0 ? 4 : 3;
    const word = conjureWord();
    setKind(k);
    setSeed({ seq: Array.from({ length: len }, () => rand(3)), word, tiles: shuffleWithIndex(word.toUpperCase().split("")) });
    setWon(false);
    setOpen(true);
  };
  const pass = () => {
    if (won) return;
    setWon(true);
    setWinLine(pick(WIN));
    timers.current.push(setTimeout(() => router.push("/arcade"), 1250));
  };
  const close = () => {
    clearAll();
    setOpen(false);
  };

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
                <h2 className="voice text-center text-xl font-bold text-[var(--color-lantern)]">{won ? "the way opens" : TITLE[kind]}</h2>
                {won ? (
                  <div className="relative">
                    <p className="voice mt-2 min-h-[3.25rem] text-center text-md text-ink">{winLine}</p>
                    {!calm && <WinBurst />}
                  </div>
                ) : kind === "knock" ? (
                  <KnockRitual seq={seed.seq} calm={calm} onPass={pass} />
                ) : kind === "word" ? (
                  <WordRitual word={seed.word} tiles={seed.tiles} calm={calm} onPass={pass} />
                ) : (
                  <FireflyRitual calm={calm} onPass={pass} />
                )}
                <button type="button" onClick={close} className="mt-6 block w-full text-center text-sm font-bold text-ink-dim hover:text-ink">
                  never mind
                </button>
              </Sheet>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/* ---------- ritual 1: the lantern knock (Simon) ---------- */
function KnockRitual({ seq, calm, onPass }: { seq: number[]; calm: boolean; onPass: () => void }) {
  const [glow, setGlow] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState<"watch" | "go">("watch");
  const [line, setLine] = useState("watch the lanterns, then knock it back.");
  const fails = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clearT = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  // schedule the flash sequence — ONLY setTimeout calls (async), so the mount effect never sets state synchronously
  const schedule = () => {
    const beat = calm ? 760 : 500;
    seq.forEach((pad, k) => {
      timers.current.push(setTimeout(() => setGlow(pad), 700 + k * beat));
      timers.current.push(setTimeout(() => setGlow(null), 700 + k * beat + beat * 0.58));
    });
    timers.current.push(
      setTimeout(() => {
        setPhase("go");
        setLine("now you.");
      }, 700 + seq.length * beat + 200),
    );
  };
  useEffect(() => {
    schedule();
    return clearT;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const tap = (i: number) => {
    if (phase !== "go") return;
    setGlow(i);
    timers.current.push(setTimeout(() => setGlow((g) => (g === i ? null : g)), 200));
    if (i === seq[step]) {
      if (step + 1 === seq.length) return onPass();
      setStep(step + 1);
    } else {
      fails.current += 1;
      if (fails.current >= 2) return onPass(); // never a lock-out
      clearT();
      setStep(0);
      setPhase("watch");
      setGlow(null);
      setLine("almost — from the top.");
      timers.current.push(setTimeout(schedule, 650));
    }
  };
  return (
    <>
      <p className="voice mt-2 min-h-[3.25rem] text-center text-md text-ink" aria-live="polite">
        {line}
      </p>
      <div className="mt-4 flex items-end justify-center gap-4">
        {[0, 1, 2].map((i) => (
          <LanternPad key={i} i={i} on={glow === i} calm={calm} onTap={() => tap(i)} />
        ))}
      </div>
    </>
  );
}

/* ---------- ritual 2: the conjured magic word (spell it from scrambled tiles) ---------- */
type Tile = { ch: string; id: number };
function WordRitual({ word, tiles, calm, onPass }: { word: string; tiles: Tile[]; calm: boolean; onPass: () => void }) {
  const letters = word.toUpperCase().split("");
  const [typed, setTyped] = useState(0);
  const [used, setUsed] = useState<number[]>([]); // tile ids already tapped (tracked by id, so duplicate letters are fine)
  const [wrong, setWrong] = useState<number | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const tap = (id: number, ch: string) => {
    if (used.includes(id)) return;
    if (ch === letters[typed]) {
      setUsed([...used, id]);
      if (typed + 1 === letters.length) return onPass();
      setTyped(typed + 1);
    } else {
      setWrong(id);
      timers.current.push(setTimeout(() => setWrong(null), 350));
    }
  };
  return (
    <>
      <p className="voice mt-2 text-center text-md text-ink" aria-live="polite">
        i conjured a word. spell it back.
      </p>
      {/* the target, lighting up letter by letter as you spell it */}
      <p className="mt-3 text-center font-mono text-2xl font-bold tracking-[0.3em]">
        {letters.map((ch, i) => (
          <span key={i} style={{ color: i < typed ? "var(--color-lantern)" : "var(--t-line)", textShadow: i < typed ? "0 0 10px color-mix(in srgb, var(--color-lantern) 60%, transparent)" : "none" }}>
            {ch}
          </span>
        ))}
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {tiles.map((t) => (
          <motion.button
            key={t.id}
            type="button"
            onClick={() => tap(t.id, t.ch)}
            aria-label={`Letter ${t.ch}`}
            className="min-h-11 min-w-11 cursor-pointer rounded-lg border border-[var(--t-line)] bg-[var(--color-lantern)]/5 font-mono text-lg font-bold text-ink disabled:opacity-25"
            disabled={used.includes(t.id)}
            animate={wrong === t.id && !calm ? { x: [0, -6, 6, -4, 0] } : { x: 0 }}
            transition={{ duration: 0.3 }}
          >
            {t.ch}
          </motion.button>
        ))}
      </div>
    </>
  );
}
function shuffleWithIndex(letters: string[]): Tile[] {
  const arr: Tile[] = letters.map((ch, id) => ({ ch, id }));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/* ---------- ritual 3: catch the firefly ---------- */
function FireflyRitual({ calm, onPass }: { calm: boolean; onPass: () => void }) {
  const NEED = 3;
  const [caught, setCaught] = useState(0);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const catchIt = () => {
    const next = caught + 1;
    if (next >= NEED) return onPass();
    setCaught(next);
    // dart to a new spot (random in the handler is fine — not render)
    setPos({ x: rand(200) - 100, y: rand(90) - 45 });
  };
  return (
    <>
      <p className="voice mt-2 text-center text-md text-ink" aria-live="polite">
        catch the firefly {NEED} times to light your way in. {caught > 0 ? `(${caught}/${NEED})` : ""}
      </p>
      <div className="relative mx-auto mt-3 h-40 w-full max-w-[22rem] overflow-hidden rounded-xl border border-[var(--t-line)]/30 bg-[#060b09]/40">
        {/* position (the dart to a new spot) is a clean spring on the PARENT; the ambient bob is a separate,
            continuous loop on the CHILD around its own origin — so catching the firefly never restarts or
            fights the wobble (the two used to share x/y and interfere on every catch) */}
        <motion.div
          className="absolute left-1/2 top-1/2 h-8 w-8"
          style={{ marginLeft: -16, marginTop: -16 }}
          animate={{ x: pos.x, y: pos.y }}
          transition={{ type: "spring", stiffness: 300, damping: 24 }}
        >
          <motion.button
            type="button"
            onClick={catchIt}
            aria-label="Catch the firefly"
            className="h-8 w-8 cursor-pointer rounded-full"
            style={{ background: "radial-gradient(circle, #fff3c2 0%, var(--color-lantern) 45%, transparent 72%)" }}
            animate={calm ? undefined : { x: [0, 22, -18, 10, 0], y: [0, -14, 12, -6, 0], opacity: [0.9, 1, 0.85, 1, 0.9] }}
            transition={calm ? undefined : { duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
          />
        </motion.div>
      </div>
    </>
  );
}

/* ---------- shared bits ---------- */
function LanternPad({ i, on, calm, onTap }: { i: number; on: boolean; calm: boolean; onTap: () => void }) {
  return (
    <button type="button" onClick={onTap} aria-label={`Lantern ${i + 1}`} className="group relative h-28 w-[4.5rem] shrink-0 cursor-pointer rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-lantern)]">
      {on && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[46%] -translate-x-1/2 -translate-y-1/2"
          style={{ width: "150%", height: "70%", borderRadius: "9999px", background: "radial-gradient(circle, rgba(255,206,94,0.6) 0%, rgba(244,183,64,0.3) 42%, transparent 72%)", filter: "blur(5px)" }}
        />
      )}
      <div
        className="relative h-full w-full bg-contain bg-center bg-no-repeat transition-[filter,opacity,transform] duration-150"
        style={{ backgroundImage: "url(/art/teacher/lantern.webp)", opacity: on ? 1 : 0.5, filter: on ? "none" : "grayscale(0.5) brightness(0.55)", transform: on && !calm ? "scale(1.08)" : "scale(1)" }}
      />
    </button>
  );
}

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
