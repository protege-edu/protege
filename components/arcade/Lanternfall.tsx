"use client";

import { GloamCheers } from "./GloamCheers";
import { NeedLight } from "./NeedLight";
import { spendPlay } from "@/lib/arcade/charms-client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { GameApi } from "./engine/game";
import type { HudEvent, UpgradeCard } from "./engine/state";
import { loadMeta, recordRun, rankFor, type Meta, type RelicId, RELIC_COST, RELIC_LABEL, buyRelic, chooseRelic, dailySeed } from "./engine/meta";

/**
 * LANTERNFALL — the arcade. You are Gloam, a tiny lantern-creature in a painted night valley. Drive with
 * weight, dash through the horde, and your lantern blazes at the dark — lean in with aimed Light Bolts to
 * cut twice as deep. Every shadow you kill scatters fireflies that stream in as XP; level up, pick a glowing
 * upgrade, and the whole valley re-lights around the supernova you build. Survive five minutes, then face
 * THE DROWN. Pure fun, no teaching. GPU (Pixi + bloom), keyboard + mouse AND twin-stick touch.
 */

type Phase = "start" | "playing" | "paused" | "levelup" | "over";

function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function Lanternfall() {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<GameApi | null>(null);
  const reducedRef = useRef(false);

  const [phase, setPhase] = useState<Phase>("start");
  const [meta, setMeta] = useState<Meta>({ bestTime: 0, bossKills: 0, jar: 0, relics: [], chosenRelic: null });
  const [seed, setSeed] = useState(0);
  const [lives, setLives] = useState(3);
  const [fireflies, setFireflies] = useState(0);
  const [timer, setTimer] = useState(0);
  const [xpFrac, setXpFrac] = useState(0);
  const [superFrac, setSuperFrac] = useState(0);
  const [combo, setCombo] = useState(0);
  const [cards, setCards] = useState<UpgradeCard[]>([]);
  const [canReroll, setCanReroll] = useState(false);
  const [banner, setBanner] = useState("");
  const [muted, setMuted] = useState(false);
  const [isTouch, setIsTouch] = useState(false);
  const [result, setResult] = useState<{ won: boolean; time: number; fireflies: number; level: number; newBest: boolean; beatBoss: boolean } | null>(null);

  const bannerTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const metaRef = useRef(meta);
  useEffect(() => {
    metaRef.current = meta;
  }, [meta]);

  /* eslint-disable react-hooks/set-state-in-effect -- one-time client read of meta + reduced-motion */
  useEffect(() => {
    setMeta(loadMeta());
    setSeed(dailySeed());
    reducedRef.current = typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const onEvent = useCallback((e: HudEvent) => {
    switch (e.t) {
      case "lives":
        setLives(e.lives);
        break;
      case "fireflies":
        setFireflies(e.count);
        break;
      case "timer":
        setTimer(e.seconds);
        setXpFrac(Math.max(0, Math.min(1, e.frac)));
        break;
      case "super":
        setSuperFrac(e.frac);
        break;
      case "combo":
        setCombo(e.combo);
        break;
      case "levelup":
        setCards(e.cards);
        setCanReroll(e.canReroll);
        setPhase("levelup");
        break;
      case "levelup-done":
        setPhase((p) => (p === "levelup" ? "playing" : p));
        break;
      case "banner":
        setBanner(e.text);
        if (bannerTimeout.current) clearTimeout(bannerTimeout.current);
        if (e.text) bannerTimeout.current = setTimeout(() => setBanner(""), 1800);
        break;
      case "gameover": {
        const { meta: next, newBest } = recordRun(metaRef.current, e.time, e.fireflies, e.beatBoss);
        setMeta(next);
        setResult({ ...e, newBest });
        setPhase("over");
        break;
      }
    }
  }, []);

  useEffect(() => {
    let destroyed = false;
    const el = host.current;
    if (!el) return;
    (async () => {
      const { createGame } = await import("./engine/game");
      if (destroyed) return;
      const game = await createGame(el, onEvent, reducedRef.current);
      if (destroyed) {
        game.destroy();
        return;
      }
      api.current = game;
      setIsTouch(game.isTouch());
    })();
    return () => {
      destroyed = true;
      api.current?.destroy();
      api.current = null;
      if (bannerTimeout.current) clearTimeout(bannerTimeout.current);
    };
  }, [onEvent]);

  const [needLight, setNeedLight] = useState<string | null>(null);

  const begin = async () => {
    const gate = await spendPlay("lanternfall");
    if (!gate.ok) return setNeedLight(gate.error ?? "Teach Gloam for more light to play.");
    setResult(null);
    setLives(metaRef.current.chosenRelic === "extraLife" ? 4 : 3);
    setFireflies(0);
    setTimer(0);
    setSuperFrac(0);
    setCombo(0);
    setPhase("playing");
    api.current?.start(metaRef.current.chosenRelic);
  };

  const pick = (n: 1 | 2 | 3) => api.current?.pick(n);
  const doReroll = () => {
    if (canReroll) {
      api.current?.reroll();
      setCanReroll(false);
    }
  };
  const togglePause = () => {
    const next = phase === "playing";
    api.current?.pause(next);
    setPhase(next ? "paused" : "playing");
  };
  const toggleMute = () => {
    const m = !muted;
    setMuted(m);
    api.current?.setMuted(m);
  };

  const rank = rankFor(meta.bestTime);

  return (
    <div data-age-style="senior" className="relative h-dvh w-full overflow-hidden bg-[#0a0812] text-[#e8e4f0] select-none">
      <div ref={host} className="absolute inset-0" />
      <GloamCheers />
      {needLight && <NeedLight message={needLight} onClose={() => setNeedLight(null)} />}

      {/* ---------- HUD (top edge only) ---------- */}
      {(phase === "playing" || phase === "paused" || phase === "levelup") && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 p-4">
          {/* lives */}
          <div className="flex gap-1.5">
            {Array.from({ length: Math.max(3, lives) }).map((_, i) => (
              <Lantern key={i} lit={i < lives} />
            ))}
          </div>
          {/* timer + xp */}
          <div className="flex flex-col items-center">
            <div className="text-[26px] font-bold tabular-nums text-[#ffe6a8] drop-shadow-[0_0_14px_rgb(255_210_122/0.5)]">{fmt(timer)}</div>
            <div className="mt-1 h-[3px] w-28 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-[#d6ee8a] transition-[width] duration-150" style={{ width: `${xpFrac * 100}%` }} />
            </div>
            {superFrac > 0 && (
              <div className="mt-1.5 text-[11px] font-bold tracking-wide text-[#ffd27a]">{superFrac >= 1 ? "SUPERNOVA READY · E" : `light ${Math.round(superFrac * 100)}%`}</div>
            )}
          </div>
          {/* fireflies + combo */}
          <div className="flex flex-col items-end">
            <div className="flex items-center gap-1.5 text-[18px] font-bold tabular-nums text-[#d6ee8a]">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#d6ee8a] shadow-[0_0_8px_#d6ee8a]" />
              {fireflies}
            </div>
            {combo > 2 && <div className="mt-1 text-[13px] font-bold text-[#ffd27a]">×{combo} chain</div>}
          </div>
        </div>
      )}

      {/* pause / mute buttons */}
      {(phase === "playing" || phase === "paused") && (
        <div className="absolute bottom-4 left-4 z-10 flex gap-2">
          <button onClick={togglePause} className="rounded-full bg-black/40 px-4 py-2 text-sm font-bold text-[#e8e4f0] backdrop-blur-sm transition hover:bg-black/60">
            {phase === "paused" ? "resume" : "pause"}
          </button>
          <button onClick={toggleMute} className="rounded-full bg-black/40 px-4 py-2 text-sm font-bold text-[#e8e4f0] backdrop-blur-sm transition hover:bg-black/60">
            {muted ? "unmute" : "mute"}
          </button>
        </div>
      )}

      {/* touch action buttons (dash + supernova), only on touch devices */}
      {isTouch && phase === "playing" && (
        <div className="absolute bottom-6 right-5 z-10 flex flex-col items-center gap-3">
          <button
            onPointerDown={(e) => {
              e.preventDefault();
              if (superFrac >= 1) api.current?.queueSuper();
            }}
            className={`grid h-16 w-16 place-items-center rounded-full text-xs font-bold transition ${superFrac >= 1 ? "bg-[#fff2c8] text-[#5a3a00] shadow-[0_0_24px_#ffd27a]" : "bg-white/8 text-white/30"}`}
          >
            SUPER
          </button>
          <button
            onPointerDown={(e) => {
              e.preventDefault();
              api.current?.queueDash();
            }}
            className="grid h-[72px] w-[72px] place-items-center rounded-full bg-[#7fa8d8]/25 text-sm font-bold text-[#cfe2ff] backdrop-blur-sm active:bg-[#7fa8d8]/45"
          >
            DASH
          </button>
        </div>
      )}

      {/* banner */}
      <AnimatePresence>
        {banner && (phase === "playing" || phase === "paused" || phase === "levelup") && (
          <motion.div key={banner} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="pointer-events-none absolute inset-x-0 top-24 z-10 text-center">
            <span className="rounded-full bg-black/45 px-5 py-1.5 text-lg font-bold tracking-wide text-[#ffe6a8] backdrop-blur-sm">{banner}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---------- level-up overlay ---------- */}
      <AnimatePresence>
        {phase === "levelup" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-20 grid place-items-center bg-[#07050e]/82 px-6 backdrop-blur-[2px]">
            <div className="w-full max-w-3xl text-center">
              <div className="text-sm font-bold tracking-[0.2em] text-[#8a7fb0]">YOUR LIGHT GROWS</div>
              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {cards.map((c, i) => (
                  <motion.button
                    key={c.id}
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.07 }}
                    onClick={() => pick((i + 1) as 1 | 2 | 3)}
                    className="group flex flex-col rounded-2xl border border-[#ffd27a]/25 bg-gradient-to-b from-[#1a1430] to-[#120d24] p-5 text-left outline-none transition hover:border-[#ffd27a]/70 focus-visible:ring-2 focus-visible:ring-[#ffd27a]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-bold text-[#ffe6a8]">{c.name}</span>
                      <span className="rounded-full bg-[#ffd27a]/15 px-2 py-0.5 text-xs font-bold text-[#ffd27a]">lv {c.level}</span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-[#cdc6e4]">{c.desc}</p>
                    <span className="mt-3 text-xs text-[#6f6590] group-hover:text-[#8a7fb0]">press {i + 1}</span>
                  </motion.button>
                ))}
              </div>
              {canReroll && (
                <button onClick={doReroll} className="mt-5 rounded-full border border-white/15 px-5 py-2 text-sm font-bold text-[#cdc6e4] transition hover:border-white/40">
                  reroll (r) · once per run
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---------- pause overlay ---------- */}
      <AnimatePresence>
        {phase === "paused" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-20 grid place-items-center bg-[#07050e]/70 backdrop-blur-sm">
            <div className="text-center">
              <div className="text-3xl font-bold text-[#ffe6a8]">paused</div>
              <div className="mt-3 flex flex-col gap-2">
                <button onClick={togglePause} className="rounded-full bg-[#d6ee8a] px-8 py-3 font-bold text-[#0a1005] transition hover:brightness-105">resume</button>
                <button onClick={begin} className="rounded-full border border-white/15 px-8 py-3 font-bold text-[#cdc6e4] transition hover:border-white/40">restart</button>
                <button onClick={toggleMute} className="rounded-full border border-white/15 px-8 py-2.5 text-sm text-[#cdc6e4] transition hover:border-white/40">{muted ? "unmute" : "mute"}</button>
              </div>
              <p className="mt-4 text-xs text-[#6f6590]">move WASD · aim + fire mouse · dash space · supernova e</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---------- start / game-over ---------- */}
      <AnimatePresence>
        {(phase === "start" || phase === "over") && (
          <motion.div key={phase} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-20 grid place-items-center overflow-y-auto bg-[#07050e]/78 px-6 py-10 text-center backdrop-blur-sm">
            <div className="max-w-xl">
              {phase === "over" && result && (
                <>
                  <div className="text-sm font-bold tracking-[0.2em] text-[#8a7fb0]">{result.won ? "YOU HELD BACK THE DROWN" : "THE DARK TOOK YOU"}</div>
                  <div className="mt-3 text-6xl font-bold tabular-nums text-[#ffe6a8] drop-shadow-[0_0_24px_rgb(255_210_122/0.5)]">{fmt(result.time)}</div>
                  {result.newBest && <div className="mt-2 text-sm font-bold text-[#d6ee8a]">new best time</div>}
                  <div className="mt-4 flex justify-center gap-6 text-sm text-[#cdc6e4]">
                    <span>{result.fireflies} fireflies</span>
                    <span>level {result.level}</span>
                    {result.beatBoss && <span className="text-[#ffd27a]">boss down</span>}
                  </div>
                </>
              )}
              {phase === "start" && (
                <>
                  <h1 className="text-6xl font-bold tracking-tight text-[#ffe6a8] drop-shadow-[0_0_28px_rgb(255_210_122/0.45)] sm:text-7xl">Lanternfall</h1>
                  <p className="mx-auto mt-4 max-w-md text-[15px] leading-relaxed text-[#cdc6e4]">
                    You are a tiny lantern-creature alone in the dark valley. Move and dash to survive the shadow; your lantern fights for you, but aim and fire to cut deeper. Light the night back up, then outlast <span className="text-[#ffd27a]">the Drown</span>.
                  </p>
                  <div className="mt-5 flex items-center justify-center gap-5 text-sm text-[#9a90bd]">
                    <span>rank <span className="font-bold text-[#ffe6a8]">{rank}</span></span>
                    {meta.bestTime > 0 && <span>best {fmt(meta.bestTime)}</span>}
                    {meta.bossKills > 0 && <span>{meta.bossKills}× boss</span>}
                  </div>

                  {/* relics */}
                  <div className="mt-6">
                    <div className="text-xs font-bold tracking-wide text-[#6f6590]">bring one charm ({meta.jar} fireflies in the jar)</div>
                    <div className="mt-2 flex flex-wrap justify-center gap-2">
                      <RelicChip active={meta.chosenRelic === null} owned onClick={() => setMeta(chooseRelic(metaRef.current, null))} name="none" blurb="a clean run" />
                      {(["dashMastery", "orbitLantern", "extraLife"] as RelicId[]).map((id) => {
                        const owned = meta.relics.includes(id);
                        return (
                          <RelicChip
                            key={id}
                            active={meta.chosenRelic === id}
                            owned={owned}
                            price={owned ? undefined : RELIC_COST[id]}
                            affordable={meta.jar >= RELIC_COST[id]}
                            onClick={() => setMeta(owned ? chooseRelic(metaRef.current, id) : buyRelic(metaRef.current, id))}
                            name={RELIC_LABEL[id].name}
                            blurb={RELIC_LABEL[id].blurb}
                          />
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              <button onClick={begin} className="mt-7 rounded-full bg-[#d6ee8a] px-10 py-3.5 text-lg font-bold text-[#0a1005] shadow-[0_8px_30px_rgb(214_238_138/0.3)] transition hover:brightness-105">
                {phase === "over" ? "play again" : "begin"}
              </button>

              {phase === "start" && (
                <>
                  <p className="mt-4 text-xs leading-relaxed text-[#6f6590]">
                    keyboard: WASD or arrows to move · hold left-click to aim and fire · space to dash · e for supernova · p to pause
                    <br />
                    touch: left thumb moves · right thumb aims and fires · buttons dash and super
                  </p>
                  <p className="mt-2 text-[11px] text-[#564d75]">today&rsquo;s valley · seed {seed.toString(36).slice(0, 6)}</p>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Lantern({ lit }: { lit: boolean }) {
  return (
    <svg width="22" height="26" viewBox="0 0 22 26" style={{ opacity: lit ? 1 : 0.25, filter: lit ? "drop-shadow(0 0 7px #ffd27a)" : "none" }}>
      <rect x="7" y="1" width="8" height="3" rx="1.5" fill="#8a7fb0" />
      <path d="M5 5 h12 l-1.5 15 a3 3 0 0 1 -3 2.5 h-3 a3 3 0 0 1 -3 -2.5 z" fill={lit ? "#2a2440" : "#1a1630"} stroke="#4a4270" strokeWidth="1" />
      <ellipse cx="11" cy="13" rx="4" ry="5.5" fill={lit ? "#ffd27a" : "#2a2440"} />
    </svg>
  );
}

function RelicChip({ active, owned, price, affordable, onClick, name, blurb }: { active: boolean; owned: boolean; price?: number; affordable?: boolean; onClick: () => void; name: string; blurb: string }) {
  const locked = !owned && price !== undefined && !affordable;
  return (
    <button
      onClick={onClick}
      disabled={locked}
      title={blurb}
      className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
        active ? "border-[#ffd27a] bg-[#ffd27a]/12" : locked ? "border-white/8 opacity-45" : "border-white/15 hover:border-white/40"
      }`}
    >
      <div className="font-bold text-[#ffe6a8]">{name}</div>
      <div className="mt-0.5 max-w-[9rem] text-[#9a90bd]">{blurb}</div>
      {!owned && price !== undefined && <div className="mt-1 font-bold text-[#d6ee8a]">{price} fireflies</div>}
    </button>
  );
}
