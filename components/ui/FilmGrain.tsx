"use client";

/**
 * The painted frame: a fine film grain + a soft edge vignette laid over a student screen, so the whole thing
 * reads as one hand-painted scene rather than UI floating on an image. Both are tiny, static (no flicker, so it
 * stays calm and cheap on a Chromebook), and pointer-transparent. Lives above the world but below the words.
 *
 * The grain is an inline SVG noise tile (no file, no licence); `mix-blend-mode: soft-light` lets it sit INTO the
 * painting instead of as a grey haze. Kept very low so it never touches text contrast.
 */
const GRAIN =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='160' height='160' filter='url(%23n)'/></svg>`,
  );

export function FilmGrain({ z = "" }: { z?: string }) {
  return (
    <>
      <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${z} opacity-[0.05] mix-blend-soft-light`} style={{ backgroundImage: `url("${GRAIN}")`, backgroundSize: "160px 160px" }} />
      <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${z}`} style={{ background: "radial-gradient(130% 120% at 50% 42%, transparent 52%, rgba(6,5,14,0.28) 88%, rgba(6,5,14,0.5) 100%)" }} />
    </>
  );
}
