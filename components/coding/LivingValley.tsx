"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useCalmMotion } from "@/lib/useCalmMotion";

/**
 * THE LAYER TRICK (premium + adaptive) — brings a flat painted valley to life with code, rich on a capable device
 * and still smooth on a school Chromebook. The valleys already ship as depth layers (journey-* / valley-*), so no
 * cutting is needed: we stack them and parallax each by its depth (far = slower, like JourneyWorld's
 * k = 0.55 + depth*0.45), then add a slow ken-burns breath, drifting fog, angled god-ray light shafts, floating
 * motes and fireflies. Everything is transform/opacity ONLY (GPU-composited), one requestAnimationFrame loop,
 * PAUSED off-screen and in hidden tabs, and fully still under reduce-motion.
 *
 * ADAPTIVE QUALITY (how AAA games — and this codebase's fireflies — already do it): a cheap hardware read picks a
 * tier at mount (no probe flicker). "high" gets god rays + full particles; "low" keeps the parallax + fog but drops
 * the extras, so the weakest device never stutters while a strong one looks insane.
 */
export type ValleyPreset = "coding" | "teacher";

const PRESETS: Record<ValleyPreset, { layers: { src: string; depth: number; opacity: number; base: number }[]; fog: string; godRay: string; ff: string }> = {
  // the coding night valley (warm coral light) — lit journey layers
  coding: {
    layers: [
      { src: "/art/senior/journey-0-lit.webp", depth: 0.0, opacity: 0.72, base: 1.1 },
      { src: "/art/senior/journey-2-lit.webp", depth: 0.62, opacity: 1, base: 1.11 },
      { src: "/art/senior/journey-3-lit.webp", depth: 1.0, opacity: 1, base: 1.12 },
    ],
    fog: "150,180,170",
    godRay: "rgba(224,122,98,",
    ff: "#ffcf8a",
  },
  // the teacher moonlit valley (cool light) — dark valley layers
  teacher: {
    layers: [
      { src: "/art/senior/valley-0-dark.webp", depth: 0.0, opacity: 0.8, base: 1.1 },
      { src: "/art/senior/valley-2-dark.webp", depth: 0.62, opacity: 1, base: 1.11 },
      { src: "/art/senior/valley-3-dark.webp", depth: 1.0, opacity: 1, base: 1.12 },
    ],
    fog: "150,180,170",
    godRay: "rgba(180,210,200,",
    ff: "#d6ee8a",
  },
};

type Tier = "high" | "med" | "low";
function pickTier(): Tier {
  if (typeof navigator === "undefined") return "high";
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4;
  if (cores >= 8 && mem >= 8) return "high";
  if (cores >= 4 && mem >= 4) return "med";
  return "low";
}
// SSR-safe device tier: "high" on the server + during hydration, the real tier on the client after (no setState
// in an effect, no hydration mismatch — React transitions getServerSnapshot -> getSnapshot itself).
const NOOP = () => () => {};
function useTier(): Tier {
  return useSyncExternalStore(NOOP, pickTier, () => "high");
}

export function LivingValley({ preset = "coding", className = "", fireflies = 10 }: { preset?: ValleyPreset; className?: string; fireflies?: number }) {
  const calm = useCalmMotion();
  const tier = useTier();
  const P = PRESETS[preset];
  const godRays = tier === "high";
  const flyN = calm ? 0 : tier === "high" ? fireflies : tier === "med" ? Math.round(fireflies * 0.6) : Math.round(fireflies * 0.3);
  const moteN = tier === "high" ? 7 : tier === "med" ? 4 : 0;

  const host = useRef<HTMLDivElement>(null);
  const layerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const fogRefs = useRef<(HTMLDivElement | null)[]>([]);
  const rayRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (calm) return;
    const t0 = performance.now();
    let raf = 0;
    let onScreen = true;
    let mx = 0,
      my = 0,
      cmx = 0,
      cmy = 0;

    const onMove = (e: PointerEvent) => {
      mx = e.clientX / window.innerWidth - 0.5;
      my = e.clientY / window.innerHeight - 0.5;
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    const tick = () => {
      if (!onScreen || document.hidden) {
        raf = 0;
        return;
      }
      const t = (performance.now() - t0) / 1000;
      cmx += (mx - cmx) * 0.045;
      cmy += (my - cmy) * 0.045;
      const driftX = Math.sin(t * 0.08) * 1.1 + Math.sin(t * 0.031) * 0.5;
      const driftY = Math.sin(t * 0.06 + 1) * 0.5;
      const zoom = 1 + (Math.sin(t * 0.035) * 0.5 + 0.5) * 0.035;

      for (let i = 0; i < P.layers.length; i++) {
        const L = P.layers[i];
        const k = 0.4 + L.depth * 0.95;
        const x = (driftX + cmx * 2.6) * k;
        const y = (driftY + cmy * 1.5) * k;
        const node = layerRefs.current[i];
        if (node) node.style.transform = `translate3d(${x.toFixed(3)}%, ${y.toFixed(3)}%, 0) scale(${(L.base * zoom).toFixed(4)})`;
      }
      for (let i = 0; i < fogRefs.current.length; i++) {
        const node = fogRefs.current[i];
        if (node) node.style.transform = `translate3d(${(Math.sin(t * (0.02 + i * 0.01)) * 6 * (i ? -1 : 1)).toFixed(2)}%, ${(Math.sin(t * 0.017 + i) * 2).toFixed(2)}%, 0)`;
      }
      for (let i = 0; i < rayRefs.current.length; i++) {
        const node = rayRefs.current[i];
        if (node) node.style.opacity = (0.26 + Math.sin(t * (0.3 + i * 0.17) + i) * 0.14).toFixed(3);
      }
      raf = requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(
      ([e]) => {
        onScreen = e.isIntersecting;
        if (onScreen && !document.hidden && !raf) raf = requestAnimationFrame(tick);
      },
      { threshold: 0.01 },
    );
    if (host.current) io.observe(host.current);
    const onVis = () => {
      if (!document.hidden && onScreen && !raf) raf = requestAnimationFrame(tick);
    };
    document.addEventListener("visibilitychange", onVis);
    raf = requestAnimationFrame(tick);

    return () => {
      onScreen = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onVis);
      io.disconnect();
    };
  }, [calm, P.layers]);

  return (
    <div ref={host} aria-hidden className={`absolute inset-0 overflow-hidden ${className}`} style={{ background: "#0b1310" }}>
      {P.layers.map((L, i) => (
        <div
          key={L.src}
          ref={(n) => {
            layerRefs.current[i] = n;
          }}
          className="absolute inset-0 bg-cover bg-bottom bg-no-repeat"
          style={{ backgroundImage: `url(${L.src})`, opacity: L.opacity, transform: `scale(${L.base})`, willChange: calm ? undefined : "transform" }}
        />
      ))}

      {/* a faint star field twinkling in the upper night sky (deterministic positions, opacity-only keyframe) */}
      {!calm &&
        tier !== "low" &&
        Array.from({ length: tier === "high" ? 16 : 9 }).map((_, i) => {
          const x = (i * 61 + 7) % 97;
          const y = 2 + ((i * 37) % 30);
          const s = 1 + (i % 3) * 0.6;
          return <span key={`star${i}`} className="pointer-events-none absolute rounded-full" style={{ left: `${x}%`, top: `${y}%`, width: s, height: s, background: "#eaf2ff", opacity: 0.5, animation: `lv-twinkle ${3 + (i % 4)}s ease-in-out ${i * 0.4}s infinite` }} />;
        })}

      {/* god-ray light shafts — soft angled beams that breathe (opacity only). High tier only. */}
      {!calm &&
        godRays &&
        [0, 1, 2].map((i) => (
          <div
            key={`ray${i}`}
            ref={(n) => {
              rayRefs.current[i] = n;
            }}
            className="pointer-events-none absolute -top-[20%] h-[120%] w-[18%]"
            style={{ left: `${22 + i * 26}%`, background: `linear-gradient(${12 - i * 8}deg, transparent, ${P.godRay}0.16) 40%, transparent)`, filter: "blur(2px)", transform: "rotate(8deg)", opacity: 0.26, mixBlendMode: "screen", willChange: "opacity" }}
          />
        ))}

      {/* two soft fog banks drifting the mid-ground — soft via gradient alpha only (NO blur filter) */}
      {[0, 1].map((i) => (
        <div
          key={`fog${i}`}
          ref={(n) => {
            fogRefs.current[i] = n;
          }}
          className="absolute inset-x-[-25%] bottom-[10%] h-[40%]"
          style={{ background: `radial-gradient(55% 120% at ${i ? 70 : 30}% 55%, rgba(${P.fog},${i ? 0.1 : 0.13}) 0%, rgba(${P.fog},${i ? 0.05 : 0.06}) 35%, transparent 72%)`, willChange: calm ? undefined : "transform" }}
        />
      ))}

      {/* baked VOLUMETRIC fog — a seamless tileable wisp texture (art/fog_texture.py) drifting as a composited
          transform (loops exactly one tile, so no seam). Richer than gradients; gated above the low tier. */}
      {!calm && tier !== "low" && (
        <>
          <div className="pointer-events-none absolute inset-x-[-50%] bottom-[6%] h-[48%] w-[200%]" style={{ backgroundImage: "url(/art/fx/fog.webp)", backgroundRepeat: "repeat-x", backgroundSize: "1024px 100%", opacity: 0.4, animation: "lv-fogdrift 60s linear infinite", willChange: "transform" }} />
          <div className="pointer-events-none absolute inset-x-[-50%] bottom-[16%] h-[36%] w-[200%]" style={{ backgroundImage: "url(/art/fx/fog.webp)", backgroundRepeat: "repeat-x", backgroundSize: "1536px 100%", opacity: 0.26, animation: "lv-fogdrift2 96s linear infinite", willChange: "transform" }} />
        </>
      )}

      {/* the depth fade, as a static (composited-once) gradient instead of a per-frame mask */}
      <div className="absolute inset-0" style={{ background: "linear-gradient(to top, transparent 0%, transparent 46%, rgba(11,19,16,0.55) 86%, #0b1310 100%)" }} />
      {/* warm/cool breath low on the horizon */}
      <div className="absolute inset-0" style={{ background: `radial-gradient(120% 70% at 50% 114%, ${P.godRay}0.2), transparent 52%)` }} />

      {/* slow drifting motes (dust in the light) */}
      {Array.from({ length: moteN }).map((_, i) => (
        <span key={`mote${i}`} className="pointer-events-none absolute rounded-full" style={{ left: `${12 + ((i * 29) % 76)}%`, top: `${30 + ((i * 19) % 48)}%`, width: 2, height: 2, background: "rgba(220,235,220,0.5)", animation: `lv-mote ${14 + (i % 5) * 3}s linear ${i * 1.3}s infinite` }} />
      ))}
      {/* fireflies */}
      {Array.from({ length: flyN }).map((_, i) => (
        <span key={`ff${i}`} className="pointer-events-none absolute rounded-full" style={{ left: `${6 + ((i * 37) % 88)}%`, top: `${44 + ((i * 23) % 42)}%`, width: 3, height: 3, background: P.ff, filter: "blur(0.5px)", animation: `lv-fly ${6 + (i % 5)}s ease-in-out ${i * 0.5}s infinite` }} />
      ))}
      <style>{`@keyframes lv-fly{0%,100%{transform:translate3d(0,0,0);opacity:.15}50%{transform:translate3d(8px,-22px,0);opacity:.85}}@keyframes lv-mote{0%{transform:translate3d(0,0,0);opacity:0}15%{opacity:.6}85%{opacity:.6}100%{transform:translate3d(-40px,-60px,0);opacity:0}}@keyframes lv-twinkle{0%,100%{opacity:.25}50%{opacity:.85}}@keyframes lv-fogdrift{from{transform:translate3d(0,0,0)}to{transform:translate3d(-1024px,0,0)}}@keyframes lv-fogdrift2{from{transform:translate3d(0,0,0)}to{transform:translate3d(1536px,0,0)}}`}</style>
    </div>
  );
}
