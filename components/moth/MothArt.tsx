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
}: {
  species: string;
  /** the catch's morph seed; 0 for a neutral/base look */
  seed?: number;
  size?: number;
  silhouette?: boolean;
  flutter?: boolean;
}) {
  const [noArt, setNoArt] = useState(false);
  const box = { width: size, height: size, display: "inline-block" } as const;

  if (silhouette) {
    return <span aria-hidden style={box} dangerouslySetInnerHTML={{ __html: mothSvg(species, { silhouette: true, size }) }} />;
  }
  if (noArt) {
    return <span className={flutter ? "moth-flutter" : undefined} aria-hidden style={box} dangerouslySetInnerHTML={{ __html: mothSvg(species, { seed, size }) }} />;
  }
  return (
    <img
      src={`/art/moths/${species}.webp`}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      onError={() => setNoArt(true)}
      className={flutter ? "moth-flutter" : undefined}
      style={{ width: size, height: size, objectFit: "contain", filter: morphFilter(seed) }}
    />
  );
}
