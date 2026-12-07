"use client";

import { GloamCheers } from "../GloamCheers";
import { NeedLight } from "../NeedLight";
import { spendPlay } from "@/lib/arcade/charms-client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  loadMeta,
  setOffset,
  setMode as setMetaMode,
  setOneButton as setMetaOneButton,
  recordRun,
  rankFor,
  dailySeed,
  type Meta,
  type Mode,
} from "./meta";
import { makeGame } from "./game";
import type { GameApi, HudEvent, RunResult } from "./state";
import type { SectionName } from "./song";

const DISPLAY = { fontFamily: "var(--font-fraunces)" } as const;
const BODY = { fontFamily: "var(--font-atkinson)" } as const;

type Phase = "start" | "playing" | "paused" | "results";

const DEFAULT_META: Meta = {
  bestScore: 0,
  bestCombo: 0,
  nightUnlocked: false,
  userOffsetMs: 0,
  calibrated: false,
  mode: "chill",
  oneButton: false,
  keymap: { lanes: ["d", "f", "j", "k"] },
};

const MODE_LABEL: Record<Mode, { name: string; blurb: string }> = {
  chill: { name: "Chill", blurb: "slower, forgiving — just vibe" },
  normal: { name: "Normal", blurb: "the full song, four lanes" },
  night: { name: "Night", blurb: "fast and dense (clear a song to unlock)" },
};

const SECTION_LABEL: Record<SectionName, string> = {
  intro: "intro", verse: "verse", build: "build up", chorus: "chorus", verse2: "verse", outro: "outro",
};

export function Nightsong() {
  const reduce = useReducedMotion();
  const host = useRef<HTMLDivElement | null>(null);
  const api = useRef<GameApi | null>(null);

  const [meta, setMeta] = useState<Meta>(DEFAULT_META);
  const metaRef = useRef(meta);
  useEffect(() => {
    metaRef.current = meta;
  }, [meta]);

  const [phase, setPhase] = useState<Phase>("start");
  const [combo, setCombo] = useState(0);
  const [tier, setTier] = useState(0);
  const [score, setScore] = useState(0);
  const [accuracy, setAccuracy] = useState(1);
  const [section, setSection] = useState<SectionName | "">("");
  const [banner, setBanner] = useState("");
  const [countin, setCountin] = useState(0);
  const [muted, setMuted] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const bannerT = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* eslint-disable react-hooks/set-state-in-effect -- one-time client read of saved settings */
  useEffect(() => {
    setMeta(loadMeta());
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const onEvent = useCallback((e: HudEvent) => {
    switch (e.t) {
      case "countin":
        setCountin(e.n);
        break;
      case "ready":
        setCountin(0);
        break;
      case "combo":
        setCombo(e.combo);
        setTier(e.tier);
        break;
      case "score":
        setScore(e.score);
        setAccuracy(e.accuracy);
        break;
      case "section":
        setSection(e.name);
        break;
      case "banner":
        setBanner(e.text);
        if (bannerT.current) clearTimeout(bannerT.current);
        bannerT.current = setTimeout(() => setBanner(""), 1600);
        break;
      case "finished": {
        setResult(e.result);
        const { meta: next } = recordRun(metaRef.current, e.result.score, e.result.maxCombo, e.result.fullClear);
        setMeta(next);
        setPhase("results");
        break;
      }
    }
  }, []);

  const teardown = useCallback(() => {
    api.current?.destroy();
    api.current = null;
  }, []);

  useEffect(() => () => teardown(), [teardown]);

  const [needLight, setNeedLight] = useState<string | null>(null);

  const begin = useCallback(async () => {
    teardown();
    if (!host.current) return;
    const gate = await spendPlay("nightsong");
    if (!gate.ok) return setNeedLight(gate.error ?? "Teach Gloam for more light to play.");
    setCombo(0);
    setTier(0);
    setScore(0);
    setAccuracy(1);
    setSection("");
    setResult(null);
    const m = metaRef.current;
    const game = await makeGame({
      host: host.current,
      mode: m.mode,
      keymap: m.keymap,
      oneButton: m.oneButton,
      userOffsetMs: m.userOffsetMs,
      seed: dailySeed(),
      reduced: !!reduce,
      onEvent,
    });
    api.current = game;
    game.setMuted(muted);
    setPhase("playing");
    await game.start();
  }, [teardown, reduce, onEvent, muted]);

  const togglePause = () => {
    if (phase === "playing") {
      api.current?.pause(true);
      setPhase("paused");
    } else if (phase === "paused") {
      api.current?.pause(false);
      setPhase("playing");
    }
  };

  const toggleMute = () => {
    const m = !muted;
    setMuted(m);
    api.current?.setMuted(m);
  };

  const changeMode = (mode: Mode) => setMeta((m) => setMetaMode(m, mode));
  const changeOffset = (ms: number) => {
    setMeta((m) => setOffset(m, ms));
    api.current?.setOffsetMs(ms);
  };
  const toggleOneButton = () => setMeta((m) => setMetaOneButton(m, !m.oneButton));

  const strikeLane = (lane: number) => (e: React.PointerEvent) => {
    e.preventDefault();
    api.current?.strike(lane, e.timeStamp || performance.now());
  };

  const rank = rankFor(meta.bestScore, meta.bestCombo);
  const heat = Math.min(1, combo / 40);

  return (
    <div data-age-style="senior" style={BODY} className="relative h-dvh w-full overflow-hidden bg-[#0a0812] text-[#e8e4f0] select-none">
      <div ref={host} className="absolute inset-0" />
      <GloamCheers />
      {needLight && <NeedLight message={needLight} onClose={() => setNeedLight(null)} />}

      {/* ---------- playing HUD ---------- */}
      {(phase === "playing" || phase === "paused") && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between p-4">
            <div className="flex flex-col">
              <span className="text-[13px] text-[#8a82a8]">combo</span>
              <motion.span
                key={tier}
                initial={reduce ? false : { scale: 1 }}
                animate={reduce ? {} : { scale: [1.35, 1] }}
                transition={{ duration: 0.35, ease: "easeOut" }}
                className="text-[34px] leading-none font-bold tabular-nums"
                style={{
                  color: `rgb(${Math.round(159 + heat * 96)},${Math.round(216 - heat * 6)},${Math.round(255 - heat * 133)})`,
                  textShadow: heat > 0 ? `0 0 ${Math.round(6 + heat * 18)}px rgba(255,210,122,${0.25 + heat * 0.4})` : "none",
                  transformOrigin: "left center",
                }}
              >
                {combo}
              </motion.span>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-[26px] leading-none font-bold tabular-nums text-[#ffe6a8]">{score.toLocaleString()}</span>
              <span className="mt-1 text-[12px] text-[#9f97c0]">{Math.round(accuracy * 100)}% lit · {tier > 0 ? `×${tier + 1}` : "—"}</span>
              {section && <span className="mt-0.5 text-[11px] tracking-[0.15em] text-[#6f669a] uppercase">{SECTION_LABEL[section]}</span>}
            </div>
            <button onClick={togglePause} className="pointer-events-auto rounded-full border border-white/15 px-3 py-1 text-[13px] text-[#cfc7e6] hover:bg-white/5">
              {phase === "paused" ? "resume" : "pause"}
            </button>
          </div>

          {/* count-in */}
          <AnimatePresence>
            {countin > 0 && (
              <motion.div key={countin} initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
                <span style={DISPLAY} className="text-[120px] font-semibold text-[#ffe6a8]/80">{countin}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* milestone banner */}
          <AnimatePresence>
            {banner && (
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="pointer-events-none absolute inset-x-0 top-[22%] z-10 text-center">
                <span style={DISPLAY} className="text-[30px] font-semibold text-[#ffd27a] drop-shadow-[0_0_18px_rgb(255_210_122/0.5)]">{banner}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* touch / click lane buttons */}
          <div className="absolute inset-x-0 bottom-0 z-10 grid h-[32%] grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <button
                key={i}
                aria-label={`lane ${i + 1}`}
                onPointerDown={strikeLane(i)}
                className="m-1 rounded-2xl border border-white/10 bg-white/[0.03] text-[15px] font-semibold text-[#cfc7e6] outline-none [touch-action:none] active:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#9fd8ff]"
              >
                {meta.keymap.lanes[i].toUpperCase()}
              </button>
            ))}
          </div>
        </>
      )}

      {/* ---------- pause ---------- */}
      <AnimatePresence>
        {phase === "paused" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-5 bg-[#0a0812]/80 backdrop-blur-sm">
            <h2 style={DISPLAY} className="text-[32px] font-semibold">paused</h2>
            <OffsetSlider value={meta.userOffsetMs} onChange={changeOffset} />
            <div className="flex gap-3">
              <Pill onClick={togglePause}>resume</Pill>
              <Pill onClick={begin}>restart</Pill>
              <Pill onClick={toggleMute}>{muted ? "unmute" : "mute"}</Pill>
            </div>
            <Link href="/arcade" className="text-[13px] text-[#8a82a8] underline-offset-4 hover:text-[#cfc7e6] hover:underline">
              ← back to the arcade
            </Link>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---------- start ---------- */}
      {phase === "start" && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-6 bg-[#0a0812]/55 px-6 text-center">
          <div>
            <h1 style={DISPLAY} className="text-[56px] leading-none font-semibold text-[#f6efff]">Nightsong</h1>
            <p className="mt-2 max-w-[42ch] text-[15px] text-[#b3abce]">
              The valley hums. Tap each falling light on the beat and the night sings back. You can&rsquo;t sound bad and you can&rsquo;t lose — just play.
            </p>
          </div>

          <div className="flex gap-2">
            {(["chill", "normal", "night"] as Mode[]).map((mode) => {
              const locked = mode === "night" && !meta.nightUnlocked;
              const on = meta.mode === mode;
              return (
                <button
                  key={mode}
                  disabled={locked}
                  onClick={() => changeMode(mode)}
                  className={`w-[150px] rounded-2xl border px-3 py-3 text-left transition-colors ${on ? "border-[#ffd27a]/60 bg-[#ffd27a]/10" : "border-white/10 bg-white/[0.02] hover:bg-white/[0.05]"} ${locked ? "opacity-40" : ""}`}
                >
                  <div style={DISPLAY} className="text-[18px] font-semibold text-[#e8e4f0]">{MODE_LABEL[mode].name}</div>
                  <div className="mt-0.5 text-[12px] text-[#8a82a8]">{MODE_LABEL[mode].blurb}</div>
                </button>
              );
            })}
          </div>

          <label className="flex items-center gap-2 text-[13px] text-[#9f97c0]">
            <input type="checkbox" checked={meta.oneButton} onChange={toggleOneButton} className="accent-[#9fd8ff]" />
            one-button mode (any key hits the nearest light — timing only)
          </label>

          <OffsetSlider value={meta.userOffsetMs} onChange={changeOffset} />

          <button onClick={begin} className="rounded-full bg-[#ffd27a] px-10 py-3 text-[18px] font-semibold text-[#1a1026] transition-transform hover:scale-[1.03]">
            play
          </button>

          <p className="text-[13px] text-[#6f669a]">
            keyboard: {meta.keymap.lanes.map((k) => k.toUpperCase()).join(" ")} (or ← ↓ ↑ →) · touch the four lanes · best {meta.bestScore.toLocaleString()} · {rank}
          </p>
          <Link href="/arcade" className="text-[13px] text-[#8a82a8] underline-offset-4 hover:text-[#cfc7e6] hover:underline">
            ← back to the arcade
          </Link>
        </div>
      )}

      {/* ---------- results ---------- */}
      <AnimatePresence>
        {phase === "results" && result && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-5 bg-[#0a0812]/70 px-6 text-center">
            <h2 style={DISPLAY} className="text-[34px] font-semibold text-[#f6efff]">the valley you lit</h2>
            <div className="flex gap-8 text-center">
              <Stat label="score" value={result.score.toLocaleString()} />
              <Stat label="best combo" value={String(result.maxCombo)} />
              <Stat label="lit" value={`${Math.round(result.accuracy * 100)}%`} />
            </div>
            <div style={DISPLAY} className="text-[20px] text-[#ffd27a]">{rankFor(result.score, result.maxCombo)}</div>
            {result.score >= meta.bestScore && result.score > 0 && <div className="text-[13px] text-[#d6ee8a]">new best!</div>}
            <div className="mt-2 flex gap-3">
              <Pill onClick={begin}>play again</Pill>
              <Link href="/arcade" className="rounded-full border border-white/15 px-5 py-2 text-[14px] text-[#cfc7e6] hover:bg-white/5">back to the arcade</Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Pill({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className="rounded-full border border-white/15 px-5 py-2 text-[14px] text-[#cfc7e6] hover:bg-white/5">
      {children}
    </button>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span style={DISPLAY} className="text-[30px] font-semibold tabular-nums text-[#e8e4f0]">{value}</span>
      <span className="text-[12px] text-[#8a82a8]">{label}</span>
    </div>
  );
}

function OffsetSlider({ value, onChange }: { value: number; onChange: (ms: number) => void }) {
  return (
    <label className="flex items-center gap-3 text-[13px] text-[#9f97c0]">
      <span>sound delay</span>
      <input type="range" min={-150} max={150} step={5} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-48 accent-[#ffd27a]" />
      <span className="w-14 tabular-nums">{value > 0 ? `+${value}` : value}ms</span>
    </label>
  );
}
