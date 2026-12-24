"use client";

import { useState } from "react";
import { morphFilter, mothSvg } from "@/lib/moth/art";

/**
 * One moth, at a given morph. Shows the realistic painted specimen (public/art/moths/<species>.webp) recoloured
 * by its morph; if that image is missing it falls back to the code-drawn one, so the board never breaks. A
 * silhouette is always the code-drawn shape in the dark — the shape teases without spoiling the colours.
 */
export function MothArt({
  species,
  seed = 0,
  size = 96,
  silhouette = false,
  flutter = false,
  fast = false,
}: {
  species: string;
  /** the catch's morph seed; 0 for a neutral/base look */
  seed?: number;
  size?: number;
  silhouette?: boolean;
  /** a gentle perched wing-beat */
  flutter?: boolean;
  /** hard, fast wing-beats — a moth in flight (overrides flutter) */
  fast?: boolean;
}) {
  const [noArt, setNoArt] = useState(false);
  const box = { width: size, height: size, display: "inline-block" } as const;
  const wing = fast ? "moth-fly" : flutter ? "moth-flutter" : undefined;

  if (silhouette) {
    return <span aria-hidden style={box} dangerouslySetInnerHTML={{ __html: mothSvg(species, { silhouette: true, size }) }} />;
  }
  if (noArt) {
    return <span className={wing} aria-hidden style={box} dangerouslySetInnerHTML={{ __html: mothSvg(species, { seed, size }) }} />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- dynamic per-moth filter + onError fallback to SVG + wing animation; next/image doesn't fit
    <img
      src={`/art/moths/${species}.webp`}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      onError={() => setNoArt(true)}
      className={wing}
      style={{ width: size, height: size, objectFit: "contain", filter: morphFilter(seed) }}
    />
  );
}
