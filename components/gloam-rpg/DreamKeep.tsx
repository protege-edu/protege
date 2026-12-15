"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ding, resolve, miss, setMuted as setSfxMuted } from "@/components/codex/sound";
import { GloamSprite, type GloamEmotion } from "@/components/world/GloamSprite";

// The Dreamkeep: you RAISE Gloam by teaching. It dreams the ideas you taught it — crooked, a little wrong — and the
// only move is to explain the real idea in your OWN words. The real AI reacts to what YOU said and the memory firms up.
// Delete Gloam and the teaching and the screen is blank: the ideas are your learning, the move is your sentence.

type Steadiness = "shaky" | "steady" | "deep" | "rooted";
const LADDER: Steadiness[] = ["shaky", "steady", "deep", "rooted"];
const GLOW: Record<Steadiness, number> = { shaky: 0.14, steady: 0.4, deep: 0.68, rooted: 1 };
// steadiness reads as a RARITY, so raising a memory feels like pulling a legendary — common → legendary (gold, ornate)
const RARITY: Record<Steadiness, { name: string; ring: string; glow: string; tint: string; width: number }> = {
  shaky: { name: "common", ring: "rgba(150,160,185,0.55)", glow: "rgba(150,160,185,0.22)", tint: "rgba(44,48,66,0.55)", width: 2 },
  steady: { name: "uncommon", ring: "rgba(120,205,225,0.82)", glow: "rgba(120,205,225,0.5)", tint: "rgba(24,58,68,0.52)", width: 2 },
  deep: { name: "rare", ring: "rgba(188,142,246,0.9)", glow: "rgba(188,142,246,0.6)", tint: "rgba(52,34,86,0.55)", width: 2.5 },
  rooted: { name: "legendary", ring: "rgba(248,205,105,1)", glow: "rgba(244,183,64,0.9)", tint: "rgba(74,54,18,0.5)", width: 3 },
};
const next = (s: Steadiness): Steadiness => LADDER[Math.min(LADDER.length - 1, LADDER.indexOf(s) + 1)];

export interface Memory {
  conceptId: string;
  concept: string;
  seed: number;
  steadiness?: Steadiness;
}
type Phase = "shelf" | "dreaming" | "teaching" | "thinking" | "reacting";
interface TurnReq {
  mode: "dream" | "teach";
  concept: string;
  gloamSaid?: string;
  message?: string;
}

const MOTES = Array.from({ length: 12 }, (_, i) => ({ left: (i * 61) % 100, delay: (i % 6) * 1.1, dur: 8 + (i % 4), size: 2 + (i % 3) }));
// a radial spray of light that bursts from Gloam when a memory firms up — the juice
const BURST = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2;
  return { x: Math.cos(a) * (70 + (i % 4) * 26), y: Math.sin(a) * (70 + (i % 4) * 26), s: 4 + (i % 3) * 2 };
});
const BODY = { fontFamily: "var(--font-atkinson)" } as const;
const DISPLAY = { fontFamily: "var(--font-title)" } as const;
const VOICE = { fontFamily: "var(--font-voice)" } as const;

async function realTurn(req: TurnReq) {
  const r = await fetch("/api/dream/turn", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(req) });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

/** Split a reply so the echoed phrase can be underlined in place ("the thing that got through"). */
function underlineEcho(reply: string, echo: string): Array<{ t: string; hit: boolean }> {
  if (!echo) return [{ t: reply, hit: false }];
  const i = reply.toLowerCase().indexOf(echo.toLowerCase());
  if (i < 0) return [{ t: reply, hit: false }];
  return [
    { t: reply.slice(0, i), hit: false },
    { t: reply.slice(i, i + echo.length), hit: true },
    { t: reply.slice(i + echo.length), hit: false },
  ].filter((p) => p.t);
}

export function DreamKeep({ memories, turn = realTurn }: { memories: Memory[]; turn?: (req: TurnReq) => Promise<Record<string, unknown>> }) {
  const reduced = useReducedMotion();
  const [steady, setSteady] = useState<Record<string, Steadiness>>(() => Object.fromEntries(memories.map((m) => [m.conceptId, m.steadiness ?? "shaky"])));
  const [phase, setPhase] = useState<Phase>("shelf");
  const [active, setActive] = useState<Memory | null>(null);
  const [crooked, setCrooked] = useState("");
  const [input, setInput] = useState("");
  const [reply, setReply] = useState<{ text: string; echo: string } | null>(null);
  const [emotion, setEmotion] = useState<GloamEmotion>("neutral");
  const [refinesLeft, setRefinesLeft] = useState(3);
  const [muted, setMuted] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // Gloam shrinks on short screens so the shelf below never gets pushed off (set after mount: no hydration mismatch)
  const [gloamH, setGloamH] = useState(150);
  const [recall, setRecall] = useState<string | null>(null); // Gloam brings up an older memory it already holds — the moat
  const [finale, setFinale] = useState<string | null>(null); // a memory just ROOTED → the cinematic
  const [burstKey, setBurstKey] = useState(0); // bumps on every firm-up → a light-burst + flare around Gloam
  const [levelUp, setLevelUp] = useState<{ id: number; name: string; color: string } | null>(null); // the rarity-up payoff
  const levelId = useRef(0);
  const inFlight = useRef(false);
  const turnN = useRef(0);

  useEffect(() => {
    const update = () => setGloamH(window.innerHeight < 600 ? 112 : window.innerHeight < 720 ? 138 : 168);
    const id = window.requestAnimationFrame(update); // in a callback, not the effect body (lint-safe + no SSR mismatch)
    window.addEventListener("resize", update);
    return () => {
      window.cancelAnimationFrame(id);
      window.removeEventListener("resize", update);
    };
  }, []);

  const litCount = useMemo(() => Object.values(steady).filter((s) => s !== "shaky").length, [steady]);
  // how lit the whole dream is — the average brightness of EVERY memory you've raised (0..1). The valley and Gloam
  // respond to this, so raising your collection visibly turns the dark dream into a glowing dawn. "Raise your Gloam."
  const lightLevel = useMemo(() => {
    const vals = Object.values(steady);
    return vals.length ? vals.reduce((n, s) => n + GLOW[s], 0) / vals.length : 0;
  }, [steady]);
  // the lantern brightens with the active memory's steadiness, and swells LIVE as you type — explaining = pushing light
  const activeSteady = active ? steady[active.conceptId] : "shaky";
  const brightness = Math.min(1, GLOW[activeSteady] + (phase === "teaching" ? Math.min(0.32, input.length / 130) : 0));

  const pick = useCallback(
    async (m: Memory) => {
      if (inFlight.current) return;
      inFlight.current = true;
      setActive(m);
      setReply(null);
      setRecall(null);
      setLevelUp(null);
      setInput("");
      setRefinesLeft(3);
      setErr(null);
      setPhase("dreaming");
      setEmotion("smug");
      try {
        const d = await turn({ mode: "dream", concept: m.concept });
        setCrooked(String(d.gloamSaid ?? "i definitely know this one. probably."));
        setEmotion((d.emotion as GloamEmotion) ?? "smug");
        setPhase("teaching");
      } catch {
        setErr("gloam's a bit too sleepy right now. try again in a moment.");
        setPhase("shelf");
        setActive(null);
      } finally {
        inFlight.current = false;
      }
    },
    [turn],
  );

  const submit = useCallback(async () => {
    if (inFlight.current || !active || input.trim().length < 2) return;
    inFlight.current = true;
    const message = input.trim();
    setPhase("thinking");
    setEmotion("neutral");
    try {
      const r = await turn({ mode: "teach", concept: active.concept, gloamSaid: crooked, message });
      const outcome = String(r.outcome ?? "holding");
      const echo = String(r.echo ?? "");
      setReply({ text: String(r.reply ?? "..."), echo });
      setEmotion((r.emotion as GloamEmotion) ?? "neutral");
      if (echo && !muted) ding(2);
      const left = refinesLeft - 1;
      setRefinesLeft(left);
      if (outcome === "settled" || left <= 0) {
        // the memory firms up a step, a lamp lights, Gloam gets brighter — and it PERSISTS (you're raising it)
        const newLevel = next(steady[active.conceptId]);
        setSteady((s) => ({ ...s, [active.conceptId]: newLevel }));
        setEmotion("eureka");
        setBurstKey((k) => k + 1); // JUICE: light bursts from Gloam
        levelId.current += 1;
        setLevelUp({ id: levelId.current, name: RARITY[newLevel].name, color: RARITY[newLevel].ring }); // the rarity-up banner
        if (!muted) resolve();
        void fetch("/api/dream/steady", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ concept: active.concept, steadiness: newLevel }) }).catch(() => {});
        // the moat: now and then Gloam recalls ANOTHER idea it already holds deep, by name
        turnN.current += 1;
        const held = memories.filter((m) => m.conceptId !== active.conceptId && (steady[m.conceptId] === "deep" || steady[m.conceptId] === "rooted"));
        setRecall(held.length && turnN.current % 2 === 0 ? held[turnN.current % held.length].concept : null);
        if (newLevel === "rooted") setFinale(active.concept); // a memory just rooted → the cinematic
        setPhase("reacting");
      } else {
        if (outcome === "holding" && !muted) miss();
        setInput("");
        setPhase("teaching");
      }
    } catch {
      setErr("gloam drifted off mid-thought. say it again in a moment.");
      setPhase("teaching");
    } finally {
      inFlight.current = false;
    }
  }, [active, input, crooked, refinesLeft, muted, turn, steady, memories]);

  const backToShelf = useCallback(() => {
    setPhase("shelf");
    setActive(null);
    setReply(null);
    setRecall(null);
    setFinale(null);
    setLevelUp(null);
    setCrooked("");
    setEmotion("neutral");
  }, []);

  return (
    <div data-age-style="senior" style={BODY} className="relative flex h-dvh w-full flex-col overflow-hidden bg-[#070611] text-[#ece7f5] select-none">
      {/* the valley RESPONDS to how much you've raised: dark empty dream → a glowing golden dawn as memories light up */}
      <motion.img
        src="/art/senior/longdream/dream-bg.webp"
        alt=""
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        animate={{ opacity: 0.5 + lightLevel * 0.42, filter: `brightness(${0.85 + lightLevel * 0.5}) saturate(${0.9 + lightLevel * 0.35})` }}
        transition={{ type: "spring", stiffness: 55, damping: 20 }}
      />
      <motion.div
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/75"
        animate={{ opacity: 1 - lightLevel * 0.55 }}
        transition={{ type: "spring", stiffness: 55, damping: 20 }}
      />
      {/* the dawn your teaching brings in — a warm glow spreading from the horizon the more you've lit */}
      <motion.div
        className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(120% 72% at 50% 74%, rgba(255,216,142,0.6), rgba(244,183,64,0.2) 40%, transparent 68%)" }}
        animate={{ opacity: lightLevel }}
        transition={{ type: "spring", stiffness: 55, damping: 20 }}
      />
      <div className="pointer-events-none absolute inset-0 z-[1] overflow-hidden">
        {MOTES.map((m, i) => (
          <motion.span
            key={i}
            className="absolute bottom-[-12px] rounded-full bg-[var(--color-lantern)]"
            style={{ left: `${m.left}%`, width: m.size, height: m.size, boxShadow: "0 0 8px rgba(244,183,64,0.8)", opacity: 0 }}
            animate={reduced ? { opacity: 0 } : { y: [0, -820], opacity: [0, 0.5, 0] }}
            transition={reduced ? { duration: 0 } : { duration: m.dur, delay: m.delay, repeat: Infinity, ease: "linear" }}
          />
        ))}
      </div>

      {/* header */}
      <div className="relative z-10 mx-auto flex w-full max-w-[920px] items-center justify-between px-6 pt-5">
        <span style={DISPLAY} className="text-[20px] font-semibold">the long dream</span>
        <div className="flex items-center gap-4 text-[13px] text-[#b3a9d4]">
          <span>
            {litCount}/{memories.length} memories lit
          </span>
          <button
            type="button"
            onClick={() => { const n = !muted; setMuted(n); setSfxMuted(n); }}
            aria-label={muted ? "turn sound on" : "mute sound"}
            className="grid place-items-center text-[#8a7fb8] transition-colors hover:text-[#ece7f5]"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 6 H5 L8.5 3 V13 L5 10 H3 Z" fill="currentColor" stroke="none" />
              {muted ? <path d="M11.5 6 L14 10 M14 6 L11.5 10" /> : <path d="M11 5.4 A3.4 3.4 0 0 1 11 10.6" />}
            </svg>
          </button>
        </div>
      </div>

      {/* Gloam + its dream */}
      <div className="relative z-10 mx-auto flex w-full min-h-0 max-w-[720px] flex-1 flex-col items-center justify-center gap-3 px-6">
        <AnimatePresence mode="wait">
          {phase === "teaching" && crooked && !reply && (
            <motion.div
              key="crooked"
              initial={{ opacity: 0, y: 16, scale: 0.82, rotate: -1.5 }}
              animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 420, damping: 17 }}
              style={VOICE}
              className="max-w-[44ch] rounded-[22px] border-2 border-[rgba(188,158,240,0.4)] bg-[rgb(20_13_38/0.88)] px-5 py-3 text-center text-[19px] font-medium leading-snug text-[#e6ddf8] shadow-[0_10px_34px_rgba(120,90,200,0.4)] backdrop-blur-sm"
            >
              {crooked}
            </motion.div>
          )}
          {(phase === "teaching" || phase === "reacting") && reply && !finale && (
            <motion.div
              key={`reply-${reply.text.slice(0, 24)}`}
              initial={{ opacity: 0, y: 14, scale: 0.82 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 440, damping: 16 }}
              style={VOICE}
              className="max-w-[44ch] rounded-[22px] border-2 border-[rgba(244,183,64,0.3)] bg-[rgb(14_19_16/0.92)] px-5 py-3 text-center text-[18px] font-medium leading-snug text-[#f4ecff] shadow-[0_10px_34px_rgba(244,183,64,0.22)] backdrop-blur-sm"
            >
              {underlineEcho(reply.text, reply.echo).map((p, k) =>
                p.hit ? (
                  <span key={k} className="underline decoration-[var(--color-lantern)] decoration-2 underline-offset-4">
                    {p.t}
                  </span>
                ) : (
                  <span key={k}>{p.t}</span>
                ),
              )}
            </motion.div>
          )}
          {phase === "thinking" && (
            <motion.div key="think" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={VOICE} className="text-[15px] text-[#8a7fb8]">
              mm... let me think about that
            </motion.div>
          )}
        </AnimatePresence>

        <div className="relative">
          {/* JUICE: light rays + a shockwave ring burst from Gloam when a memory firms up */}
          {burstKey > 0 && !reduced && (
            <div key={burstKey} className="pointer-events-none absolute left-1/2 top-[46%] z-10">
              {BURST.map((p, k) => (
                <motion.span
                  key={k}
                  className="absolute rounded-full"
                  style={{ width: p.s, height: p.s, marginLeft: -p.s / 2, marginTop: -p.s / 2, background: "rgba(255,226,156,0.95)", boxShadow: "0 0 12px rgba(244,183,64,0.95)" }}
                  initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                  animate={{ x: p.x, y: p.y, opacity: 0, scale: 0.3 }}
                  transition={{ duration: 0.72, ease: "easeOut" }}
                />
              ))}
              <motion.span
                className="absolute rounded-full border-[3px] border-[var(--color-lantern)]"
                initial={{ width: 24, height: 24, marginLeft: -12, marginTop: -12, opacity: 0.95 }}
                animate={{ width: 360, height: 360, marginLeft: -180, marginTop: -180, opacity: 0 }}
                transition={{ duration: 0.65, ease: "easeOut" }}
              />
            </div>
          )}
          <motion.div animate={reduced ? undefined : { y: [0, -6, 0] }} transition={reduced ? undefined : { duration: 3.4, repeat: Infinity, ease: "easeInOut" }}>
            <motion.div
              key={`punch-${burstKey}`}
              initial={burstKey > 0 && !reduced ? { scale: 1.22 } : false}
              animate={{ scale: 1, filter: `drop-shadow(0 0 ${22 + brightness * 46}px rgba(244,183,64,${0.3 + brightness * 0.65}))` }}
              transition={{ type: "spring", stiffness: 240, damping: 12 }}
            >
              <GloamSprite height={gloamH} emotion={emotion} />
            </motion.div>
          </motion.div>
        </div>

        {phase === "teaching" && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex w-full max-w-[460px] flex-col items-center gap-2">
            <div className="flex w-full items-center gap-2">
              <input
                autoFocus
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
                maxLength={600}
                placeholder="tell it what's really going on, in your own words"
                className="flex-1 rounded-full border border-[rgba(180,150,235,0.3)] bg-[rgb(10_7_22/0.7)] px-4 py-2.5 text-[15px] text-[#ece7f5] outline-none placeholder:text-[#6f669a] focus:border-[var(--color-lantern)]/60"
              />
              <button
                type="button"
                onClick={submit}
                disabled={input.trim().length < 2}
                className="rounded-full px-5 py-2.5 text-[15px] font-semibold text-[#20160a] transition-transform enabled:hover:scale-[1.03] disabled:opacity-40"
                style={{ background: "#f4b740" }}
              >
                teach
              </button>
            </div>
            {refinesLeft < 3 && <p className="text-[12px] text-[#8a7fb8]">it&apos;s getting there — say the part it&apos;s still missing</p>}
          </motion.div>
        )}

        {phase === "reacting" && !finale && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center gap-3">
            {/* the moat: Gloam recalls an older idea it already holds, by name */}
            {recall && (
              <p style={VOICE} className="max-w-[40ch] text-center text-[14px] text-[#b3a9d4]">
                …that reminds me — the <span className="text-[var(--color-lantern)]">{recall}</span> one you taught me. still got it. steady as anything.
              </p>
            )}
            <button
              type="button"
              onClick={backToShelf}
              className="rounded-full px-6 py-2.5 text-[15px] font-semibold text-[#20160a] transition-transform hover:scale-[1.03]"
              style={{ background: "#f4b740" }}
            >
              {activeSteady === "rooted" ? "it's rooted now" : "another memory"}
            </button>
          </motion.div>
        )}
        {err && <p className="text-[13px] text-[#e7b4b4]">{err}</p>}
      </div>

      {/* the memory shelf — a FIXED-HEIGHT horizontal strip pinned at the bottom: it scrolls sideways, so no matter
          how many ideas you've taught or how short the screen, nothing ever gets cropped off below the fold. */}
      <div className="relative z-10 w-full shrink-0 pt-1 pb-2">
        {memories.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-2 text-center">
            <p style={VOICE} className="max-w-[42ch] text-[16px] text-[#d9cff2]">
              i haven&apos;t learned anything from you yet. teach me an idea first — then i&apos;ll start dreaming about it.
            </p>
            <Link href="/me" className="rounded-full px-6 py-2.5 text-[15px] font-semibold text-[#20160a] transition-transform hover:scale-[1.03]" style={{ background: "#f4b740" }}>
              go teach me something
            </Link>
          </div>
        ) : (
          <>
        <p className="mb-1.5 text-center text-[12px] text-[#8a7fb8]">{phase === "shelf" ? `pick a memory to steady · ${memories.length}` : "the memories you're raising"}</p>
        <div className="w-full overflow-x-auto overflow-y-hidden pb-2 [scrollbar-color:rgba(244,183,64,0.45)_transparent] [scrollbar-width:thin]">
        <div className="mx-auto flex w-fit items-end gap-2.5 px-6">
          {memories.map((m) => {
            const s = steady[m.conceptId];
            const g = GLOW[s];
            const r = RARITY[s];
            const isActive = active?.conceptId === m.conceptId;
            return (
              <motion.button
                key={m.conceptId}
                type="button"
                disabled={phase !== "shelf"}
                onClick={() => pick(m)}
                whileHover={phase === "shelf" ? { y: -6, scale: 1.07 } : undefined}
                whileTap={phase === "shelf" ? { scale: 0.97 } : undefined}
                animate={{ y: isActive ? -6 : 0 }}
                transition={{ type: "spring", stiffness: 420, damping: 22 }}
                className="group relative flex w-[112px] shrink-0 flex-col items-center overflow-hidden rounded-[18px] px-2 pt-3 pb-2.5 text-center disabled:cursor-default"
                style={{
                  border: `${r.width}px solid ${isActive ? "rgba(244,183,64,0.95)" : r.ring}`,
                  background: `linear-gradient(160deg, ${r.tint}, rgb(10 8 20 / 0.85))`,
                  boxShadow: `0 6px 18px rgb(0 0 0 / 0.45), 0 0 ${10 + g * 32}px ${r.glow}${s === "rooted" ? ", inset 0 0 18px rgba(244,183,64,0.3)" : ""}`,
                }}
              >
                {/* legendary memories catch a slow moving sheen */}
                {s === "rooted" && !reduced && (
                  <motion.span
                    className="pointer-events-none absolute inset-0"
                    style={{ background: "linear-gradient(115deg, transparent 38%, rgba(255,236,172,0.4) 50%, transparent 62%)" }}
                    animate={{ x: ["-130%", "130%"] }}
                    transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut", repeatDelay: 1.6 }}
                  />
                )}
                {/* the memory as a painted lantern — dim when common, a full warm glow when legendary */}
                <img
                  src="/art/senior/longdream/lamp.webp"
                  alt=""
                  className="pointer-events-none relative h-[58px] w-auto object-contain"
                  style={{ filter: `brightness(${0.42 + g * 0.72}) saturate(${0.3 + g * 0.8}) drop-shadow(0 0 ${g * 14}px rgba(244,183,64,${g * 0.95}))`, opacity: 0.5 + g * 0.5 }}
                />
                <span className="relative mt-1 block text-[8px] font-bold uppercase tracking-[0.2em]" style={{ color: r.ring }}>
                  {r.name}
                </span>
                <span style={DISPLAY} className="relative block max-w-[13ch] truncate text-[13px] font-semibold text-[#f4ecff]">
                  {m.concept}
                </span>
              </motion.button>
            );
          })}
        </div>
        </div>
          </>
        )}
        <div className="mt-1.5 text-center">
          <Link href="/me" className="text-[13px] text-[#8a7fb8] underline-offset-4 hover:text-[#ece7f5] hover:underline">
            ← back
          </Link>
        </div>
      </div>

      {/* the payoff: every time you steady a memory a tier, its new RARITY slams in with a flare of its own colour */}
      {levelUp && !finale && (
        <div key={levelUp.id} className="pointer-events-none absolute inset-0 z-30 flex items-start justify-center pt-[11dvh]">
          {!reduced && (
            <motion.div
              className="absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 0.5, 0] }}
              transition={{ duration: 0.9, ease: "easeOut" }}
              style={{ background: `radial-gradient(60% 45% at 50% 42%, ${levelUp.color}, transparent 65%)` }}
            />
          )}
          <motion.div
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.5, y: 26 }}
            animate={reduced ? { opacity: [0, 1, 1, 0] } : { opacity: [0, 1, 1, 0], scale: [0.5, 1.22, 1.12, 1.05], y: [26, -6, -10, -44] }}
            transition={{ duration: 1.6, times: [0, 0.2, 0.7, 1], ease: "easeOut" }}
            className="relative text-center"
            style={DISPLAY}
          >
            <div className="text-[12px] font-bold uppercase tracking-[0.36em] text-[#ece7f5]/70">steadied</div>
            <div className="text-[48px] font-bold uppercase tracking-wide" style={{ color: levelUp.color, textShadow: `0 0 34px ${levelUp.color}, 0 2px 0 rgba(0,0,0,0.3)` }}>
              {levelUp.name}
            </div>
          </motion.div>
        </div>
      )}

      {/* the finale: a memory ROOTED — the whole dream floods with light. tap to go on. */}
      <AnimatePresence>
        {finale && (
          <motion.button
            type="button"
            onClick={() => setFinale(null)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 px-6 text-center"
          >
            <motion.div
              className="pointer-events-none absolute inset-0"
              initial={{ opacity: 0 }}
              animate={reduced ? { opacity: 0.6 } : { opacity: [0, 0.95, 0.72] }}
              transition={{ duration: 1.1, ease: "easeOut" }}
              style={{ background: "radial-gradient(60% 55% at 50% 52%, rgba(255,240,200,0.95), rgba(244,183,64,0.35) 45%, rgba(7,6,17,0.9) 80%)" }}
            />
            {!reduced && (
              <motion.span
                className="pointer-events-none absolute left-1/2 top-1/2 rounded-full border-2 border-[var(--color-lantern)]"
                initial={{ width: 30, height: 30, x: "-50%", y: "-50%", opacity: 0.9 }}
                animate={{ width: 1400, height: 1400, opacity: 0 }}
                transition={{ duration: 1.2, ease: "easeOut" }}
              />
            )}
            <motion.div
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.7, y: 20 }}
              animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 240, damping: 16, delay: 0.25 }}
              className="relative"
            >
              <div style={DISPLAY} className="text-[13px] uppercase tracking-[0.34em] text-[#8a6a20]">rooted</div>
              <div style={DISPLAY} className="text-[40px] font-semibold text-[#3a2a08] [text-shadow:0_0_30px_rgba(255,240,200,0.9)]">{finale}</div>
              <div style={VOICE} className="mt-2 text-[16px] text-[#5a4410]">this one&apos;s mine forever now. because of you.</div>
              <div className="mt-5 text-[13px] text-[#8a6a20]">tap to go on</div>
            </motion.div>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
