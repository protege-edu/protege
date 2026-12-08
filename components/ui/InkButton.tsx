"use client";

import { forwardRef, useState, type ButtonHTMLAttributes, type PointerEvent, type ReactNode } from "react";
import { seedOf, wobblyRect } from "@/lib/ui/wobble";
import { useCalmMotion } from "@/lib/useCalmMotion";
import { useSize } from "./Cut";

type Variant = "primary" | "quiet" | "ghost";
type Size = "md" | "lg";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  children: ReactNode;
}

/**
 * Protégé's button: a piece of cut paper, LIT like a lantern-pane.
 *   primary: Gloam's colour on a darker layer (real depth); a warm glow that swells as you lean in (hover), a
 *            lit sheen across the top as if lantern-light falls on it, and a spark or two when you press it down.
 *   quiet:   a hand-drawn outline that warms and fills on hover.
 *   ghost:   just words, with a hand-drawn underline on hover.
 * A tap sends a ripple of moonlight through the paper AND throws a couple of warm sparks (the press has weight).
 * Keyboard focus draws a moonlight outline on the same cut edge. All the light is decoration — the glow never
 * uses lantern-gold (that only ever means understanding). Movement + sparks stop under reduced motion.
 */
export const InkButton = forwardRef<HTMLButtonElement, Props>(function InkButton({ variant = "primary", size = "md", children, className = "", onPointerDown, disabled, type = "button", ...rest }, ref) {
  const [box, { w, h }] = useSize<HTMLSpanElement>();
  const calm = useCalmMotion();
  const [ripples, setRipples] = useState<{ id: number; x: number; y: number }[]>([]);
  const [sparks, setSparks] = useState<{ id: number; x: number; y: number; dx: number; dy: number }[]>([]);
  const seed = seedOf(typeof children === "string" ? children : variant);
  const depth = variant === "primary" ? 4 : 0;
  const radius = size === "lg" ? 14 : 11;
  const shape = w && h ? wobblyRect(w, h, { radius, wobble: 1.4, seed }) : "";
  const ring = w && h ? wobblyRect(w, h, { radius, wobble: 1.4, seed, inset: 5 }) : "";
  const clip = `cut-${seed}`;
  const lit = `lit-${seed}`;

  const press = (e: PointerEvent<HTMLButtonElement>) => {
    onPointerDown?.(e);
    if (calm || disabled) return;
    const r = e.currentTarget.getBoundingClientRect();
    const id = performance.now();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    setRipples((xs) => [...xs.slice(-2), { id, x, y }]);
    setTimeout(() => setRipples((xs) => xs.filter((p) => p.id !== id)), 700);
    // a couple of warm sparks fly up and out from where you pressed — the press has weight
    if (variant === "primary") {
      const n = 4;
      const made = Array.from({ length: n }, (_, i) => {
        const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.5 + (((id + i) % 7) - 3) * 0.06;
        const d = 16 + ((id + i * 13) % 12);
        return { id: id + i + 1, x, y, dx: Math.cos(a) * d, dy: Math.sin(a) * d };
      });
      setSparks((xs) => [...xs.slice(-8), ...made]);
      setTimeout(() => setSparks((xs) => xs.filter((p) => !made.some((m) => m.id === p.id))), 650);
    }
  };

  const pad = size === "lg" ? "min-h-13 px-8 text-md" : "min-h-11 px-5 text-sm";
  const ink = variant === "primary" ? "text-accent-ink" : "text-ink";
  // the warm glow (accent, never lantern-gold) sits behind a primary button and SWELLS on hover; a tiny lift too
  const glow =
    variant === "primary" && !disabled
      ? "shadow-[0_5px_18px_-7px_color-mix(in_srgb,var(--t-accent)_55%,transparent)] transition-[box-shadow,transform] duration-200 ease-out hover:shadow-[0_10px_30px_-6px_color-mix(in_srgb,var(--t-accent)_78%,transparent)]" +
        (calm ? "" : " hover:-translate-y-px")
      : "";

  return (
    <button
      ref={ref}
      // a plain button unless it says type="submit" (inside a form, a button would submit it by default)
      type={type}
      disabled={disabled}
      onPointerDown={press}
      className={`group relative inline-flex max-w-full shrink-0 cursor-pointer items-center justify-center text-center font-bold outline-none select-none disabled:cursor-not-allowed disabled:opacity-45 ${pad} ${ink} ${glow} ${className}`}
      style={{ marginBottom: depth, borderRadius: radius }}
      {...rest}
    >
      <span ref={box} aria-hidden="true" className="absolute inset-0">
        {shape && (
          <svg className="absolute overflow-visible" style={{ left: 0, top: 0, width: w, height: h + depth }} viewBox={`0 0 ${w} ${h + depth}`}>
            <defs>
              <clipPath id={clip}>
                <path d={shape} />
              </clipPath>
              {/* the lit sheen: lantern-light falling from above, shading into the bottom — turns a flat fill into a pane */}
              <linearGradient id={lit} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#fff6e2" stopOpacity="0.34" />
                <stop offset="0.42" stopColor="#fff6e2" stopOpacity="0" />
                <stop offset="0.8" stopColor="#1a0b05" stopOpacity="0" />
                <stop offset="1" stopColor="#1a0b05" stopOpacity="0.18" />
              </linearGradient>
            </defs>
            {/* focus: a moonlight outline around the cut edge */}
            <path d={ring} fill="none" stroke="var(--t-focus)" strokeWidth={2.5} className="opacity-0 group-focus-visible:opacity-100" />
            {variant === "primary" && <path d={shape} transform={`translate(0 ${depth})`} fill="var(--t-accent-deep, var(--t-accent-hover))" />}
            <g className={`transition-transform duration-100 ease-out ${variant === "primary" && !disabled ? "group-active:translate-y-[3px]" : ""}`}>
              {variant === "primary" && (
                <>
                  <path d={shape} fill="var(--t-accent)" className="transition-[fill] duration-150 group-hover:fill-[var(--t-accent-hover)]" />
                  {/* the lit pane + a bright top-edge rim */}
                  <path d={shape} fill={`url(#${lit})`} />
                  <path d={ring} fill="none" stroke="#fff3da" strokeWidth={1} strokeOpacity={0.35} strokeDasharray={w ? `${w * 0.5} ${w * 2}` : undefined} />
                </>
              )}
              {variant === "quiet" && (
                <>
                  {/* a faint lit pane at rest, so it reads as a carved piece of lantern-paper, not an empty form outline */}
                  <path d={shape} fill="var(--t-chip)" fillOpacity={0.42} stroke="var(--t-line)" strokeWidth={1.5} />
                  {/* leaning in warms the fill and sharpens the edge (opacity animates reliably; fill-opacity utilities don't exist here) */}
                  <path d={shape} fill="var(--t-chip)" stroke="var(--t-ink-dim)" strokeWidth={1.5} className="opacity-0 transition-opacity duration-150 group-hover:opacity-60" />
                  {/* lantern-light falls across the top */}
                  <path d={shape} fill={`url(#${lit})`} opacity={0.7} />
                </>
              )}
              {variant === "ghost" && <path d={`M6 ${h - 9} Q ${w / 2} ${h - 6.5} ${w - 6} ${h - 9.5}`} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" className="opacity-0 transition-opacity group-hover:opacity-60" />}
              <g clipPath={`url(#${clip})`}>
                {ripples.map((r) => (
                  <circle key={r.id} cx={r.x} cy={r.y} r={4} fill="var(--t-moon, #8ec5dc)" className="ink-ripple" style={{ transformOrigin: `${r.x}px ${r.y}px` }} />
                ))}
              </g>
            </g>
          </svg>
        )}
      </span>
      {/* warm press-sparks, flying free of the cut edge */}
      {sparks.map((s) => (
        <span
          key={s.id}
          aria-hidden="true"
          className="ink-spark pointer-events-none absolute z-10 h-[3px] w-[3px] rounded-full bg-[#ffdca6]"
          style={{ left: s.x, top: s.y, ["--dx" as string]: `${s.dx}px`, ["--dy" as string]: `${s.dy}px` }}
        />
      ))}
      <span className={`relative transition-transform duration-100 ease-out ${variant === "primary" && !disabled ? "group-active:translate-y-[3px]" : ""}`}>{children}</span>
    </button>
  );
});
