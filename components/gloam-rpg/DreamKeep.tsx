"use client";

import { useCallback, useMemo, useRef, useState } from "react";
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
  const inFlight = useRef(false);

  const litCount = useMemo(() => Object.values(steady).filter((s) => s !== "shaky").length, [steady]);
  // the lantern brightens with the active memory's steadiness, and swells LIVE as you type — explaining = pushing light
  const activeSteady = active ? steady[active.conceptId] : "shaky";
  const brightness = Math.min(1, GLOW[activeSteady] + (phase === "teaching" ? Math.min(0.32, input.length / 130) : 0));

  const pick = useCallback(
    async (m: Memory) => {
      if (inFlight.current) return;
      inFlight.current = true;
      setActive(m);
      setReply(null);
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
        if (!muted) resolve();
        void fetch("/api/dream/steady", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ concept: active.concept, steadiness: newLevel }) }).catch(() => {});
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
  }, [active, input, crooked, refinesLeft, muted, turn, steady]);

  const backToShelf = useCallback(() => {
    setPhase("shelf");
    setActive(null);
    setReply(null);
    setCrooked("");
    setEmotion("neutral");
  }, []);

  return (
    <div data-age-style="senior" style={BODY} className="relative flex h-dvh w-full flex-col overflow-hidden bg-[#070611] text-[#ece7f5] select-none">
      <img src="/art/senior/longdream/dream-bg.webp" alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.6]" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/75" />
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
      <div className="relative z-10 mx-auto flex w-full max-w-[720px] flex-1 flex-col items-center justify-center gap-4 px-6">
        <AnimatePresence mode="wait">
          {phase === "teaching" && crooked && (
            <motion.div
              key="crooked"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              style={VOICE}
              className="max-w-[46ch] rounded-2xl border border-[rgba(180,150,235,0.25)] bg-[rgb(18_12_34/0.78)] px-4 py-2.5 text-center text-[16px] leading-snug text-[#d9cff2] backdrop-blur-sm"
            >
              {crooked}
            </motion.div>
          )}
          {phase === "reacting" && reply && (
            <motion.div
              key="reply"
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 380, damping: 22 }}
              style={VOICE}
              className="max-w-[46ch] rounded-2xl bg-[rgb(13_18_15/0.9)] px-4 py-2.5 text-center text-[16px] leading-snug text-[#ece7f5] backdrop-blur-sm"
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

        <motion.div animate={reduced ? undefined : { y: [0, -5, 0] }} transition={reduced ? undefined : { duration: 3.6, repeat: Infinity, ease: "easeInOut" }}>
          <motion.div
            animate={{ filter: `drop-shadow(0 0 ${18 + brightness * 34}px rgba(244,183,64,${0.25 + brightness * 0.6}))` }}
            transition={{ type: "spring", stiffness: 120, damping: 18 }}
          >
            <GloamSprite height={150} emotion={emotion} />
          </motion.div>
        </motion.div>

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

        {phase === "reacting" && (
          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            onClick={backToShelf}
            className="rounded-full px-6 py-2.5 text-[15px] font-semibold text-[#20160a] transition-transform hover:scale-[1.03]"
            style={{ background: "#f4b740" }}
          >
            {activeSteady === "rooted" ? "it's rooted now" : "another memory"}
          </motion.button>
        )}
        {err && <p className="text-[13px] text-[#e7b4b4]">{err}</p>}
      </div>

      {/* the memory shelf — your taught ideas, glowing by how steady they are */}
      <div className="relative z-10 mx-auto w-full max-w-[920px] px-6 pb-6 pt-2">
        <p className="mb-2 text-center text-[12px] text-[#8a7fb8]">{phase === "shelf" ? "pick a memory to steady" : "the memories you're raising"}</p>
        <div className="flex flex-wrap items-end justify-center gap-2.5">
          {memories.map((m) => {
            const s = steady[m.conceptId];
            const g = GLOW[s];
            const isActive = active?.conceptId === m.conceptId;
            return (
              <button
                key={m.conceptId}
                type="button"
                disabled={phase !== "shelf"}
                onClick={() => pick(m)}
                className="group relative rounded-2xl border px-3 py-2 text-left transition-all disabled:cursor-default"
                style={{
                  borderColor: isActive ? "rgba(244,183,64,0.7)" : `rgba(180,150,235,${0.18 + g * 0.3})`,
                  background: `linear-gradient(160deg, rgba(244,183,64,${g * 0.14}), rgb(12 10 26 / 0.5))`,
                  boxShadow: `0 0 ${6 + g * 20}px rgba(244,183,64,${g * 0.5})`,
                }}
              >
                <span className="mb-0.5 block text-[8px] uppercase tracking-[0.15em]" style={{ color: `rgba(244,183,64,${0.4 + g * 0.6})` }}>
                  {s}
                </span>
                <span style={DISPLAY} className="block max-w-[16ch] truncate text-[13px] font-semibold text-[#ece7f5]">
                  {m.concept}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 text-center">
          <Link href="/me" className="text-[13px] text-[#8a7fb8] underline-offset-4 hover:text-[#ece7f5] hover:underline">
            ← back
          </Link>
        </div>
      </div>
    </div>
  );
}
