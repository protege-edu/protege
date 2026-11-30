"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { deviceBudget } from "@/lib/perf/device";
import { GloamSprite } from "./GloamSprite";

/**
 * W3 — the walkable world (first playable slice). You move Gloam through the painted valley with arrow keys / WASD
 * or by clicking; the camera follows and the depth layers parallax. "Places" (shrines = lessons) sit along the
 * path — walk up to one and a prompt appears to enter it. Everything is keyboard-reachable and announced to screen
 * readers (the accessible twin), with an instant-move fallback under reduced motion. This is the foundation that
 * chests, doors, caves, enemies and side-quests all hang off next.
 */

const WORLD_W = 3600; // how far the valley runs
const GROUND_Y = 0.72; // Gloam stands this far down the screen
const LAYERS = [0, 1, 2, 3]; // journey-0 (far) .. journey-3 (near)
const PARALLAX = [0.45, 0.62, 0.8, 1]; // far layers move less

interface Place {
  id: string;
  at: number; // world x
  title: string;
  tease: string;
}
const PLACES: Place[] = [
  { id: "p1", at: 760, title: "A Crooked World", tease: "the first shrine. a wrong idea waits here." },
  { id: "p2", at: 1900, title: "The Long Dark", tease: "the fog is thicker here." },
  { id: "p3", at: 3080, title: "The Campfire Lie", tease: "something you're sure of. and wrong about." },
];

export function Overworld({ onEnter }: { onEnter?: (placeId: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const [vw, setVw] = useState(1280);
  const [x, setX] = useState(240); // Gloam's world position
  const [walking, setWalking] = useState(false);
  const [near, setNear] = useState<Place | null>(null);
  const [flies, setFlies] = useState<{ wx: number; y: number; size: number; dur: number; delay: number }[]>([]);
  const reduced = useRef(false);
  const keys = useRef<Set<string>>(new Set());
  const target = useRef<number | null>(null);
  const pos = useRef(240); // the walk loop owns Gloam's position; x state just mirrors it for rendering

  useEffect(() => {
    reduced.current = typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    // fireflies drift across the world, thinned on weak devices (client-only, so no SSR mismatch from the randomness)
    const n = Math.round(44 * deviceBudget().particles);
    setFlies(Array.from({ length: n }, () => ({ wx: Math.random() * WORLD_W, y: 0.32 + Math.random() * 0.42, size: 2 + Math.random() * 3, dur: 3 + Math.random() * 4, delay: Math.random() * 5 })));
    const measure = () => setVw(host.current?.clientWidth ?? window.innerWidth);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  // the walk loop
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const SPEED = 520; // px/sec
    const step = (ts: number) => {
      const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
      last = ts;
      let dir = 0;
      if (keys.current.has("left")) dir -= 1;
      if (keys.current.has("right")) dir += 1;
      let moving = false;
      if (dir !== 0) {
        pos.current += dir * SPEED * dt;
        target.current = null;
        moving = true;
      } else if (target.current != null) {
        const d = target.current - pos.current;
        if (Math.abs(d) > 6) {
          pos.current += Math.sign(d) * Math.min(Math.abs(d), SPEED * dt);
          moving = true;
        } else target.current = null;
      }
      pos.current = Math.max(60, Math.min(WORLD_W - 60, pos.current));
      setX(pos.current);
      setWalking(moving);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  // what's within reach
  useEffect(() => {
    const p = PLACES.find((pl) => Math.abs(pl.at - x) < 130) ?? null;
    setNear((cur) => (cur?.id === p?.id ? cur : p));
  }, [x]);

  const key = (e: React.KeyboardEvent, down: boolean) => {
    const k = e.key.toLowerCase();
    const map: Record<string, string> = { arrowleft: "left", a: "left", arrowright: "right", d: "right" };
    if (map[k]) {
      if (down) keys.current.add(map[k]);
      else keys.current.delete(map[k]);
      e.preventDefault();
    } else if (down && (k === "enter" || k === " ") && near) {
      onEnter?.(near.id);
      e.preventDefault();
    }
  };

  const clickWalk = useCallback(
    (e: React.MouseEvent) => {
      const r = host.current?.getBoundingClientRect();
      if (!r) return;
      const screenX = e.clientX - r.left;
      const cam = Math.max(0, Math.min(WORLD_W - vw, pos.current - vw / 2));
      target.current = Math.max(60, Math.min(WORLD_W - 60, cam + screenX));
      host.current?.focus();
    },
    [vw],
  );

  const cam = Math.max(0, Math.min(WORLD_W - vw, x - vw / 2));
  const gloamScreenX = x - cam;
  const bob = walking && !reduced.current;

  return (
    <div
      ref={host}
      role="application"
      aria-label="Gloam's valley. Use the left and right arrow keys to walk; press Enter at a shrine to enter it."
      aria-roledescription="walkable world"
      tabIndex={0}
      onKeyDown={(e) => key(e, true)}
      onKeyUp={(e) => key(e, false)}
      onClick={clickWalk}
      className="relative h-dvh w-full cursor-pointer overflow-hidden bg-[#0d1613] outline-none select-none"
    >
      {/* the painted valley, in parallax depth layers */}
      {LAYERS.map((n) => (
        <img
          key={n}
          src={`/art/senior/journey-${n}-lit.webp`}
          alt=""
          aria-hidden
          draggable={false}
          className="pointer-events-none absolute inset-y-0 left-0 h-full max-w-none object-cover"
          style={{ width: WORLD_W + vw, transform: `translateX(${-cam * PARALLAX[n]}px)`, zIndex: n }}
        />
      ))}

      {/* places along the path */}
      {PLACES.map((p) => {
        const sx = p.at - cam;
        if (sx < -200 || sx > vw + 200) return null;
        const active = near?.id === p.id;
        return (
          <div key={p.id} className="pointer-events-none absolute" style={{ left: sx, top: `${GROUND_Y * 100}%`, zIndex: 4, transform: "translate(-50%, -100%)" }}>
            <img src="/art/senior/shrine.webp" alt="" aria-hidden draggable={false} className="h-28 w-auto drop-shadow-[0_8px_10px_rgb(0_0_0/0.45)]" style={{ filter: active ? "none" : "brightness(0.82)" }} />
            {active && (
              <div className="absolute bottom-full left-1/2 mb-2 w-max -translate-x-1/2 rounded-full border border-line bg-panel/90 px-3 py-1 text-center">
                <span className="title block text-sm font-bold text-ink">{p.title}</span>
                <span className="block text-xs text-ink-dim">press Enter to visit</span>
              </div>
            )}
          </div>
        );
      })}

      {/* fireflies drifting through the valley (pale green — never gold) */}
      {flies.map((f, i) => {
        const sx = f.wx - cam * 0.92;
        if (sx < -20 || sx > vw + 20) return null;
        return (
          <span
            key={i}
            aria-hidden
            className="world-fly pointer-events-none absolute rounded-full"
            style={{ left: sx, top: `${f.y * 100}%`, width: f.size, height: f.size, background: "#d6ee8a", boxShadow: `0 0 ${f.size * 4}px ${f.size}px #d6ee8a`, zIndex: 4, animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s` }}
          />
        );
      })}

      {/* Gloam — the camera keeps it near the middle. A round, forward-facing creature: it doesn't mirror when it
          turns (that flips the lantern to the wrong side and looks broken); it just moves and its legs walk. */}
      <div className="pointer-events-none absolute" style={{ left: gloamScreenX, top: `${GROUND_Y * 100}%`, zIndex: 5, transform: "translate(-50%, -100%)" }}>
        <div className="relative drop-shadow-[0_12px_12px_rgb(0_0_0/0.5)]" style={{ animation: bob ? "gloam-bob 0.42s ease-in-out infinite" : undefined }}>
          <GloamSprite height={200} walking={bob} />
        </div>
      </div>

      {/* the accessible twin: a live description for screen readers, and on-screen hints */}
      <p className="sr-only" aria-live="polite">
        {near ? `At ${near.title}. Press Enter to visit it.` : `Walking the valley, ${Math.round((x / WORLD_W) * 100)} percent along.`}
      </p>
      <p className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 text-xs text-ink-dim/80" style={{ zIndex: 6 }}>
        ← → or A D to walk · click to go there · Enter at a shrine
      </p>

      <style>{`
        @keyframes gloam-bob { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }
        @keyframes world-fly { 0%{transform:translate(0,0);opacity:.3} 25%{opacity:.9} 50%{transform:translate(14px,-18px);opacity:.6} 75%{opacity:.9} 100%{transform:translate(0,0);opacity:.3} }
        .world-fly { animation-name: world-fly; animation-timing-function: ease-in-out; animation-iteration-count: infinite; }
      `}</style>
    </div>
  );
}
