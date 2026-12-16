"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { GloamSprite, type GloamEmotion } from "@/components/world/GloamSprite";
import { InkButton } from "@/components/ui/InkButton";
import { FilmGrain } from "@/components/ui/FilmGrain";
import { connect as sfxConnect, flare, miss, resolve, setMuted, strike } from "@/components/codex/sound";

/**
 * VESPER — the dark comes for Gloam in its sleep, and the only things that can break a nightmare are the ideas
 * YOU taught it. Each night the dark conjures a surreal threat WOVEN from your deck of taught ideas; you survive
 * by WIELDING them — choosing which ideas fit and saying, in your own words, how they connect to break it.
 * Every element is load-bearing: the deck IS your learning, the nightmare is MADE of it, and a well-wielded idea
 * grows permanently brighter. Un-clonable by construction. Uses the REAL Gloam + the real design system.
 * (Replaces the old Dreamkeep entirely. AI lives in POST /api/dream/turn; this never imports lib/ai/*.)
 */

export interface Idea {
  conceptId: string;
  concept: string;
  seed: number;
  steadiness?: "shaky" | "steady" | "deep" | "rooted";
}

type Menace = "creeping" | "looming" | "ravenous";
interface Conjured {
  threat: string;
  woven: string[];
  rule: string;
  menace: Menace;
}
type Outcome = "banished" | "weakened" | "holds";
interface Wielded {
  outcome: Outcome;
  reply: string;
  echo: string;
  aftermath: string;
  emotion: "rattled" | "bracing" | "fierce" | "eureka" | "smug";
}

const NIGHT_LENGTH = 3;
const TIERS = ["shaky", "steady", "deep", "rooted"] as const;
function tierUp(s: Idea["steadiness"]): NonNullable<Idea["steadiness"]> {
  const i = s ? TIERS.indexOf(s) : -1;
  return TIERS[Math.min(TIERS.length - 1, i + 1)];
}
// how brightly an idea burns = how well it's understood (ember → steady lantern flame). Gold ONLY ever means this.
const TIER_FLAME: Record<NonNullable<Idea["steadiness"]>, string> = {
  shaky: "#c8682a",
  steady: "#e8923a",
  deep: "#f0a63e",
  rooted: "#f4b740",
};

// each menace is a different luminous dread — a hot heart and a glowing haze, blended to ADD light to the night
const MENACE: Record<Menace, { glow: string; hot: string; wash: string; seed: number }> = {
  creeping: { glow: "#5a78f5", hot: "#9db6ff", wash: "rgb(42 62 150 / 0.46)", seed: 7 },
  looming: { glow: "#a35cf5", hot: "#c99bff", wash: "rgb(74 34 140 / 0.48)", seed: 14 },
  ravenous: { glow: "#ff6a34", hot: "#ffab5a", wash: "rgb(150 52 26 / 0.48)", seed: 21 },
};

async function turn(body: unknown): Promise<Record<string, unknown>> {
  const r = await fetch("/api/dream/turn", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

type Phase = "intro" | "conjuring" | "threat" | "striking" | "aftermath" | "dawn";

export function Vesper({ deck: initialDeck }: { deck: Idea[] }) {
  const reduced = useReducedMotion();
  const [deck, setDeck] = useState(initialDeck);
  const [phase, setPhase] = useState<Phase>("intro");
  const [muted, setMutedState] = useState(false);
  const [cur, setCur] = useState<Conjured | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [reasoning, setReasoning] = useState("");
  const [result, setResult] = useState<Wielded | null>(null);
  const [banished, setBanished] = useState(0);
  const [spent, setSpent] = useState<string[]>([]);
  const [eurekaTick, setEurekaTick] = useState(0);
  const [err, setErr] = useState("");

  const toggleMute = useCallback(() => {
    setMutedState((m) => {
      setMuted(!m);
      return !m;
    });
  }, []);

  const wovenSet = useMemo(() => new Set((cur?.woven ?? []).map((w) => w.toLowerCase())), [cur]);
  const byId = useMemo(() => new Map(deck.map((d) => [d.conceptId, d])), [deck]);

  const conjure = useCallback(
    async (nextSpent: string[]) => {
      setPhase("conjuring");
      setErr("");
      setResult(null);
      setPicked([]);
      setReasoning("");
      try {
        const data = (await turn({ mode: "conjure", ideas: deck.map((d) => d.concept), spent: nextSpent })) as unknown as Conjured;
        setCur(data);
        setSpent([...nextSpent, ...data.woven]);
        setPhase("threat");
        if (!reduced) flare();
      } catch {
        setErr("the dark wouldn't gather. try once more?");
        setPhase("intro");
      }
    },
    [deck, reduced],
  );

  const pick = useCallback(
    (id: string) => {
      setPicked((p) => {
        if (p.includes(id)) return p.filter((x) => x !== id);
        if (p.length >= 3) return p;
        const next = [...p, id];
        if (!reduced) (next.length >= 2 ? sfxConnect : () => undefined)();
        return next;
      });
    },
    [reduced],
  );

  const wield = useCallback(async () => {
    if (!cur || !picked.length || !reasoning.trim()) return;
    setPhase("striking");
    setErr("");
    if (!reduced) strike();
    try {
      const deployed = picked.map((id) => byId.get(id)?.concept ?? "").filter(Boolean);
      const data = (await turn({ mode: "wield", threat: cur.threat, rule: cur.rule, deployed, reasoning: reasoning.trim() })) as unknown as Wielded;
      setResult(data);
      setPhase("aftermath");
      if (!reduced) {
        if (data.outcome === "banished") {
          resolve();
          setEurekaTick((t) => t + 1);
        } else miss();
      }
      if (data.outcome === "banished") {
        // a well-wielded idea burns permanently brighter — the deck visibly grows (the pride engine, earned)
        for (const id of picked) {
          const idea = byId.get(id);
          if (!idea) continue;
          const next = tierUp(idea.steadiness);
          setDeck((d) => d.map((x) => (x.conceptId === id ? { ...x, steadiness: next } : x)));
          void fetch("/api/dream/steady", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ concept: idea.concept, steadiness: next }) }).catch(() => undefined);
        }
      }
    } catch {
      setErr("that didn't reach the dark. try again?");
      setPhase("threat");
    }
  }, [cur, picked, reasoning, byId, reduced]);

  const afterBanish = useCallback(() => {
    const n = banished + 1;
    setBanished(n);
    if (n >= NIGHT_LENGTH) setPhase("dawn");
    else void conjure(spent);
  }, [banished, spent, conjure]);

  const retry = useCallback((keepPicks: boolean) => {
    setResult(null);
    if (!keepPicks) setPicked([]);
    setReasoning("");
    setPhase("threat");
  }, []);

  if (!deck.length) return <EmptyDeck />;

  const menace = cur?.menace ?? "creeping";
  const dark = phase !== "intro" && phase !== "dawn";
  const emotion = emotionOf(phase, result);
  const won = phase === "aftermath" && result?.outcome === "banished";
  // the lantern = Gloam's safety and your progress: it dims in the dark, grows as you clear the night, blazes on a win
  const brightness = phase === "dawn" ? 1 : result?.outcome === "banished" && phase === "aftermath" ? 1 : dark ? 0.16 + banished * 0.12 : 0.34;

  return (
    <main data-age-style="senior" className="relative flex h-dvh flex-col overflow-hidden bg-[var(--color-soot)] text-[var(--color-mist)] [font-family:var(--font-atkinson)]">
      {/* the painted dreamscape, drowned in night; the menace tints the whole dream */}
      <div aria-hidden className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url(/art/senior/longdream/dream-bg.webp)", opacity: dark ? 0.3 : 0.66, filter: dark ? "brightness(0.42) saturate(0.7)" : "none", transition: "opacity 1.2s, filter 1.2s" }} />
      <motion.div aria-hidden className="absolute inset-0" animate={{ background: dark ? `radial-gradient(130% 92% at 50% 6%, ${MENACE[menace].wash}, transparent 62%)` : "transparent" }} transition={{ duration: 1 }} />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(130%_110%_at_50%_122%,transparent_40%,rgb(6_10_8/0.9))]" />

      {/* top bar */}
      <header className="relative z-20 flex items-center justify-between px-5 py-3 text-sm">
        <Link href="/me" className="rounded-full px-3 py-1.5 text-[var(--color-lichen)] transition hover:text-[var(--color-mist)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--t-focus)]">
          ← back to the valley
        </Link>
        <div className="flex items-center gap-4">
          {dark && <NightDots total={NIGHT_LENGTH} done={banished} />}
          <button onClick={toggleMute} aria-pressed={muted} className="rounded-full px-3 py-1.5 text-[var(--color-lichen)] transition hover:text-[var(--color-mist)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--t-focus)]">
            {muted ? "sound off" : "sound on"}
          </button>
        </div>
      </header>

      {/* the stage: the nightmare's words up top, then the nightmare itself looming over Gloam */}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col">
        <AnimatePresence mode="wait">
          {phase === "threat" && cur && (
            <motion.div key="threat-text" initial={reduced ? false : { opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.7 }} className="pointer-events-none z-20 shrink-0 px-6 pt-1 text-center">
              <p className="mx-auto max-w-[56ch] text-balance text-[clamp(0.88rem,1.15vw,1.08rem)] leading-snug [font-family:var(--font-title)] text-[var(--color-mist)] [text-shadow:0_2px_16px_rgb(0_0_0/0.95)]">{cur.threat}</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* the nightmare looms and churns; Gloam stands in front of it, at the base, lantern up */}
        <div className="relative min-h-0 flex-1">
          <AnimatePresence>{dark && cur && <Nightmare key={cur.threat.slice(0, 24)} menace={menace} mode={nightmareMode(phase, result)} reduced={!!reduced} />}</AnimatePresence>
          <div className="absolute inset-x-0 bottom-1 flex justify-center">
            {/* the banish burst: a ring of light thrown off Gloam's lantern as the dark breaks */}
            {won && !reduced && (
              <motion.span key={eurekaTick} aria-hidden className="pointer-events-none absolute bottom-[40%] left-1/2 h-20 w-20 rounded-full border-2 border-[var(--color-lantern)]" style={{ x: "-50%" }} initial={{ scale: 0.3, opacity: 0.9 }} animate={{ scale: 6, opacity: 0 }} transition={{ duration: 0.95, ease: "easeOut" }} />
            )}
            <div className="relative flex flex-col items-center">
              {/* the lantern's light = Gloam's safety: dim in the dark, blazing on a banish */}
              <motion.div
                aria-hidden
                className="pointer-events-none absolute bottom-6 left-1/2 -z-10 h-[210px] w-[210px] -translate-x-1/2 rounded-full"
                style={{ background: "radial-gradient(circle, rgb(244 183 64 / 0.55), transparent 66%)" }}
                animate={reduced ? { opacity: brightness } : { opacity: won ? [0.6, 1, 0.85] : brightness, scale: won ? [1, 2.2, 1.6] : dark ? [0.8, 0.92, 0.8] : [1, 1.08, 1] }}
                transition={{ duration: won ? 1.1 : 4.5, repeat: won ? 0 : Infinity, ease: "easeInOut" }}
              />
              <motion.div
                key={won ? `hop-${eurekaTick}` : "idle"}
                className="[filter:drop-shadow(0_8px_30px_rgb(0_0_0/0.6))]"
                animate={reduced ? undefined : phase === "striking" ? { x: [0, -4, 4, -2, 0] } : won ? { y: [0, 8, -24, 0, -7, 0] } : { y: [0, -5, 0] }}
                transition={phase === "striking" ? { duration: 0.4 } : won ? { duration: 1, ease: "easeOut" } : { duration: 4, repeat: Infinity, ease: "easeInOut" }}
              >
                <GloamSprite height={154} emotion={emotion} walking={phase === "striking"} />
              </motion.div>
            </div>
          </div>
        </div>

        {/* a wash of warm light floods the dream the instant the dark breaks */}
        {phase === "aftermath" && result?.outcome === "banished" && !reduced && (
          <motion.div key={`flash-${eurekaTick}`} aria-hidden className="pointer-events-none absolute inset-0 z-30" style={{ mixBlendMode: "screen", background: "radial-gradient(60% 55% at 50% 72%, rgb(255 228 158 / 0.85), transparent 68%)" }} initial={{ opacity: 0 }} animate={{ opacity: [0, 0.9, 0] }} transition={{ duration: 0.95, times: [0, 0.12, 1], ease: "easeOut" }} />
        )}
      </div>

      {/* the panels: intro, the deck+wield, the aftermath, the dawn */}
      <div className="relative z-20 shrink-0">
        <AnimatePresence mode="wait">
          {phase === "intro" && <IntroPanel key="intro" reduced={!!reduced} onBegin={() => void conjure([])} err={err} />}
          {(phase === "threat" || phase === "striking") && cur && (
            <WieldPanel key="wield" deck={deck} wovenSet={wovenSet} menaceGlow={MENACE[menace].glow} picked={picked} onPick={pick} reasoning={reasoning} setReasoning={setReasoning} onWield={() => void wield()} busy={phase === "striking"} reduced={!!reduced} err={err} />
          )}
          {phase === "conjuring" && <ConjuringPanel key="conj" />}
          {phase === "aftermath" && result && <AftermathPanel key="after" result={result} onBanish={afterBanish} onRetry={retry} reduced={!!reduced} />}
          {phase === "dawn" && <DawnPanel key="dawn" reduced={!!reduced} onAgain={() => { setBanished(0); setSpent([]); void conjure([]); }} />}
        </AnimatePresence>
      </div>

      <FilmGrain />
    </main>
  );
}

function emotionOf(phase: Phase, result: Wielded | null): GloamEmotion {
  if (phase === "dawn") return "eureka";
  if (phase === "aftermath" && result) {
    if (result.outcome === "banished") return "eureka";
    if (result.outcome === "weakened") return "neutral";
    return "rattled";
  }
  if (phase === "threat" || phase === "striking" || phase === "conjuring") return "rattled"; // cornered in the nightmare
  return "neutral"; // intro
}
function nightmareMode(phase: Phase, result: Wielded | null): "alive" | "recoil" | "dissolve" {
  if (phase === "aftermath") return result?.outcome === "banished" ? "dissolve" : "recoil";
  return "alive";
}

/* ---------- the nightmare: a luminous, churning dread that reaches for Gloam (blended to glow against the night) ---------- */
function Nightmare({ menace, mode, reduced }: { menace: Menace; mode: "alive" | "recoil" | "dissolve"; reduced: boolean }) {
  const p = MENACE[menace];
  const fid = `nm-${menace}`;
  const motes = Array.from({ length: 18 }, (_, i) => ({ x: 56 + ((i * 61) % 288), y: 36 + ((i * 43) % 190), r: 1.1 + ((i * 5) % 4) * 0.7, d: 3 + (i % 5) }));
  const tendrils = ["M200,138 Q150,235 116,330", "M214,138 Q252,238 304,330", "M200,136 Q203,242 200,330", "M190,138 Q116,218 66,308", "M210,138 Q300,212 350,300"];
  return (
    <motion.svg
      viewBox="0 0 400 330"
      preserveAspectRatio="xMidYMid meet"
      className="absolute inset-0 h-full w-full"
      style={{ mixBlendMode: "screen" }}
      initial={reduced ? false : { opacity: 0, scale: 0.9 }}
      animate={{ opacity: mode === "dissolve" ? 0 : 1, scale: mode === "dissolve" ? 1.7 : mode === "recoil" ? 0.88 : 1, filter: mode === "recoil" ? "brightness(0.6)" : "brightness(1)" }}
      exit={{ opacity: 0 }}
      transition={{ duration: mode === "dissolve" ? 1.1 : 0.8, ease: "easeOut" }}
    >
      <defs>
        <radialGradient id={`${fid}-core`} cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor={p.hot} stopOpacity="0.95" />
          <stop offset="34%" stopColor={p.glow} stopOpacity="0.82" />
          <stop offset="100%" stopColor={p.glow} stopOpacity="0" />
        </radialGradient>
        <filter id={`${fid}-turb`} x="-50%" y="-50%" width="200%" height="200%">
          <feTurbulence type="fractalNoise" baseFrequency="0.014 0.024" numOctaves={3} seed={p.seed} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="68" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>

      {/* bright filaments reaching down toward Gloam */}
      <motion.g filter={`url(#${fid}-turb)`} animate={reduced || mode !== "alive" ? undefined : { opacity: [0.5, 0.78, 0.5] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}>
        {tendrils.map((d, i) => (
          <path key={i} d={d} fill="none" stroke={p.glow} strokeOpacity={0.62} strokeWidth={3.4} strokeLinecap="round" />
        ))}
      </motion.g>

      {/* the churning luminous mass — big, looming, pressing down */}
      <motion.g filter={`url(#${fid}-turb)`} animate={reduced || mode !== "alive" ? undefined : { rotate: [-2.5, 2.5, -2.5], scale: [1, 1.05, 1] }} transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }} style={{ transformOrigin: "200px 118px" }}>
        <ellipse cx={200} cy={116} rx={206} ry={142} fill={`url(#${fid}-core)`} />
        <ellipse cx={150} cy={96} rx={92} ry={72} fill={p.glow} fillOpacity={0.5} />
        <ellipse cx={258} cy={142} rx={80} ry={64} fill={p.glow} fillOpacity={0.45} />
        <ellipse cx={200} cy={108} rx={56} ry={46} fill={p.hot} fillOpacity={0.62} />
      </motion.g>

      {/* embers rising out of the dread */}
      {motes.map((m, i) => (
        <motion.circle key={i} cx={m.x} cy={m.y} r={m.r} fill={p.hot} animate={reduced ? undefined : { y: [0, mode === "dissolve" ? -54 : 10, 0], opacity: mode === "dissolve" ? [0.85, 0] : [0.25, 0.8, 0.25] }} transition={{ duration: m.d, repeat: mode === "dissolve" ? 0 : Infinity, ease: "easeInOut" }} />
      ))}
    </motion.svg>
  );
}

/* ---------- the deck + the wield ---------- */
function WieldPanel({
  deck,
  wovenSet,
  menaceGlow,
  picked,
  onPick,
  reasoning,
  setReasoning,
  onWield,
  busy,
  reduced,
  err,
}: {
  deck: Idea[];
  wovenSet: Set<string>;
  menaceGlow: string;
  picked: string[];
  onPick: (id: string) => void;
  reasoning: string;
  setReasoning: (s: string) => void;
  onWield: () => void;
  busy: boolean;
  reduced: boolean;
  err: string;
}) {
  const ready = picked.length > 0 && reasoning.trim().length > 2;
  const open = picked.length > 0;
  return (
    <motion.section initial={reduced ? false : { y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0, y: 20 }} transition={{ duration: 0.5 }} className="border-t border-[var(--color-moss)]/60 bg-[rgb(10_15_12/0.72)] px-4 pb-4 pt-2.5 backdrop-blur-sm">
      {/* THE ASK — in Gloam's voice, so the move is obvious without a tutorial. it changes as you pick. */}
      <p className="mx-auto mb-2 max-w-[58ch] text-center text-[0.98rem] leading-snug text-[var(--color-mist)] [font-family:var(--font-voice)]">
        {open
          ? picked.length >= 2
            ? "now — say how these two connect to break it, in your own words"
            : "say how that breaks the dark… or tap another idea that works with it"
          : "only the ideas you taught me can break this. tap the ones that fit →"}
      </p>

      {/* the hand: your taught ideas. the ones this nightmare is MADE of shimmer with its colour (tap those first). */}
      <div className="mx-auto flex max-w-full gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
        <div className="mx-auto flex w-fit gap-2 px-2">
          {deck.map((idea) => (
            <IdeaCard key={idea.conceptId} idea={idea} woven={wovenSet.has(idea.concept.toLowerCase())} menaceGlow={menaceGlow} picked={picked.includes(idea.conceptId)} onPick={() => onPick(idea.conceptId)} reduced={reduced} />
          ))}
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div initial={reduced ? false : { height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mx-auto mt-2.5 flex max-w-[680px] items-stretch gap-2">
              <label className="flex-1">
                <span className="sr-only">how do these ideas break the nightmare?</span>
                <textarea
                  value={reasoning}
                  onChange={(e) => setReasoning(e.target.value)}
                  rows={2}
                  maxLength={700}
                  disabled={busy}
                  autoFocus
                  placeholder={picked.length >= 2 ? "how do these ideas connect to break it? — your own words" : "how does this idea break the nightmare? — your own words"}
                  className="h-full w-full resize-none rounded-[11px] border border-[var(--color-moss)] bg-[rgb(8_12_10/0.9)] px-3.5 py-2.5 text-[0.95rem] leading-snug text-[var(--color-mist)] placeholder:text-[var(--color-lichen)]/60 focus-visible:border-[var(--color-rosehip)] focus-visible:outline-none"
                />
              </label>
              <InkButton variant="primary" size="lg" onClick={onWield} disabled={!ready || busy} className="self-stretch">
                {busy ? "wielding…" : "wield"}
              </InkButton>
            </div>
            {err && <p className="mt-1.5 text-center text-[0.8rem] text-[var(--color-ember)]">{err}</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}

function IdeaCard({ idea, woven, menaceGlow, picked, onPick, reduced }: { idea: Idea; woven: boolean; menaceGlow: string; picked: boolean; onPick: () => void; reduced: boolean }) {
  const tier = idea.steadiness ?? "shaky";
  const flame = TIER_FLAME[tier];
  return (
    <motion.button
      onClick={onPick}
      animate={reduced ? undefined : woven && !picked ? { boxShadow: [`0 0 0 1px ${menaceGlow}44`, `0 0 20px 2px ${menaceGlow}bb`, `0 0 0 1px ${menaceGlow}44`] } : {}}
      transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
      style={{ borderColor: picked ? "var(--color-rosehip)" : woven ? menaceGlow : "rgb(60 78 64 / 0.9)" }}
      className={`relative h-[92px] w-[124px] shrink-0 overflow-hidden rounded-[12px] border text-left transition-transform ${picked ? "-translate-y-2 shadow-[0_8px_22px_-5px_var(--color-rosehip-ink)] ring-2 ring-[var(--color-rosehip)]" : "hover:-translate-y-1"} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--t-focus)]`}
    >
      {/* a lit lantern-pane: dark paper, painted face, a sheen from above */}
      <span aria-hidden className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgb(30 39 32 / 0.97), rgb(8 12 10 / 0.99))" }} />
      <span aria-hidden className="absolute inset-0 bg-cover bg-center opacity-35" style={{ backgroundImage: "url(/art/senior/longdream/card-face.webp)", mixBlendMode: "soft-light" }} />
      <span aria-hidden className="absolute inset-x-0 top-0 h-7" style={{ background: "linear-gradient(180deg, rgb(255 246 226 / 0.13), transparent)" }} />
      {/* the idea's flame at the base: how brightly it's understood */}
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-12" style={{ background: `radial-gradient(135% 100% at 50% 140%, ${flame}70, transparent 60%)` }} />
      <span className="absolute inset-0 flex items-start p-2.5">
        <span className="line-clamp-3 text-[0.8rem] font-semibold leading-[1.18] text-[var(--color-mist)]">{idea.concept}</span>
      </span>
      {/* the flame itself — the candle of understanding */}
      <span aria-hidden className="absolute bottom-2 right-2.5 h-2.5 w-2.5 rounded-full" style={{ background: flame, boxShadow: `0 0 9px 1px ${flame}` }} />
    </motion.button>
  );
}

/* ---------- the smaller panels ---------- */
function IntroPanel({ onBegin, reduced, err }: { onBegin: () => void; reduced: boolean; err: string }) {
  return (
    <motion.section initial={reduced ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mx-auto max-w-[48ch] px-6 pb-7 text-center">
      <h1 className="[font-family:var(--font-title)] text-[clamp(2rem,6vw,3.2rem)] font-bold tracking-tight text-[var(--color-mist)]">Vesper</h1>
      <p className="mx-auto mt-2 max-w-[42ch] text-[0.96rem] leading-relaxed text-[var(--color-lichen)]">when Gloam sleeps, the dark comes — and it’s built from the things it only half-understands. the only way to break a nightmare is to wield the ideas you taught it. pick the ones that fit, and say how they connect.</p>
      <div className="mt-5 flex justify-center">
        <InkButton variant="primary" size="lg" onClick={onBegin}>
          let Gloam sleep
        </InkButton>
      </div>
      {err && <p className="mt-3 text-[0.85rem] text-[var(--color-ember)]">{err}</p>}
    </motion.section>
  );
}

function ConjuringPanel() {
  return (
    <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="px-6 pb-10 text-center">
      <p className="text-[0.95rem] text-[var(--color-lichen)] [font-family:var(--font-voice)]">the dark is gathering…</p>
    </motion.section>
  );
}

function AftermathPanel({ result, onBanish, onRetry, reduced }: { result: Wielded; onBanish: () => void; onRetry: (keepPicks: boolean) => void; reduced: boolean }) {
  const banished = result.outcome === "banished";
  return (
    <motion.section initial={reduced ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="border-t border-[var(--color-moss)]/60 bg-[rgb(10_15_12/0.72)] px-5 pb-5 pt-4 backdrop-blur-sm">
      <div className="mx-auto max-w-[58ch] text-center">
        <GloamReply reply={result.reply} echo={result.echo} />
        <p className="mt-2 text-[0.82rem] text-[var(--color-lichen)]/85 [font-family:var(--font-voice)]">{result.aftermath}</p>
        <div className="mt-4 flex justify-center">
          {banished ? (
            <InkButton variant="primary" onClick={onBanish}>
              the dark pulls back →
            </InkButton>
          ) : (
            <InkButton variant="quiet" onClick={() => onRetry(result.outcome === "weakened")}>
              {result.outcome === "weakened" ? "press harder →" : "try other ideas →"}
            </InkButton>
          )}
        </div>
      </div>
    </motion.section>
  );
}

function DawnPanel({ onAgain, reduced }: { onAgain: () => void; reduced: boolean }) {
  const router = useRouter();
  return (
    <motion.section initial={reduced ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mx-auto max-w-[48ch] px-6 pb-7 text-center">
      <h2 className="[font-family:var(--font-title)] text-[clamp(1.6rem,4.5vw,2.4rem)] font-bold text-[var(--color-mist)]">you kept the dark out</h2>
      <p className="mx-auto mt-2 max-w-[44ch] text-[0.96rem] leading-relaxed text-[var(--color-lichen)]">dawn in the valley. Gloam sleeps easy — because of what you gave it. the ideas you wielded tonight burn brighter now; they’ll hold against worse.</p>
      <div className="mt-5 flex justify-center gap-3">
        <InkButton variant="quiet" onClick={() => router.push("/me")}>
          back to the valley
        </InkButton>
        <InkButton variant="primary" onClick={onAgain}>
          stay for another night
        </InkButton>
      </div>
    </motion.section>
  );
}

function GloamReply({ reply, echo }: { reply: string; echo: string }) {
  const clean = echo.replace(/^["']|["']$/g, "");
  const i = clean ? reply.toLowerCase().indexOf(clean.toLowerCase()) : -1;
  if (i >= 0) {
    return (
      <p className="text-[1.04rem] leading-relaxed text-[var(--color-mist)] [font-family:var(--font-voice)]">
        {reply.slice(0, i)}
        {/* gold = understanding: the exact words of yours that landed */}
        <span className="underline decoration-[var(--color-lantern)] decoration-2 underline-offset-4">{reply.slice(i, i + clean.length)}</span>
        {reply.slice(i + clean.length)}
      </p>
    );
  }
  return <p className="text-[1.04rem] leading-relaxed text-[var(--color-mist)] [font-family:var(--font-voice)]">{reply}</p>;
}

function NightDots({ total, done }: { total: number; done: number }) {
  return (
    <span className="flex items-center gap-1.5" aria-label={`${done} of ${total} nightmares banished`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className="h-2 w-2 rounded-full" style={{ background: i < done ? "var(--color-lantern)" : "var(--color-moss)", boxShadow: i < done ? "0 0 8px var(--color-lantern)" : "none" }} />
      ))}
    </span>
  );
}

function EmptyDeck() {
  const router = useRouter();
  return (
    <main data-age-style="senior" className="relative flex h-dvh flex-col items-center justify-center overflow-hidden bg-[var(--color-soot)] px-6 text-center text-[var(--color-mist)] [font-family:var(--font-atkinson)]">
      <div aria-hidden className="absolute inset-0 bg-cover bg-center opacity-22" style={{ backgroundImage: "url(/art/senior/longdream/dream-bg.webp)", filter: "brightness(0.45)" }} />
      <div className="relative">
        <div className="mx-auto w-fit [filter:drop-shadow(0_8px_30px_rgb(0_0_0/0.6))]">
          <GloamSprite height={150} emotion="neutral" />
        </div>
        <h1 className="mt-4 [font-family:var(--font-title)] text-[clamp(1.6rem,5vw,2.4rem)] font-bold text-[var(--color-mist)]">nothing to dream yet</h1>
        <p className="mx-auto mt-2 max-w-[42ch] text-[0.96rem] leading-relaxed text-[var(--color-lichen)]">Gloam can only fight its nightmares with ideas you’ve taught it. go teach it something first — then come back when it sleeps.</p>
        <div className="mt-5 flex justify-center">
          <InkButton variant="primary" size="lg" onClick={() => router.push("/me")}>
            back to the valley
          </InkButton>
        </div>
      </div>
      <FilmGrain />
    </main>
  );
}
