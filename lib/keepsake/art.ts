/**
 * A keepsake: a small brass charm that forges onto Gloam's lantern cord when the student explains an idea CLEARLY
 * (see lib/game engine `forgedKeepsakes`). Drawn in code, seeded from the idea — a well-loved, slightly tarnished
 * brass token, never a shiny charm-bracelet bead (the senior "keyring" register). Lantern-GOLD, because a keepsake
 * IS understanding; it's the one thing on the cord, and it's permanent and private.
 */

function stream(seed: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    h >>>= 0;
    return h / 4294967296;
  };
}

// brass, a touch tarnished — not the understanding METER (that's the lantern flame); a charm is a kept trophy
const BRASS = "#d8b25a";
const BRASS_HI = "#f2dc97";
const BRASS_LO = "#8a6a2c";
const PATINA = "#6f7a52";

/** how it was won, from the turn's data — tints the engraving so 40 charms don't read identically */
export type WonHow = "clear" | "crack" | "boss" | "rival" | "hard";

export function keepsakeSvg(seed: number, won: WonHow = "clear", size = 56): string {
  const rng = stream(`${seed}:${won}`);
  const uid = `k${seed}-${won}`;
  // one of a few honest brass silhouettes, seeded so an idea is always the same charm
  const shape = Math.floor(rng() * 5);
  const w = 20 + rng() * 4;
  const body = [
    `<circle cx="30" cy="34" r="${w}"/>`, // disc
    `<path d="M30,${34 - w} C ${30 + w},${34 - w * 0.2} ${30 + w * 0.6},${34 + w} 30,${34 + w} C ${30 - w * 0.6},${34 + w} ${30 - w},${34 - w * 0.2} 30,${34 - w} Z"/>`, // teardrop
    `<path d="M${30 - w},${34 - w * 0.7} H ${30 + w} V ${30} Q 30,${34 + w} ${30 - w},30 Z"/>`, // shield
    `<path d="M30,${34 - w} ${[0, 1, 2, 3, 4, 5].map((k) => { const a = (k / 6) * Math.PI * 2 - Math.PI / 2; return `L ${(30 + Math.cos(a) * w).toFixed(1)},${(34 + Math.sin(a) * w).toFixed(1)}`; }).join(" ")} Z"/>`, // hexagon-ish
    `<path d="M${30 - w},34 A ${w},${w} 0 1 1 ${30 + w * 0.3},${34 - w} A ${w * 0.8},${w * 0.8} 0 1 0 ${30 - w},34 Z"/>`, // crescent
  ][shape];

  // a small engraving: a notch / dot cluster / line, flavoured by how it was won
  const mark =
    won === "crack"
      ? `<path d="M30,${34 - w * 0.5} l -3,8 l 4,3 l -2,6" stroke="${BRASS_LO}" stroke-width="1.4" fill="none" stroke-linecap="round"/>` // a hairline crack
      : won === "boss"
        ? `<circle cx="30" cy="34" r="${w * 0.45}" fill="none" stroke="${BRASS_LO}" stroke-width="1.6"/><circle cx="30" cy="34" r="1.6" fill="${BRASS_LO}"/>` // an eye/seal
        : won === "rival"
          ? `<path d="M${30 - w * 0.4},${34 - w * 0.3} L ${30 + w * 0.4},${34 + w * 0.4} M ${30 + w * 0.4},${34 - w * 0.3} L ${30 - w * 0.4},${34 + w * 0.4}" stroke="${BRASS_LO}" stroke-width="1.5" stroke-linecap="round"/>` // crossed (beaten)
          : won === "hard"
            ? Array.from({ length: 3 }, (_, k) => `<circle cx="${28 + k * 2}" cy="${34}" r="1.3" fill="${BRASS_LO}"/>`).join("") // three dots (hard-won)
            : `<line x1="${30 - w * 0.5}" y1="34" x2="${30 + w * 0.5}" y2="34" stroke="${BRASS_LO}" stroke-width="1.4" stroke-linecap="round"/>`; // a clean bar (clear)

  const tarnish = rng() > 0.5 ? `<path d="M${30 - w * 0.6},${34 + w * 0.5} q ${w * 0.4},6 ${w * 0.9},2" stroke="${PATINA}" stroke-width="1.2" fill="none" opacity="0.4"/>` : "";

  return `<svg viewBox="0 0 60 64" width="${size}" height="${Math.round((size * 64) / 60)}" xmlns="http://www.w3.org/2000/svg" role="img">
  <defs>
    <linearGradient id="br-${uid}" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0%" stop-color="${BRASS_HI}"/>
      <stop offset="55%" stop-color="${BRASS}"/>
      <stop offset="100%" stop-color="${BRASS_LO}"/>
    </linearGradient>
  </defs>
  <path d="M30,4 a5,5 0 1 1 -0.1,0 M30,9 L30,14" fill="none" stroke="${BRASS_LO}" stroke-width="2.4"/>
  <circle cx="30" cy="8" r="4.2" fill="none" stroke="${BRASS}" stroke-width="2.4"/>
  <g fill="url(#br-${uid})" stroke="${BRASS_LO}" stroke-width="1.2">${body}</g>
  ${mark}
  ${tarnish}
</svg>`;
}
