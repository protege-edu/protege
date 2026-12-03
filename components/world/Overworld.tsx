"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { deviceBudget } from "@/lib/perf/device";
import { GloamSprite } from "./GloamSprite";

/**
 * W3/W4 — the TOP-DOWN world. You roam Gloam across a painted map in ANY direction (arrows / WASD, or click), the
 * camera follows, and things sit on the ground sorted by depth (nearer things overlap farther ones). Walk onto a
 * shrine / chest / cave and press Enter: the camera CINEMATICALLY ZOOMS into it (with a warm flash) before it
 * opens. Fully keyboard-driven and screen-reader described (the accessible twin); reduced motion skips the swoop.
 * Painted art + 2D, so it stays gorgeous on a cheap Chromebook and a board's audit survives.
 */

const MAP_W = 3072;
const MAP_H = 1740;

type Kind = "shrine" | "chest" | "cave" | "foe" | "door";
interface WObj {
  id: string;
  x: number;
  y: number;
  kind: Kind;
  title: string;
  h: number;
  beat: string; // a hand-written line shown on the threshold (never AI)
  declare?: string; // a foe's loud wrong belief, slammed on the encounter card (never AI)
  needs?: string[]; // foe ids that must be banished before this one appears (a boss gate)
}
// placed across the wider world: an open meadow on the left, the deep forest on the right
const OBJECTS: WObj[] = [
  { id: "p1", x: 560, y: 660, kind: "shrine", title: "A Crooked World", h: 150, beat: "Gloam squints at the tilted world. “Okay. Teach me why it leans, and don't skip the good part.”" },
  { id: "chest1", x: 1000, y: 1060, kind: "chest", title: "A chest", h: 120, beat: "Something glimmers under the lid. Gloam leans in, eyes huge. “Is it snacks. Please be snacks.”" },
  { id: "foe1", x: 1560, y: 740, kind: "foe", title: "A doubt in the dark", h: 150, beat: "A shadow hardens into a shape. It believes something wrong — and it believes it loudly. Set it right.", declare: "“It gets warmer in summer because the Sun is CLOSER. Everyone knows that.”" },
  { id: "door1", x: 1980, y: 520, kind: "door", title: "A weathered door", h: 150, beat: "Warm light leaks through the seams. Gloam knocks politely, just in case." },
  { id: "p2", x: 2200, y: 1200, kind: "shrine", title: "The Long Dark", h: 150, beat: "The air goes quiet and cold. Gloam lifts its lantern a little higher. “Stay close. Teach loudly.”" },
  { id: "cave1", x: 2520, y: 820, kind: "cave", title: "The deep cave", h: 230, beat: "Cold breath rolls from the mouth of the cave. Gloam's lantern flickers — and holds." },
  { id: "p3", x: 2800, y: 1400, kind: "shrine", title: "The Campfire Lie", h: 150, beat: "Embers still glow here. Gloam sits down. “Right. Tell me the story again, the true way this time.”" },
  { id: "foe2", x: 2300, y: 1120, kind: "foe", title: "The Tired Clouds", h: 150, beat: "A grey fog coils up, grumbling about the rain. It believes something wrong — and loudly. Set it right.", declare: "“Rain falls because the clouds get TIRED and heavy and just give up holding the water.”" },
  { id: "foe3", x: 2720, y: 560, kind: "foe", title: "The Heavier Lie", h: 150, beat: "A squat, smug shadow drops a stone, then a pebble, nodding to itself. It is certain it knows. It does not.", declare: "“A heavy bowling ball falls FASTER than a light marble. Heavier means faster.”" },
  { id: "foe-boss", x: 1500, y: 1360, kind: "foe", title: "The Professor, Unmasked", h: 210, beat: "The air itself goes cold. The one who taught Gloam every lie steps out of the dark — and he is not afraid. Finish this.", declare: "“I taught ALL of it. I'll mix every lie I know. You will crumble.”", needs: ["foe1", "foe2", "foe3"] },
];
const SHRINE_SRC = "/art/senior/shrine.webp";
const srcOf = (k: Kind) => (k === "shrine" ? SHRINE_SRC : `/art/senior/props/${k}.webp`);
const PROMPT: Record<Kind, string> = { shrine: "Enter to visit", chest: "Enter to open", cave: "Enter to enter", foe: "Enter to face it", door: "Enter to open" };

// trees + bushes to walk among (deterministic, so no SSR mismatch): sparse meadow on the left, dense pines on the right
const mote32 = (n: number) => (n * 2654435761) >>> 0;
const SCENERY = [
  ...Array.from({ length: 40 }, (_, i) => {
    const r = mote32(i + 1);
    const x = 120 + ((r >>> 3) % (MAP_W - 240));
    const bush = i % 4 === 0;
    return { x, y: 180 + ((r >>> 11) % (MAP_H - 260)), bush, h: bush ? 70 : (x > MAP_W * 0.52 ? 170 : 135) + ((r >>> 17) % 80), flip: i % 2 === 0 };
  }),
  // an extra thicket of pines crowding the forest half
  ...Array.from({ length: 18 }, (_, i) => {
    const r = mote32(i + 101);
    const x = Math.round(MAP_W * 0.54) + ((r >>> 5) % Math.round(MAP_W * 0.42));
    return { x, y: 180 + ((r >>> 13) % (MAP_H - 260)), bush: false, h: 165 + ((r >>> 19) % 95), flip: i % 2 === 1 };
  }),
];

const hit = (vec: { x: number; y: number }) => `${vec.x},${vec.y}`;

// tree trunks are solid too (bushes you can brush through); a small circle at each base
const TREE_BLOCK = SCENERY.filter((s) => !s.bush).map((s) => ({ x: s.x, y: s.y - 6, r: 20 }));

// where Gloam wakes: an open spot in the meadow, clear of every place
const START = { x: 820, y: 900 };

// the walkability grid, sampled from overmap-mask.png (grass + path = 1, water/forest/dark = 0)
type Grid = { w: number; h: number; data: Uint8Array };
function solid(grid: Grid | null, x: number, y: number) {
  if (TREE_BLOCK.some((t) => (x - t.x) ** 2 + (y - t.y) ** 2 < t.r * t.r)) return true;
  if (!grid) return false; // before the mask loads, only trees block
  const ix = Math.max(0, Math.min(grid.w - 1, Math.floor((x / MAP_W) * grid.w)));
  const iy = Math.max(0, Math.min(grid.h - 1, Math.floor((y / MAP_H) * grid.h)));
  return grid.data[iy * grid.w + ix] === 0;
}

// fireflies that burst outward when the camera dives into a place
const BURST = Array.from({ length: 20 }, (_, i) => ({ a: (i * 360) / 20, d: 120 + (i % 4) * 44, s: 4 + (i % 3) * 2 }));

export function Overworld({ onEnter, cleared = [] }: { onEnter?: (id: string) => void; cleared?: string[] }) {
  const host = useRef<HTMLDivElement>(null);
  const [vw, setVw] = useState(1280);
  const [vh, setVh] = useState(720);
  const [g, setG] = useState({ x: START.x, y: START.y });
  const [walking, setWalking] = useState(false);
  const [entering, setEntering] = useState<WObj | null>(null);
  const [threshold, setThreshold] = useState<WObj | null>(null);
  const [flies, setFlies] = useState<{ x: number; y: number; size: number; dur: number; delay: number }[]>([]);
  const [motes, setMotes] = useState<{ x: number; y: number; size: number; dur: number; delay: number }[]>([]);
  const [intro, setIntro] = useState(true);
  const keys = useRef<Set<string>>(new Set());
  const target = useRef<{ x: number; y: number } | null>(null);
  const pos = useRef({ x: START.x, y: START.y });
  const reduced = useRef(false); // imperative reads (closures/effects); render uses reducedMotion state below
  const [reducedMotion, setReducedMotion] = useState(false);
  const stepBtn = useRef<HTMLButtonElement>(null);
  const walkGrid = useRef<Grid | null>(null);

  // banished doubts are gone from the valley; a gated boss stays hidden until its prerequisites are cleared
  const objects = useMemo(
    () => OBJECTS.filter((o) => !(o.kind === "foe" && cleared.includes(o.id)) && (!o.needs || o.needs.every((n) => cleared.includes(n)))),
    [cleared],
  );
  // what's within reach — derived from Gloam's position (no setState-in-effect)
  const near = useMemo(() => objects.find((ob) => Math.hypot(ob.x - g.x, ob.y - g.y) < 150) ?? null, [g, objects]);

  // load the walkability mask so water, forest and dark places become solid
  useEffect(() => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement("canvas");
      c.width = im.width;
      c.height = im.height;
      const ctx = c.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(im, 0, 0);
      const px = ctx.getImageData(0, 0, im.width, im.height).data;
      const data = new Uint8Array(im.width * im.height);
      for (let i = 0; i < data.length; i++) data[i] = px[i * 4] > 127 ? 1 : 0;
      walkGrid.current = { w: im.width, h: im.height, data };
    };
    im.src = "/art/senior/overmap-mask.png";
  }, []);

  useEffect(() => {
    if (threshold) stepBtn.current?.focus();
  }, [threshold]);

  /* eslint-disable react-hooks/set-state-in-effect -- one-time client-only init: prefers-reduced-motion and the random particle fields can only be read/scattered on the client after mount, so these setStates are the correct pattern, not a cascading-render bug. */
  useEffect(() => {
    const rm = typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    reduced.current = rm;
    setReducedMotion(rm);
    const p = deviceBudget().particles;
    const n = Math.round(60 * p);
    setFlies(Array.from({ length: n }, () => ({ x: Math.random() * MAP_W, y: Math.random() * MAP_H, size: 2 + Math.random() * 3, dur: 3 + Math.random() * 4, delay: Math.random() * 5 })));
    setMotes(Array.from({ length: Math.round(40 * p) }, () => ({ x: Math.random() * MAP_W, y: Math.random() * MAP_H, size: 1 + Math.random() * 2, dur: 6 + Math.random() * 6, delay: Math.random() * 8 })));
    const measure = () => {
      setVw(host.current?.clientWidth ?? window.innerWidth);
      setVh(host.current?.clientHeight ?? window.innerHeight);
    };
    measure();
    window.addEventListener("resize", measure);
    const introT = setTimeout(() => setIntro(false), reduced.current ? 10 : 160);
    // focus the world so arrows/WASD work immediately, without a click first
    host.current?.focus({ preventScroll: true });
    // leaving the tab mid-dive and coming back should zoom us back out, not freeze zoomed-in
    const onVis = () => {
      if (!document.hidden) {
        keys.current.clear();
        setEntering(null);
        setThreshold(null);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("resize", measure);
      document.removeEventListener("visibilitychange", onVis);
      clearTimeout(introT);
    };
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  // the roam loop (2D)
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const SPEED = 440;
    const step = (ts: number) => {
      const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
      last = ts;
      let moving = false;
      if (!entering) {
        let dx = 0;
        let dy = 0;
        if (keys.current.has("left")) dx -= 1;
        if (keys.current.has("right")) dx += 1;
        if (keys.current.has("up")) dy -= 1;
        if (keys.current.has("down")) dy += 1;
        let stepX = 0;
        let stepY = 0;
        if (dx || dy) {
          target.current = null;
          const m = Math.hypot(dx, dy) || 1;
          stepX = (dx / m) * SPEED * dt;
          stepY = (dy / m) * SPEED * dt;
        } else if (target.current) {
          const tx = target.current.x - pos.current.x;
          const ty = target.current.y - pos.current.y;
          const d = Math.hypot(tx, ty);
          if (d > 8) {
            stepX = (tx / d) * Math.min(d, SPEED * dt);
            stepY = (ty / d) * Math.min(d, SPEED * dt);
          } else target.current = null;
        }
        if (stepX || stepY) {
          const ox = pos.current.x;
          const oy = pos.current.y;
          const nx = Math.max(60, Math.min(MAP_W - 60, ox + stepX));
          const ny = Math.max(140, Math.min(MAP_H - 60, oy + stepY));
          // slide along walls: take each axis only if the ground there isn't solid
          if (!solid(walkGrid.current, nx, oy)) pos.current.x = nx;
          if (!solid(walkGrid.current, pos.current.x, ny)) pos.current.y = ny;
          moving = pos.current.x !== ox || pos.current.y !== oy;
          if (target.current && !moving) target.current = null; // walked into a wall: stop trying
          setG({ x: pos.current.x, y: pos.current.y });
        }
      }
      setWalking(moving);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [entering]);

  // dive the camera in, then reveal the themed threshold card
  const enter = useCallback((o: WObj) => {
    setEntering(o);
    keys.current.clear();
    setTimeout(() => setThreshold(o), reduced.current ? 120 : 950);
  }, []);

  const leave = useCallback(() => {
    setThreshold(null);
    setEntering(null);
    host.current?.focus();
  }, []);

  const key = (e: React.KeyboardEvent, down: boolean) => {
    const k = e.key.toLowerCase();
    const map: Record<string, string> = { arrowleft: "left", a: "left", arrowright: "right", d: "right", arrowup: "up", w: "up", arrowdown: "down", s: "down" };
    if (entering || threshold) {
      if (down && k === "escape") leave();
      return;
    }
    if (map[k]) {
      if (down) keys.current.add(map[k]);
      else keys.current.delete(map[k]);
      e.preventDefault();
    } else if (down && (k === "enter" || k === " ") && near) {
      enter(near);
      e.preventDefault();
    }
  };

  const camX = Math.max(0, Math.min(MAP_W - vw, g.x - vw / 2));
  const camY = Math.max(0, Math.min(MAP_H - vh, g.y - vh / 2));

  const clickMove = useCallback(
    (e: React.MouseEvent) => {
      if (entering) return;
      const r = host.current?.getBoundingClientRect();
      if (!r) return;
      target.current = { x: Math.max(60, Math.min(MAP_W - 60, e.clientX - r.left + camX)), y: Math.max(140, Math.min(MAP_H - 60, e.clientY - r.top + camY)) };
      host.current?.focus();
    },
    [camX, camY, entering],
  );

  // everything on the ground, sorted so nearer (greater y) draws in front
  type Draw = { kind: "scenery" | "obj" | "gloam"; x: number; y: number; data?: unknown };
  const drawables: Draw[] = [
    ...SCENERY.map((s) => ({ kind: "scenery" as const, x: s.x, y: s.y, data: s })),
    ...objects.map((o) => ({ kind: "obj" as const, x: o.x, y: o.y, data: o })),
    { kind: "gloam" as const, x: g.x, y: g.y },
  ].sort((a, b) => a.y - b.y);

  const worldTransform = `translate(${-camX}px, ${-camY}px)${entering ? " scale(2.6)" : ""}`;
  const bob = walking && !reducedMotion;

  return (
    <div
      ref={host}
      role="application"
      aria-label="Gloam's world. Arrow keys or W A S D to roam; press Enter at a shrine, chest or cave to go in."
      aria-roledescription="top-down world"
      tabIndex={0}
      onKeyDown={(e) => key(e, true)}
      onKeyUp={(e) => key(e, false)}
      onClick={clickMove}
      className="relative h-dvh w-full cursor-pointer overflow-hidden bg-[#0d1613] outline-none select-none"
    >
      <div
        className="absolute left-0 top-0"
        style={{ width: MAP_W, height: MAP_H, transform: worldTransform, transformOrigin: entering ? `${entering.x}px ${entering.y}px` : "center", transition: entering && !reducedMotion ? "transform 0.95s cubic-bezier(0.5,0,0.2,1)" : "none", willChange: "transform" }}
      >
        {/* the painted top-down ground */}
        <img src="/art/senior/overmap.webp" alt="" aria-hidden draggable={false} className="absolute inset-0 h-full w-full object-cover" onError={(e) => (e.currentTarget.style.display = "none")} />

        {/* moonlight dust drifting up, then fireflies over the map */}
        {motes.map((m, i) => (
          <span key={`m${i}`} aria-hidden className="world-mote pointer-events-none absolute rounded-full" style={{ left: m.x, top: m.y, width: m.size, height: m.size, background: "#bcd4e6", animationDuration: `${m.dur}s`, animationDelay: `${m.delay}s` }} />
        ))}
        {flies.map((f, i) => (
          <span key={i} aria-hidden className="world-fly pointer-events-none absolute rounded-full" style={{ left: f.x, top: f.y, width: f.size, height: f.size, background: "#d6ee8a", boxShadow: `0 0 ${f.size * 4}px ${f.size}px #d6ee8a`, animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s` }} />
        ))}

        {/* ground things, depth-sorted */}
        {drawables.map((d) => {
          if (d.kind === "gloam") {
            return (
              <div key="gloam" className="pointer-events-none absolute" style={{ left: d.x, top: d.y, transform: "translate(-50%, -100%)", zIndex: Math.round(d.y) }}>
                <div className="drop-shadow-[0_10px_10px_rgb(0_0_0/0.5)]" style={{ animation: reducedMotion ? undefined : bob ? "gloam-bob 0.4s ease-in-out infinite" : "gloam-idle 3.4s ease-in-out infinite" }}>
                  <GloamSprite height={150} walking={bob} />
                </div>
              </div>
            );
          }
          if (d.kind === "scenery") {
            const s = d.data as (typeof SCENERY)[number];
            return (
              <div key={hit(d)} className="pointer-events-none absolute" style={{ left: d.x, top: d.y, transform: `translate(-50%, -100%) scaleX(${s.flip ? -1 : 1})`, zIndex: Math.round(d.y) }}>
                <img src={`/art/senior/props/${s.bush ? "bush" : "tree"}.webp`} alt="" aria-hidden draggable={false} className={`w-auto drop-shadow-[0_8px_8px_rgb(0_0_0/0.4)] ${s.bush ? "" : "world-sway"}`} style={{ height: s.h, transformOrigin: "bottom center", animationDelay: `${(Math.round(d.x) % 9) * 0.5}s` }} onError={(e) => (e.currentTarget.style.display = "none")} />
              </div>
            );
          }
          const o = d.data as WObj;
          const active = near?.id === o.id;
          const menace = o.kind === "foe" && active; // the doubt looms when you come close
          return (
            <div key={o.id} className="pointer-events-none absolute" style={{ left: d.x, top: d.y, transform: `translate(-50%, -100%)${menace ? " scale(1.16)" : ""}`, transformOrigin: "bottom center", transition: "transform 0.5s ease-out", zIndex: Math.round(d.y) }}>
              <img src={srcOf(o.kind)} alt="" aria-hidden draggable={false} className={`w-auto drop-shadow-[0_8px_10px_rgb(0_0_0/0.45)] ${o.kind === "foe" ? "world-foe" : ""}`} style={{ height: o.h, filter: menace ? "brightness(1.3) drop-shadow(0 0 18px rgb(122 205 230 / 0.95))" : active ? "brightness(1.12)" : "none", transition: "filter 0.4s ease-out" }} onError={(e) => (e.currentTarget.style.display = "none")} />
            </div>
          );
        })}
      </div>

      {/* slow volumetric mist drifting across the valley */}
      {!reducedMotion && (
        <>
          <div className="world-fog pointer-events-none absolute" style={{ left: "-20%", top: "12%", width: "60%", height: "48%", background: "radial-gradient(closest-side, rgb(142 197 220 / 0.1), transparent)", filter: "blur(28px)", zIndex: 11 }} />
          <div className="world-fog2 pointer-events-none absolute" style={{ right: "-16%", top: "40%", width: "54%", height: "46%", background: "radial-gradient(closest-side, rgb(120 160 150 / 0.09), transparent)", filter: "blur(30px)", zIndex: 11 }} />
        </>
      )}

      {/* night settles on the far edges — and lifts a little with every doubt you banish, so the valley brightens */}
      <div className="pointer-events-none absolute inset-0 transition-opacity duration-1000" style={{ background: "radial-gradient(130% 120% at 50% 46%, transparent 38%, rgb(6 12 11 / 0.72) 100%)", opacity: Math.max(0.3, 1 - cleared.length * 0.22), zIndex: 12 }} />

      {/* Gloam's lantern lights the ground it stands on — a warm glow that follows it */}
      {!reducedMotion && (
        <div className="world-lantern pointer-events-none absolute" style={{ left: g.x - camX, top: g.y - camY - 54, width: 520, height: 520, marginLeft: -260, marginTop: -260, background: "radial-gradient(circle, rgb(244 198 106 / 0.34) 0%, rgb(244 198 106 / 0.14) 34%, transparent 68%)", mixBlendMode: "screen", zIndex: 13 }} />
      )}

      {/* the walk-up prompt, floated above everything so Gloam never hides it */}
      {near && !entering && (
        <div className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-xl border border-line bg-panel/95 px-3 py-1.5 text-center shadow-[0_6px_20px_rgb(0_0_0/0.5)]" style={{ left: near.x - camX, top: near.y - camY - near.h - 8, zIndex: 40 }}>
          <span className="title block text-sm font-bold text-ink">{near.title}</span>
          <span className="block text-xs text-ink-dim">{PROMPT[near.kind]}</span>
        </div>
      )}

      {/* fireflies burst from the place as the camera dives in */}
      {entering && !reducedMotion && (
        <div className="pointer-events-none absolute" style={{ left: entering.x - camX, top: entering.y - camY - entering.h / 2, zIndex: 46 }}>
          {BURST.map((p, i) => (
            <span key={i} className="world-burst absolute rounded-full" style={{ width: p.s, height: p.s, marginLeft: -p.s / 2, marginTop: -p.s / 2, background: "#f4e0a0", boxShadow: `0 0 ${p.s * 3}px ${p.s}px #f4c66a`, ["--a" as string]: `${p.a}deg`, ["--d" as string]: `${p.d}px` }} />
          ))}
        </div>
      )}

      {/* the warm flash as the camera dives into a place */}
      <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(circle at center, rgb(244 198 106 / 0.5), transparent 60%)", opacity: entering && !reducedMotion ? 1 : 0, transition: "opacity 0.95s ease-in", zIndex: 50 }} />

      {/* the threshold: a storybook beat for places, a combat intro for the doubt */}
      {threshold && threshold.kind === "foe" && (
        <div role="dialog" aria-modal="true" aria-label={`Encounter: ${threshold.title}`} className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center" style={{ zIndex: 55, background: "radial-gradient(110% 110% at 50% 42%, rgb(16 26 34 / 0.72), rgb(4 8 11 / 0.96))" }}>
          <div className="world-card flex flex-col items-center">
            <img src="/art/senior/props/foe.webp" alt="" aria-hidden draggable={false} className="world-foe h-44 w-auto drop-shadow-[0_0_28px_rgb(122_205_230/0.55)]" />
            <p className="mt-3 text-sm font-bold tracking-wide text-[#8ec5dc]">The doubt blocks your path.</p>
            <h2 className="title mt-4 max-w-2xl text-balance text-3xl font-bold italic leading-tight text-[#e8eef2] sm:text-4xl">{threshold.declare}</h2>
            <p className="mx-auto mt-5 max-w-sm leading-relaxed text-ink-dim">{"Don't argue with it. Out-teach it"} — explain the truth to Gloam and the doubt comes apart.</p>
            <div className="mt-7 flex items-center justify-center gap-3">
              <button ref={stepBtn} onClick={() => { onEnter?.(threshold.id); leave(); }} className="rounded-full bg-lantern px-6 py-2.5 font-bold text-[#201604] shadow-[0_6px_24px_rgb(244_198_106/0.35)] transition hover:brightness-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lantern">
                Banish it
              </button>
              <button onClick={leave} className="rounded-full border border-line px-5 py-2.5 text-ink-dim transition hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
                Back away
              </button>
            </div>
          </div>
        </div>
      )}
      {threshold && threshold.kind !== "foe" && (
        <div role="dialog" aria-modal="true" aria-label={threshold.title} className="absolute inset-0 flex items-center justify-center px-6" style={{ zIndex: 55, background: "radial-gradient(120% 120% at 50% 40%, rgb(8 14 13 / 0.55), rgb(6 11 10 / 0.9))" }}>
          <div className="world-card w-full max-w-md text-center">
            <h2 className="title text-4xl font-bold text-ink">{threshold.title}</h2>
            <p className="mx-auto mt-4 max-w-sm leading-relaxed text-ink-dim">{threshold.beat}</p>
            <div className="mt-7 flex items-center justify-center gap-3">
              <button ref={stepBtn} onClick={() => { onEnter?.(threshold.id); leave(); }} className="rounded-full bg-lantern px-6 py-2.5 font-bold text-[#201604] shadow-[0_6px_24px_rgb(244_198_106/0.35)] transition hover:brightness-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lantern">
                Step inside
              </button>
              <button onClick={leave} className="rounded-full border border-line px-5 py-2.5 text-ink-dim transition hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
                Not yet
              </button>
            </div>
          </div>
        </div>
      )}

      {/* arrival: the valley wakes from the dark as Gloam's lantern catches */}
      <div className="pointer-events-none absolute inset-0" style={{ background: "#070d0c", opacity: intro ? 1 : 0, transition: reducedMotion ? "none" : "opacity 1.9s ease-out", zIndex: 60 }} />

      {/* accessible description + on-screen hint */}
      <p className="sr-only" aria-live="polite">
        {entering ? `Entering ${entering.title}.` : near ? `At ${near.title}. Press Enter to go in.` : "Roaming the world."}
      </p>
      <p className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 text-xs text-ink-dim/80" style={{ zIndex: 20 }}>
        arrows / W A S D to roam · click to walk there · Enter at a place
      </p>

      <style>{`
        @keyframes gloam-bob { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }
        @keyframes gloam-idle { 0%,100%{transform:translateY(0) scale(1)} 50%{transform:translateY(-3px) scale(1.015)} }
        @keyframes world-sway { 0%,100%{transform:rotate(-1.8deg)} 50%{transform:rotate(1.8deg)} }
        .world-sway { animation: world-sway 5s ease-in-out infinite; }
        @keyframes world-card { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }
        .world-card { animation: world-card 0.5s cubic-bezier(0.2,0.7,0.2,1) both; }
        @keyframes world-fly { 0%{transform:translate(0,0);opacity:.3} 25%{opacity:.9} 50%{transform:translate(12px,-16px);opacity:.6} 75%{opacity:.9} 100%{transform:translate(0,0);opacity:.3} }
        .world-fly { animation-name: world-fly; animation-timing-function: ease-in-out; animation-iteration-count: infinite; }
        @keyframes world-foe { 0%,100%{transform:translateY(0) scale(1)} 50%{transform:translateY(-8px) scale(1.03)} }
        .world-foe { animation: world-foe 2.4s ease-in-out infinite; }
        @keyframes world-mote { 0%{transform:translateY(0);opacity:0} 20%{opacity:.7} 80%{opacity:.5} 100%{transform:translateY(-46px);opacity:0} }
        .world-mote { animation-name: world-mote; animation-timing-function: linear; animation-iteration-count: infinite; }
        @keyframes lantern-breathe { 0%,100%{opacity:.82;transform:scale(1)} 50%{opacity:1;transform:scale(1.06)} }
        .world-lantern { animation: lantern-breathe 4s ease-in-out infinite; }
        @keyframes world-fog { 0%{transform:translateX(0)} 100%{transform:translateX(70px)} }
        @keyframes world-fog2 { 0%{transform:translateX(0)} 100%{transform:translateX(-64px)} }
        .world-fog { animation: world-fog 26s ease-in-out infinite alternate; }
        .world-fog2 { animation: world-fog2 32s ease-in-out infinite alternate; }
        @keyframes world-burst { 0%{transform:rotate(var(--a)) translateX(0);opacity:0} 25%{opacity:1} 100%{transform:rotate(var(--a)) translateX(var(--d));opacity:0} }
        .world-burst { animation: world-burst 0.95s ease-out forwards; }
        @media (prefers-reduced-motion: reduce) { .world-fly, .world-mote, .world-lantern, .world-foe, .world-fog, .world-fog2, .world-burst, .world-sway, .world-card { animation: none !important } }
      `}</style>
    </div>
  );
}
