"use client";

import { useEffect, useRef } from "react";
import { motion } from "motion/react";
import { useCalmMotion } from "@/lib/useCalmMotion";

/**
 * The /coding closing scene — the painted Japanese temple courtyard, now a TRUE PARALLAX DIORAMA. The single
 * painting was split by depth (art/layers.py: Depth Anything V2 + feathered bands + OpenCV inpaint of the hidden
 * regions) into four planes: far (sky + moon + pagoda), mid, near, and the foreground (the two cherry trees, the
 * near lanterns, the stone path). Each plane drifts at its own speed on a slow idle breath + a touch of pointer
 * parallax, so the courtyard has real depth. The two dojo-guardian ninjas stand ON the path in front; cherry petals
 * fall to the ground. Transform/opacity only (GPU), one rAF loop, paused off-screen / hidden tab, still under
 * reduce-motion, feathered into the page at the top so it never looks pasted.
 */
const TOP_FEATHER = { maskImage: "linear-gradient(to bottom, transparent 0%, #000 15%, #000 100%)", WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, #000 15%, #000 100%)" } as React.CSSProperties;

// back (far) to front; depth drives the parallax speed. The far plane sets the height (h-auto); the rest overlay it.
const TEMPLE = [
  { src: "/art/coding/temple-0-lit.webp", depth: 0.0 },
  { src: "/art/coding/temple-1-lit.webp", depth: 0.38 },
  { src: "/art/coding/temple-2-lit.webp", depth: 0.72 },
  { src: "/art/coding/temple-3-lit.webp", depth: 1.0 },
];

const PETALS = Array.from({ length: 12 }, (_, i) => ({
  left: (i * 37 + 5) % 95,
  delay: (i % 6) * 1.1,
  dur: 7 + (i % 5) * 1.4,
  drift: i % 2 === 0 ? 4 : -4,
  size: 6 + (i % 3) * 2,
  spin: i % 2 === 0 ? 190 : -210,
}));

export function DuelingNinjas() {
  const calm = useCalmMotion();
  const host = useRef<HTMLDivElement>(null);
  const layerRefs = useRef<(HTMLImageElement | null)[]>([]);
  const fgRef = useRef<HTMLDivElement>(null);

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
      cmx += (mx - cmx) * 0.05;
      cmy += (my - cmy) * 0.05;
      const driftX = Math.sin(t * 0.09) * 0.7 + Math.sin(t * 0.033) * 0.35;
      const driftY = Math.sin(t * 0.06 + 1) * 0.3;
      const zoom = 1 + (Math.sin(t * 0.04) * 0.5 + 0.5) * 0.02;
      for (let i = 0; i < TEMPLE.length; i++) {
        const d = TEMPLE[i].depth;
        const k = 0.3 + d * 0.95;
        const x = (driftX + cmx * 2.2) * k;
        const y = (driftY + cmy * 1.0) * k;
        const node = layerRefs.current[i];
        if (node) node.style.transform = `translate3d(${x.toFixed(3)}%, ${y.toFixed(3)}%, 0) scale(${(1.02 + d * 0.02 + (zoom - 1)).toFixed(4)})`;
      }
      // the ninjas sit on the foreground plane and parallax a touch more
      if (fgRef.current) fgRef.current.style.transform = `translate3d(${((driftX + cmx * 2.2) * 1.15).toFixed(3)}%, 0, 0)`;
      raf = requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(
      ([e]) => {
        onScreen = e.isIntersecting;
        if (onScreen && !document.hidden && !raf) raf = requestAnimationFrame(tick);
      },
      { threshold: 0.02 },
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
    <motion.section
      aria-hidden
      className="relative w-full overflow-hidden"
      initial={calm ? false : { opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 1.6, ease: "easeInOut" }}
    >
      <div ref={host} className="relative w-full" style={TOP_FEATHER}>
        {/* the four depth planes. The far plane (h-auto) sets the height; the rest overlay it exactly. */}
        {TEMPLE.map((L, i) => {
          const common = {
            ref: (n: HTMLImageElement | null) => {
              layerRefs.current[i] = n;
            },
            src: L.src,
            draggable: false,
            style: { transform: `scale(${(1.02 + L.depth * 0.02).toFixed(3)})`, willChange: calm ? undefined : "transform" } as React.CSSProperties,
          };
          // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
          return i === 0 ? <img key={L.src} {...common} alt="" className="block h-auto w-full select-none" /> : <img key={L.src} {...common} alt="" className="absolute inset-0 h-full w-full select-none object-cover" />;
        })}

        {/* cherry petals drifting to the courtyard ground */}
        {!calm &&
          PETALS.map((p, i) => (
            <motion.span
              key={i}
              className="pointer-events-none absolute"
              style={{ left: `${p.left}%`, width: p.size, height: p.size * 0.74, borderRadius: "60% 0 60% 0", background: "linear-gradient(135deg, #f9cfe0, #e986ad)", zIndex: 5 }}
              initial={{ top: "-3%", opacity: 0 }}
              animate={{ top: ["-3%", "93%"], x: [0, `${p.drift * 6}px`, 0], rotate: [0, p.spin], opacity: [0, 0.9, 0.9, 0] }}
              transition={{ duration: p.dur, delay: p.delay, repeat: Infinity, ease: "easeIn", x: { duration: p.dur / 2, repeat: Infinity, ease: "easeInOut" }, opacity: { duration: p.dur, repeat: Infinity, times: [0, 0.1, 0.82, 1] } }}
            />
          ))}

        {/* the two dojo-guardian ninjas, on the foreground plane (parallax a touch more than the trees) */}
        <div ref={fgRef} className="absolute inset-0" style={{ zIndex: 6, willChange: calm ? undefined : "transform" }}>
          <Guardian src="/art/coding/ninja2-left.webp" side="left" calm={calm} delay={0} />
          <Guardian src="/art/coding/ninja2-right.webp" side="right" calm={calm} delay={0.6} />
        </div>
      </div>
    </motion.section>
  );
}

function Guardian({ src, side, calm, delay }: { src: string; side: "left" | "right"; calm: boolean; delay: number }) {
  const pos = side === "left" ? "left-[8%] sm:left-[13%]" : "right-[8%] sm:right-[13%]";
  return (
    <div className={`absolute bottom-[2%] ${pos} aspect-[3/4] h-[42%] sm:h-[48%]`}>
      <span className="absolute bottom-[1%] left-1/2 h-[5%] w-[58%] -translate-x-1/2 rounded-[50%]" style={{ background: "radial-gradient(ellipse, rgba(0,0,0,0.5), transparent 70%)", filter: "blur(3px)" }} />
      <motion.img
        src={src}
        alt=""
        draggable={false}
        className="absolute inset-0 h-full w-full object-contain object-bottom drop-shadow-[0_4px_8px_rgba(0,0,0,0.42)]"
        style={{ transformOrigin: "50% 100%" }}
        animate={calm ? {} : { rotate: [-0.6, 0.6, -0.6] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut", delay }}
      />
    </div>
  );
}
