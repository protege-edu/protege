"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from "motion/react";
import { toDeck, type Card as CardT, type DeckIdea, type Element } from "@/lib/gloam-rpg/cards";
import { loadSave, persist, tierName, type DreamSave } from "@/lib/gloam-rpg/save";
// audio identity, all synthesized (no files, no licences): ding climbs pitch with your combo, resolve is the gold
// evolution chord, slam is a lane breaching, miss is a soft "no breath". Reused from the app's shared synth.
import { ding, resolve, slam, miss, setMuted as setSfxMuted } from "@/components/codex/sound";
import { GloamSprite, type GloamEmotion } from "@/components/world/GloamSprite";
import { Card } from "./Card";

const BODY = { fontFamily: "var(--font-atkinson)" } as const;
const DISPLAY = { fontFamily: "var(--font-title)" } as const;
const GOLD = "#f4b740";
const LANES = 3;
// ambient embers drifting up through the dream (deterministic so there's no hydration mismatch) — atmosphere
const MOTES = Array.from({ length: 14 }, (_, i) => ({ left: (i * 53) % 100, delay: (i % 7) * 0.9, dur: 7 + (i % 5), size: 2 + (i % 3) }));
// impact burst: particles fly out radially when a card lands — precomputed angles so the spray is even
const BURST = Array.from({ length: 11 }, (_, i) => {
  const a = (i / 11) * Math.PI * 2;
  return { x: Math.cos(a) * (46 + (i % 3) * 16), y: Math.sin(a) * (46 + (i % 3) * 16) };
});
// tendrils of the Forgetting that reach down from its leading edge toward Gloam — the dark feels alive, not a flat bar
const TENDRILS = [14, 33, 52, 71, 88].map((left, i) => ({ left, dur: 2.2 + (i % 3) * 0.5, delay: (i % 4) * 0.4, reach: 16 + (i % 3) * 10 }));
const COOLDOWN = 2600; // ms before a played idea can be used again — short enough to keep playing and build combos
// FOCUS is the anti-spam heart: Gloam can only take in so much teaching at once. Every play spends focus; it refills
// slowly, so you CAN'T cover all three lanes — you must triage the one that's actually breaking. Chaining the same
// element refunds focus (focused teaching lands easier than scattershot), so mindless mashing runs you dry and a
// lane falls. Focus is NOT the lantern — it's "breath", never gold.
const FOCUS_MAX = 100;
const FOCUS_REGEN = 13; // per second — scarce enough that you can't afford every lane; you must triage
const FOCUS_RGB = "150,205,214"; // a cool breath-teal, deliberately not the understanding-gold
/** what a play costs: bigger ideas take more breath; each step of an element chain refunds some (min 10). */
const focusCost = (power: number, combo: number) => Math.max(10, 20 + power * 2 - (combo - 1) * 6);

interface Lane {
  threat: number; // 0 (top) .. 100 (reached Gloam)
  flash: number; // element flash when a card lands, 0..1
  flashRgb: string;
  burn: number; // ember: lingering push that keeps eating the dark, decays over ~2.5s
  ward: number; // root: seconds this lane's Forgetting grows slowly
}

type Phase = "title" | "playing" | "over";

// Each element has a SIGNATURE POWER — so WHICH idea you play matters, not just its number. This is the "powerup"
// strategy layer: ember for a lane you can't keep serving, tide to cover two at once, gale to keep playing, root to
// hold a lane shut, dusk to reach a surge sooner. (Elements come from the idea's keepsake seed — your deck, your powers.)
const POWER: Record<Element, { name: string; blurb: string }> = {
  ember: { name: "burn", blurb: "keeps eating the dark" },
  tide: { name: "splash", blurb: "hits the next lanes too" },
  gale: { name: "gust", blurb: "gives breath back" },
  root: { name: "ward", blurb: "holds the lane shut" },
  dusk: { name: "deepen", blurb: "fills the bond faster" },
};

const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
/** Hand-written (no AI cost): Gloam names the exact idea you played — the memory moat, live in the game. */
function speakLine(idea: string, combo: number, surged: boolean): string {
  if (surged) return pick([`radiant — because of everything you taught me.`, `i feel it, all of it. you did this.`, `surge! every idea at once.`]);
  if (combo >= 3) return pick([`${idea} again?! we're unstoppable.`, `${idea}, on a roll. i love this.`]);
  return pick([`${idea} — i remember you teaching me that.`, `oh, the ${idea} one. watch.`, `you taught me ${idea}. let's go.`, `${idea}. still my favourite.`]);
}

/**
 * The Gloam RPG (slice 1): a strategic lane-defence where YOUR taught ideas are the cards. The Forgetting pours down
 * three lanes toward Gloam; you pick an idea and play it into a lane to push the dark back by its power. The deck is
 * your learning — un-clonable. (The full RPG — Gloam evolving, bond tiers, deeper card synergies — grows from here.)
 */
export function GloamRpg({ deck: deckIdeas }: { deck: DeckIdea[] }) {
  const reduced = useReducedMotion(); // honour prefers-reduced-motion: no looping/decorative motion when set
  const [deck, setDeck] = useState<CardT[]>(() => toDeck(deckIdeas));
  const [phase, setPhase] = useState<Phase>("title");
  const [lanes, setLanes] = useState<Lane[]>(() => Array.from({ length: LANES }, () => ({ threat: 8, flash: 0, flashRgb: "244,183,64", burn: 0, ward: 0 })));
  const [cooldowns, setCooldowns] = useState<Record<string, number>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [light, setLight] = useState(3);
  const [turns, setTurns] = useState(0);
  // the long-term thread: your Gloam remembers across runs (device-only), so it greets you with what you reached.
  const [save, setSave] = useState<DreamSave>({ best: 0, topTier: 0, runs: 0 });
  // the RPG depth: chaining the same element multiplies your push (combo), and every idea deepens Gloam's bond —
  // a full bond releases a surge that pushes every lane back. So WHICH idea and WHEN matters, not just raw power.
  const [combo, setCombo] = useState(0);
  const [lastElement, setLastElement] = useState<string | null>(null);
  const [bond, setBond] = useState(0);
  const [focus, setFocus] = useState(FOCUS_MAX); // breath — spent per play, refills slowly; the anti-spam gate
  const [denyKey, setDenyKey] = useState(0); // bumps when a play is refused for lack of breath, to shake the meter
  // each surge raises Gloam's TIER: it hits harder, cools down faster, and visibly evolves — becoming your creature.
  const [tier, setTier] = useState(0);
  // the memory moat, live IN the game: Gloam speaks the actual idea you just played, by name. This is the
  // un-clonable heart — it's reacting to what THIS kid taught it. Plus a surge flash for the big moments.
  const [says, setSays] = useState<{ id: number; text: string } | null>(null);
  const sayId = useRef(0);
  const [surgeKey, setSurgeKey] = useState(0);
  // which element power just fired (burn/splash/gust/ward/deepen) — a quick ping so the strategy reads on screen
  const [powerPing, setPowerPing] = useState<{ id: number; name: string; rgb: string } | null>(null);
  const pingId = useRef(0);
  // the evolution beat: when a surge tiers Gloam up, a big named banner rises — the "I made that" payoff
  const [surgeInfo, setSurgeInfo] = useState<{ id: number; label: string } | null>(null);
  const evoId = useRef(0);
  // impact juice: a radial particle burst + shockwave at the lane a card just hit
  const [burst, setBurst] = useState<{ id: number; lane: number; rgb: string } | null>(null);
  const burstId = useRef(0);
  const [muted, setMuted] = useState(false);
  // Gloam is alive: it flinches and dims when a lane breaches (the #1 bet — the most alive character in any app)
  const gloamControls = useAnimationControls();
  // and it FEELS — the painted rig's code-drawn face changes with the game: smug while thriving, rattled in danger
  // or right after a breach, eureka when it evolves, else neutral. The real alive Gloam, not a swapped image.
  const [hurtUntil, setHurtUntil] = useState(0);
  const [eurekaUntil, setEurekaUntil] = useState(0);

  // one clock: the Forgetting creeps down every lane, faster over time; a lane that reaches Gloam costs a light
  useEffect(() => {
    if (phase !== "playing") return;
    const started = performance.now();
    let last = started;
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      const elapsed = (now - started) / 1000;
      const rate = 2.4 + elapsed * 0.16; // threat % per second, climbing — eventually outpaces even a maxed Gloam
      setTurns(Math.floor(elapsed));
      setFocus((f) => Math.min(FOCUS_MAX, f + FOCUS_REGEN * dt)); // breath returns, slowly
      setLanes((prev) => {
        let lostLight = false;
        const next = prev.map((l, i) => {
          let threat = l.threat + rate * dt * (0.8 + i * 0.2) * (l.ward > 0 ? 0.35 : 1); // root WARD slows this lane
          if (l.burn > 0) threat = Math.max(0, threat - l.burn * dt); // ember BURN keeps eating the dark
          if (threat >= 100) {
            threat = 45; // a breached lane comes back DANGEROUS — neglect snowballs, so rotation/spam loses to triage
            lostLight = true;
          }
          return {
            threat,
            flash: Math.max(0, l.flash - dt * 2.4),
            flashRgb: l.flashRgb,
            burn: Math.max(0, l.burn - dt * 5), // burn tapers over ~2.5s
            ward: Math.max(0, l.ward - dt), // ward counts down in seconds
          };
        });
        if (lostLight) {
          slam(); // a heavy thud — the Forgetting reached Gloam
          void gloamControls.start({ x: [0, -8, 8, -5, 0], rotate: [0, -4, 4, 0] }, { duration: 0.42, ease: "easeOut" }); // Gloam recoils
          setHurtUntil(Date.now() + 1300); // and looks sheepish for a moment
          setLight((v) => {
            const n = v - 1;
            if (n <= 0) {
              setPhase("over");
              setSave((s) => persist({ ...s, best: Math.max(s.best, Math.floor((now - started) / 1000)), runs: s.runs + 1 }));
            }
            return Math.max(0, n);
          });
        }
        return next;
      });
    }, 60);
    return () => window.clearInterval(id);
  }, [phase, gloamControls]);

  // your Gloam remembers you: load the saved bond after mount (a callback, so no hydration mismatch and no
  // synchronous setState in the effect body). The run itself is banked in the game-over branch below.
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setSave(loadSave()));
    return () => window.cancelAnimationFrame(id);
  }, []);

  const begin = useCallback(() => {
    setDeck(toDeck(deckIdeas));
    setLanes(Array.from({ length: LANES }, () => ({ threat: 8, flash: 0, flashRgb: "244,183,64", burn: 0, ward: 0 })));
    setCooldowns({});
    setSelected(null);
    setLight(3);
    setTurns(0);
    setCombo(0);
    setLastElement(null);
    setBond(0);
    setFocus(FOCUS_MAX);
    setTier(0);
    setSays(null);
    setPowerPing(null);
    setSurgeInfo(null);
    setBurst(null);
    setHurtUntil(0);
    setEurekaUntil(0);
    setPhase("playing");
  }, [deckIdeas]);

  const playInto = useCallback(
    (laneIdx: number) => {
      if (phase !== "playing" || !selected) return;
      const card = deck.find((c) => c.id === selected);
      if (!card) return;
      if ((cooldowns[card.id] ?? 0) > Date.now()) return;
      // element combo: a chain of the same element multiplies the push
      const nextCombo = card.element === lastElement ? combo + 1 : 1;
      // FOCUS gate: no breath, no play — so you can't just mash; you triage. Chaining refunds breath.
      const cost = focusCost(card.power, nextCombo);
      if (focus < cost) {
        setDenyKey((k) => k + 1); // shake the breath meter: out of focus
        miss(); // a soft "not enough breath", never a harsh buzzer
        return;
      }
      const el = card.element;
      // GALE gusts breath back, so it's near-free to keep playing; others just pay
      const refund = el === "gale" ? 20 : 0;
      setFocus((f) => Math.min(FOCUS_MAX, Math.max(0, f - cost) + refund));
      const mult = 1 + (nextCombo - 1) * 0.5;
      const push = card.power * 6 * mult * (1 + tier * 0.15); // clearing a lane takes real plays, not one mash
      // DUSK deepens the bond — reach a surge sooner
      const addedBond = card.power * 3 * mult * (el === "dusk" ? 1.7 : 1);
      const willSurge = bond + addedBond >= 100;
      setCombo(nextCombo);
      setLastElement(card.element);
      setBond(willSurge ? 0 : bond + addedBond);
      if (willSurge) {
        const newTier = Math.min(3, tier + 1); // a surge evolves Gloam a tier
        setTier(newTier);
        setSave((s) => persist({ ...s, topTier: Math.max(s.topTier, newTier) })); // bank the highest tier reached
        setSurgeKey((k) => k + 1);
        evoId.current += 1;
        setSurgeInfo({ id: evoId.current, label: `${tierName(newTier)} gloam` }); // the evolution announcement
        setEurekaUntil(Date.now() + 1500); // Gloam's face lights up with eureka
        resolve(); // the warm gold evolution chord
      }
      sayId.current += 1;
      setSays({ id: sayId.current, text: speakLine(card.name, nextCombo, willSurge) }); // Gloam names YOUR idea
      pingId.current += 1;
      setPowerPing({ id: pingId.current, name: POWER[el].name, rgb: card.rgb }); // show which power fired
      burstId.current += 1;
      setBurst({ id: burstId.current, lane: laneIdx, rgb: card.rgb }); // impact particles at the hit lane
      if (!willSurge) ding(nextCombo); // a bright hit that climbs a semitone per combo step (surge has its own chord)
      setLanes((prev) =>
        prev.map((l, i) => {
          let threat = l.threat;
          let burn = l.burn;
          let ward = l.ward;
          if (i === laneIdx) {
            threat = Math.max(0, threat - push);
            if (el === "ember") burn = Math.max(burn, push * 0.3); // BURN: keeps eating this lane
            if (el === "root") ward = 3.2; // WARD: slow this lane's Forgetting for a while
          }
          if (el === "tide" && Math.abs(i - laneIdx) === 1) threat = Math.max(0, threat - push * 0.5); // SPLASH: half to neighbours
          if (willSurge) threat = Math.max(0, threat - 26); // the surge is RELIEF across every lane — not a full reset
          const landed = i === laneIdx || (el === "tide" && Math.abs(i - laneIdx) === 1);
          return {
            threat,
            burn,
            ward,
            flash: willSurge ? 1 : landed ? Math.min(1, 0.6 + mult * 0.2) : l.flash,
            flashRgb: landed || willSurge ? (willSurge ? "244,183,64" : card.rgb) : l.flashRgb,
          };
        }),
      );
      setCooldowns((cd) => ({ ...cd, [card.id]: Date.now() + COOLDOWN * (1 - tier * 0.12) }));
      setSelected(null);
    },
    [phase, selected, cooldowns, deck, combo, lastElement, bond, tier, focus],
  );

  // a clock in state (never Date.now() in render — that trips the Next prerender), so the hand re-enables visually
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (phase !== "playing") return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [phase]);

  // Gloam's face follows the run: eureka on evolve, rattled when just-hit or a lane's about to breach, smug when
  // thriving, else neutral. (Senior Gloam is dry and smug when it's winning — on brand.)
  const maxThreat = lanes.reduce((m, l) => Math.max(m, l.threat), 0);
  const gloamEmotion: GloamEmotion =
    now < eurekaUntil ? "eureka" : now < hurtUntil || maxThreat > 80 ? "rattled" : tier >= 2 ? "smug" : "neutral";

  return (
    <div data-age-style="senior" style={BODY} className="relative flex h-dvh w-full flex-col overflow-hidden bg-[#070611] text-[#ece7f5] select-none">
      {/* eslint-disable-next-line @next/next/no-img-element -- full-bleed decorative cover background; next/image's fill adds no value here and the opacity/object-cover is simpler as a plain img */}
      <img src="/art/senior/longdream/dream-bg.webp" alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.68]" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/70" />

      {/* ambient embers drifting up — the dream breathing. Always in the DOM (so SSR matches); the drift is frozen
          under prefers-reduced-motion by holding them invisible instead of looping. */}
      <div className="pointer-events-none absolute inset-0 z-[1] overflow-hidden">
        {MOTES.map((m, i) => (
          <motion.span
            key={i}
            className="absolute bottom-[-12px] rounded-full bg-[var(--color-lantern)]"
            style={{ left: `${m.left}%`, width: m.size, height: m.size, boxShadow: "0 0 8px rgba(244,183,64,0.8)", opacity: 0 }}
            animate={reduced ? { opacity: 0 } : { y: [0, -900], opacity: [0, 0.55, 0] }}
            transition={reduced ? { duration: 0 } : { duration: m.dur, delay: m.delay, repeat: Infinity, ease: "linear" }}
          />
        ))}
      </div>

      {/* surge flash — a wave of gold when the bond breaks and Gloam evolves */}
      <AnimatePresence>
        {surgeKey > 0 && (
          <motion.div
            key={surgeKey}
            initial={{ opacity: 0.55 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
            className="pointer-events-none absolute inset-0 z-20"
            style={{ background: "radial-gradient(70% 55% at 50% 72%, rgba(255,238,190,0.85), rgba(244,183,64,0.2) 45%, transparent 72%)" }}
          />
        )}
      </AnimatePresence>

      {/* surge shockwave — a gold ring blasts out from Gloam when the bond breaks */}
      {surgeKey > 0 && !reduced && (
        <motion.span
          key={`ring-${surgeKey}`}
          className="pointer-events-none absolute left-1/2 top-[72%] z-20 rounded-full border-2 border-[var(--color-lantern)]"
          initial={{ width: 24, height: 24, x: "-50%", y: "-50%", opacity: 0.9 }}
          animate={{ width: 900, height: 900, opacity: 0 }}
          transition={{ duration: 0.85, ease: "easeOut" }}
        />
      )}

      {/* the evolution beat: a named banner rises when Gloam tiers up — the pride payoff */}
      {surgeInfo && (
        <motion.div
          key={surgeInfo.id}
          initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.6, y: 24 }}
          animate={reduced ? { opacity: [0, 1, 1, 0] } : { opacity: [0, 1, 1, 0], scale: [0.6, 1.16, 1.08, 1], y: [24, -4, -10, -46] }}
          transition={{ duration: reduced ? 2.2 : 1.7, times: [0, 0.18, 0.72, 1], ease: "easeOut" }}
          className="pointer-events-none absolute inset-x-0 top-[36%] z-20 text-center"
          style={DISPLAY}
        >
          <div className="text-[12px] uppercase tracking-[0.34em] text-[var(--color-lantern)]/75">evolved</div>
          <div className="text-[34px] font-semibold text-[#ffe9ad] [text-shadow:0_0_26px_rgba(244,183,64,0.9)]">{surgeInfo.label}</div>
        </motion.div>
      )}

      {/* the play column — centered + capped so the board stays focused, not stretched hollow across a widescreen */}
      <div className="relative z-10 mx-auto flex w-full max-w-[940px] flex-1 flex-col">
      {/* header */}
      <div className="flex items-center justify-between px-5 pt-4">
        <span style={DISPLAY} className="text-[20px] font-semibold">the long dream</span>
        <div className="flex items-center gap-3 text-[13px] text-[#b3a9d4]">
          <AnimatePresence mode="wait">
            {powerPing && (
              <motion.span
                key={powerPing.id}
                initial={{ opacity: 0, y: -6, scale: 0.8 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ type: "spring", stiffness: 500, damping: 24 }}
                style={{ fontFamily: "var(--font-voice)", color: `rgb(${powerPing.rgb})`, textShadow: `0 0 12px rgb(${powerPing.rgb} / 0.7)` }}
                className="text-[14px] font-semibold"
              >
                {powerPing.name}
              </motion.span>
            )}
          </AnimatePresence>
          {combo > 1 && (
            <span style={DISPLAY} className="text-[15px] font-semibold text-[var(--color-lantern)] [text-shadow:0_0_14px_rgba(244,183,64,0.7)]">
              {lastElement} ×{combo}
            </span>
          )}
          <span className="tabular-nums">held {turns}s</span>
          <div className="flex gap-1">
            {[0, 1, 2].map((i) => (
              <span key={i} className={`inline-block h-3 w-3 rounded-full ${i < light ? "bg-[var(--color-lantern)] shadow-[0_0_10px_rgba(244,183,64,0.8)]" : "bg-white/15"}`} />
            ))}
          </div>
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

      {/* Gloam's bond — fills as you play ideas; full = a surge that pushes every lane back */}
      <div className="relative z-10 mx-5 mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
        <motion.div className="h-full rounded-full bg-[var(--color-lantern)] shadow-[0_0_12px_rgba(244,183,64,0.7)]" animate={{ width: `${bond}%` }} transition={{ type: "spring", stiffness: 160, damping: 22 }} />
      </div>
      {/* breath (focus) — spent per play, refills slowly; when it's empty you can't play, so you triage */}
      <motion.div
        key={denyKey}
        animate={denyKey > 0 ? { x: [0, -5, 5, -3, 0] } : {}}
        transition={{ duration: 0.3 }}
        className="relative z-10 mx-5 mt-1 flex items-center gap-2"
      >
        <span className="text-[9px] uppercase tracking-[0.18em] text-[rgb(150,205,214)]/70">breath</span>
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/8">
          <motion.div
            className="h-full rounded-full"
            style={{ background: `rgb(${FOCUS_RGB})`, boxShadow: `0 0 8px rgb(${FOCUS_RGB} / 0.6)` }}
            animate={{ width: `${focus}%`, opacity: focus < 20 && !reduced ? [1, 0.4, 1] : 1 }}
            transition={{ width: { duration: 0.2 }, opacity: { duration: 0.6, repeat: focus < 20 && !reduced ? Infinity : 0 } }}
          />
        </div>
      </motion.div>

      {/* the board: three lanes of descending Forgetting */}
      <div className="relative z-10 flex flex-1 items-stretch gap-3 px-5 py-4">
        {lanes.map((l, i) => (
          <button
            key={i}
            onClick={() => playInto(i)}
            disabled={!selected}
            className={`group relative flex-1 overflow-hidden rounded-2xl border transition-colors ${selected ? "border-[var(--color-lantern)]/70 cursor-pointer" : "border-[rgba(150,120,205,0.28)]"}`}
            style={{
              background: "linear-gradient(to bottom, rgba(20,14,38,0.10), rgba(9,6,20,0.34))",
              boxShadow:
                l.ward > 0
                  ? "inset 0 0 0 2px rgba(150,200,120,0.55), 0 0 20px rgba(150,200,120,0.3), inset 0 -55px 75px rgba(8,6,20,0.55)"
                  : "inset 0 1px 0 rgba(255,255,255,0.05), inset 0 -55px 75px rgba(8,6,20,0.5)",
            }}
          >
            {/* a permanent pool of dream-dark at every lane's floor, so a lane never looks hollow */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16" style={{ background: "linear-gradient(to top, rgba(28,16,50,0.55), rgba(28,16,50,0.12) 55%, transparent)" }} />
            {/* the Forgetting, filling from the top toward Gloam — a roiling painted fog, not a flat bar */}
            <div className="absolute inset-x-0 top-0 overflow-hidden" style={{ height: `${l.threat}%`, background: "linear-gradient(to bottom, rgba(142,102,188,0.5) 0%, rgba(92,60,142,0.72) 42%, rgba(32,17,52,0.92) 100%)" }}>
              {/* drifting fog, so the dark churns */}
              {!reduced &&
                l.threat > 6 &&
                [0, 1].map((k) => (
                  <motion.span
                    key={k}
                    className="absolute rounded-full"
                    style={{ left: `${14 + k * 48}%`, top: `${18 + k * 34}%`, width: 130, height: 130, marginLeft: -65, marginTop: -65, background: "radial-gradient(circle, rgba(178,138,230,0.4), transparent 70%)" }}
                    animate={{ x: [0, k ? -16 : 16, 0], y: [0, -12, 0], opacity: [0.3, 0.55, 0.3] }}
                    transition={{ duration: 6 + k * 2, repeat: Infinity, ease: "easeInOut" }}
                  />
                ))}
              <div className="absolute inset-x-0 bottom-0 h-8" style={{ background: "linear-gradient(to bottom, transparent, rgba(205,165,255,0.8))", boxShadow: "0 6px 20px rgba(180,150,235,0.55)" }} />
              {/* living tendrils reaching down from the edge — the dark is alive and hunting Gloam */}
              {!reduced &&
                l.threat > 4 &&
                TENDRILS.map((t, k) => (
                  <motion.span
                    key={k}
                    className="absolute bottom-0 w-[3px] rounded-full"
                    style={{ left: `${t.left}%`, background: "linear-gradient(to bottom, rgba(180,150,235,0.85), rgba(150,110,210,0) 95%)", transformOrigin: "top" }}
                    animate={{ height: [6, t.reach, 9, 6], opacity: [0.5, 0.85, 0.4, 0.5] }}
                    transition={{ duration: t.dur, delay: t.delay, repeat: Infinity, ease: "easeInOut" }}
                  />
                ))}
              {/* ember BURN: a warm line eating the dark's edge */}
              {l.burn > 0.3 && <div className="absolute inset-x-0 bottom-0 h-2" style={{ background: "rgba(244,160,70,0.9)", boxShadow: "0 0 14px rgba(244,160,70,0.9)" }} />}
            </div>
            {/* the element flash when a card lands */}
            {l.flash > 0.02 && <div className="absolute inset-0" style={{ background: `rgb(${l.flashRgb} / ${l.flash * 0.5})` }} />}
            {/* impact: a radial spray + shockwave ring from the centre of the lane that was hit */}
            {burst?.lane === i && !reduced && (
              <div key={burst.id} className="pointer-events-none absolute left-1/2 top-1/2">
                {BURST.map((pp, k) => (
                  <motion.span
                    key={k}
                    className="absolute rounded-full"
                    style={{ width: 5, height: 5, marginLeft: -2.5, marginTop: -2.5, background: `rgb(${burst.rgb})`, boxShadow: `0 0 10px rgb(${burst.rgb})` }}
                    initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                    animate={{ x: pp.x, y: pp.y, opacity: 0, scale: 0.3 }}
                    transition={{ duration: 0.55, ease: "easeOut" }}
                  />
                ))}
                <motion.span
                  className="absolute rounded-full border-2"
                  style={{ borderColor: `rgb(${burst.rgb})` }}
                  initial={{ width: 12, height: 12, marginLeft: -6, marginTop: -6, opacity: 0.85 }}
                  animate={{ width: 150, height: 150, marginLeft: -75, marginTop: -75, opacity: 0 }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                />
              </div>
            )}
            {/* root WARD: a cool held tag */}
            {l.ward > 0 && <div className="absolute inset-x-0 top-2 text-center text-[10px] font-semibold tracking-wide text-[rgb(170,215,140)]">warded</div>}
            {selected && <div className="absolute inset-x-0 bottom-2 text-center text-[11px] text-[var(--color-lantern)]/80 opacity-0 transition-opacity group-hover:opacity-100">play here</div>}
          </button>
        ))}
      </div>

      {/* Gloam, the thing you protect — and it EVOLVES as the bond tiers rise: bigger, brighter, more yours */}
      <div className="relative z-10 -mt-6 flex flex-col items-center">
        {/* Gloam names the exact idea you just played — the memory moat, live */}
        <AnimatePresence mode="wait">
          {says && (
            <motion.div
              key={says.id}
              initial={{ opacity: 0, y: 8, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 22 }}
              style={{ fontFamily: "var(--font-voice)" }}
              className="mb-2 max-w-[30ch] rounded-2xl bg-[rgb(13_18_15/0.88)] px-3 py-1.5 text-center text-[13px] text-[#ece7f5] backdrop-blur-sm"
            >
              {says.text}
            </motion.div>
          )}
        </AnimatePresence>
        {/* idle breathing (alive at rest) wraps a flinch layer (recoils on a breach) wraps the tiered glow */}
        <motion.div
          animate={reduced ? undefined : { y: [0, -5, 0] }}
          transition={reduced ? undefined : { duration: 3.6, repeat: Infinity, ease: "easeInOut" }}
        >
          <motion.div animate={gloamControls}>
            <motion.div
              animate={{ scale: 1 + tier * 0.12, filter: `drop-shadow(0 0 ${22 + tier * 12}px rgba(244,183,64,${0.4 + tier * 0.15}))` }}
              transition={{ type: "spring", stiffness: 260, damping: 11 }}
            >
              <GloamSprite height={150} emotion={gloamEmotion} />
            </motion.div>
          </motion.div>
        </motion.div>
        {tier > 0 && (
          <motion.span
            key={tier}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            style={DISPLAY}
            className="mt-1 text-[11px] font-semibold text-[var(--color-lantern)] [text-shadow:0_0_12px_rgba(244,183,64,0.7)]"
          >
            {["", "kindled", "blazing", "radiant"][tier]} gloam · tier {tier}
          </motion.span>
        )}
      </div>

      {/* the hand: YOUR taught ideas */}
      <div className="relative z-10 px-4 pb-5 pt-2">
        <p className="mb-2 text-center text-[12px] text-[#8a7fb8]">{selected ? "now pick a lane" : "pick an idea you taught"}</p>
        <div className="flex items-end justify-center gap-2 overflow-x-auto pb-1">
          {deck.map((card) => {
            const onCd = (cooldowns[card.id] ?? 0) > now;
            // prospective cost if played now (continuing an element chain is cheaper) — dim what you can't afford
            const prospectCombo = card.element === lastElement ? combo + 1 : 1;
            const tooTired = focus < focusCost(card.power, prospectCombo);
            const locked = onCd || tooTired;
            const lock = onCd ? "cd" : tooTired ? "breath" : undefined; // tell the player WHY it's locked
            return <Card key={card.id} card={card} selected={selected === card.id} dimmed={locked} lock={lock} onClick={locked ? undefined : () => setSelected((s) => (s === card.id ? null : card.id))} />;
          })}
        </div>
      </div>
      </div>

      {/* title / over overlays */}
      <AnimatePresence>
        {phase !== "playing" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-5 bg-[#070611]/72 px-6 text-center">
            {phase === "over" && <p style={DISPLAY} className="text-[20px] font-semibold text-[#ffe08a]">the dream went dark</p>}
            <div>
              <h1 style={DISPLAY} className="text-[52px] leading-none font-semibold text-[#f6efff]">The Long Dream</h1>
              <p className="mx-auto mt-3 max-w-[42ch] text-[15px] leading-relaxed text-[#b3a9d4]">
                {phase === "over"
                  ? `You held the Forgetting back ${turns}s. Teach Gloam more ideas to deepen your deck.`
                  : "The Forgetting pours down on Gloam. Play the ideas YOU taught it — each one's power pushes the dark back from a lane. Your deck is your learning."}
              </p>
            </div>
            <button onClick={begin} className="rounded-full px-9 py-3 text-[17px] font-semibold text-[#20160a] transition-transform hover:scale-[1.03]" style={{ background: GOLD }}>
              {phase === "over" ? "again" : "hold the dream"}
            </button>
            {save.runs > 0 && (
              <p className="text-[12px] text-[#8a7fb8]">
                {save.topTier > 0
                  ? `gloam remembers — together you've raised it to ${tierName(save.topTier)}. longest stand ${save.best}s.`
                  : `longest stand ${save.best}s.`}
              </p>
            )}
            <Link href="/me" className="text-[13px] text-[#8a7fb8] underline-offset-4 hover:text-[#ece7f5] hover:underline">← back</Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
