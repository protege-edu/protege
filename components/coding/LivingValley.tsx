"use client";

import { useEffect, useRef } from "react";
import { useCalmMotion } from "@/lib/useCalmMotion";

/**
 * THE LAYER TRICK (lightweight) — brings a flat painted valley to life with code, cheaply enough for a school
 * Chromebook. The valley already ships as depth layers (journey-0..3: 0-1 opaque far planes, 2-3 alpha foreground),
 * so NO cutting is needed. We stack them and parallax each by its depth (far = slower, like JourneyWorld's
 * k = 0.55 + depth*0.45), add a slow Ken Burns breath, drifting fog, and fireflies — all with transforms/opacity
 * ONLY (GPU-composited, no layout thrash), one requestAnimationFrame loop, PAUSED when off-screen or the tab is
 * hidden, and fully still under reduced motion. Overscanned (scale > 1) so a shifting layer never reveals an edge.
 */
// the depth stack, as painted: the full opaque valley (journey-0, the same one the scene already used) + the two
// ALPHA foreground planes that parallax over it. journey-1 is an opaque plane that sits directly over journey-0 and
// is visually redundant in a stacked view, so it's omitted — no loss of richness, one fewer full-screen composite.
// Transform-only, so every layer rides the GPU compositor; the depth + ken-burns + fog + fireflies cost ~nothing.
const LAYERS = [
  { src: "/art/senior/journey-0-lit.webp", depth: 0.0, opacity: 0.72, base: 1.1 },
  { src: "/art/senior/journey-2-lit.webp", depth: 0.62, opacity: 1, base: 1.11 },
  { src: "/art/senior/journey-3-lit.webp", depth: 1.0, opacity: 1, base: 1.12 },
];

export function LivingValley({ className = "", fireflies = 10 }: { className?: string; fireflies?: number }) {
  const calm = useCalmMotion();
  const host = useRef<HTMLDivElement>(null);
  const layerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const fogRefs = useRef<(HTMLDivElement | null)[]>([]);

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
      // ease the pointer influence so it never snaps
      cmx += (mx - cmx) * 0.045;
      cmy += (my - cmy) * 0.045;
      // a gentle, non-linear idle breath (two slow sines so it never loops obviously)
      const driftX = Math.sin(t * 0.08) * 1.1 + Math.sin(t * 0.031) * 0.5;
      const driftY = Math.sin(t * 0.06 + 1) * 0.5;
      const zoom = 1 + (Math.sin(t * 0.035) * 0.5 + 0.5) * 0.035; // 1.000 → 1.035, very slow

      for (let i = 0; i < LAYERS.length; i++) {
        const L = LAYERS[i];
        const k = 0.4 + L.depth * 0.95; // near layers travel more = parallax depth
        const x = (driftX + cmx * 2.6) * k;
        const y = (driftY + cmy * 1.5) * k;
        const node = layerRefs.current[i];
        if (node) node.style.transform = `translate3d(${x.toFixed(3)}%, ${y.toFixed(3)}%, 0) scale(${(L.base * zoom).toFixed(4)})`;
      }
      // fog drifts the opposite way, slower
      for (let i = 0; i < fogRefs.current.length; i++) {
        const node = fogRefs.current[i];
        if (node) {
          const dir = i === 0 ? 1 : -1;
          node.style.transform = `translate3d(${(Math.sin(t * (0.02 + i * 0.01)) * 6 * dir).toFixed(2)}%, ${(Math.sin(t * 0.017 + i) * 2).toFixed(2)}%, 0)`;
        }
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
  }, [calm]);

  return (
    // No per-frame mask (that forces an offscreen buffer every frame): the top-fade is a cheap STATIC gradient
    // overlay below + CodingSky's own gradient, so the moving layers stay pure composited quads.
    <div ref={host} aria-hidden className={`absolute inset-0 overflow-hidden ${className}`} style={{ background: "#0b1310" }}>
      {LAYERS.map((L, i) => (
        <div
          key={L.src}
          ref={(n) => {
            layerRefs.current[i] = n;
          }}
          className="absolute inset-0 bg-cover bg-bottom bg-no-repeat"
          style={{ backgroundImage: `url(${L.src})`, opacity: L.opacity, transform: `scale(${L.base})`, willChange: calm ? undefined : "transform" }}
        />
      ))}
      {/* the depth fade, as a static (composited-once) gradient instead of a per-frame mask */}
      <div className="absolute inset-0" style={{ background: "linear-gradient(to top, transparent 0%, transparent 46%, rgba(11,19,16,0.55) 86%, #0b1310 100%)" }} />
      {/* two soft fog banks drifting across the mid-ground — soft via gradient alpha only (NO blur filter) */}
      {[0, 1].map((i) => (
        <div
          key={`fog${i}`}
          ref={(n) => {
            fogRefs.current[i] = n;
          }}
          className="absolute inset-x-[-25%] bottom-[10%] h-[40%]"
          style={{ background: `radial-gradient(55% 120% at ${i ? 70 : 30}% 55%, rgba(150,180,170,${i ? 0.1 : 0.13}) 0%, rgba(150,180,170,${i ? 0.05 : 0.06}) 35%, transparent 72%)`, willChange: calm ? undefined : "transform" }}
        />
      ))}
      {/* warm lantern breath low on the horizon */}
      <div className="absolute inset-0" style={{ background: "radial-gradient(120% 70% at 50% 114%, rgba(224,122,98,0.2), transparent 52%)" }} />
      {/* fireflies — deterministic positions, CSS keyframe drift (cheap, GPU) */}
      {!calm &&
        Array.from({ length: fireflies }).map((_, i) => (
          <span
            key={`ff${i}`}
            className="pointer-events-none absolute rounded-full"
            style={{
              left: `${6 + ((i * 37) % 88)}%`,
              top: `${44 + ((i * 23) % 42)}%`,
              width: 3,
              height: 3,
              background: "#ffcf8a",
              filter: "blur(0.5px)",
              animation: `lv-fly ${6 + (i % 5)}s ease-in-out ${i * 0.5}s infinite`,
            }}
          />
        ))}
      <style>{`@keyframes lv-fly{0%,100%{transform:translate3d(0,0,0);opacity:.15}50%{transform:translate3d(${8}px,-22px,0);opacity:.85}}`}</style>
    </div>
  );
}
