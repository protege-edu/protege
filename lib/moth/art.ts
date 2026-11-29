import type { Rarity } from "./catalog";

/**
 * Every moth is DRAWN IN CODE (like the candles and keepsakes) — no art pipeline, and deterministic from its id,
 * so one moth looks the same on every student's board (fair, and cacheable). Refined and minimal on purpose:
 * a clean symmetric silhouette, a muted dusk palette, one accent marking, a soft lantern glow — disciplined so
 * it reads premium, never busy/vibe-coded. Rarer moths earn a little more (a warm lantern kiss, a few shimmers).
 *
 * `mothSvg` returns a self-contained SVG string. It's our own generated markup from a fixed id (no user input),
 * so rendering it via dangerouslySetInnerHTML is safe. The React wrapper adds the idle flutter.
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

// [wing fill, wing edge, pale accent, body] — all dusky, so the set hangs together like one night
const PALETTES = [
  { wing: "#44557d", edge: "#2a3a4d", accent: "#d3dcf2", body: "#1b2238" },
  { wing: "#5d4a6e", edge: "#3b2d49", accent: "#ecdcf3", body: "#271c33" },
  { wing: "#6f5e3e", edge: "#4a3d26", accent: "#f2e8d0", body: "#2d2617" },
  { wing: "#3e5f56", edge: "#264a40", accent: "#d1f2e6", body: "#172d27" },
  { wing: "#6b3f4b", edge: "#492630", accent: "#f2d2db", body: "#311820" },
  { wing: "#4a4f66", edge: "#2d3145", accent: "#dde0ef", body: "#1c1f2e" },
];

const LANTERN = "#f4c66a"; // the warm kiss on rarer wings — a highlight, never the understanding meter

export interface MothLook {
  /** the silhouette, shown dark on the board until the moth is found */
  silhouette?: boolean;
  size?: number;
}

export function mothSvg(id: string, look: MothLook = {}): string {
  const rng = stream(id);
  const size = look.size ?? 120;
  const pal = PALETTES[Math.floor(rng() * PALETTES.length)];
  // shape params, all seeded so a moth is always itself — but spread wide so no two moths share a silhouette
  const tipX = 10 + rng() * 10; // how far the forewing tip reaches out (small = stubby, big = broad)
  const tipY = 20 + rng() * 10; // how high the tip sits (small = tall/pointed, big = swept-down)
  const sharp = 0.3 + rng() * 0.6; // forewing pointiness
  const hx = 20 + rng() * 10; // hindwing reach
  const tail = rng() > 0.55 ? 6 + rng() * 6 : 0; // some moths trail a hindwing tail
  const band = rng() > 0.5; // a pale band across the forewing vs an eyespot
  const combs = 4 + Math.floor(rng() * 3);

  // left-half content, mirrored to the right by a transform — guarantees perfect symmetry.
  // broad forewing sweeping up-and-out to a tip, scalloped lower edge back to the thorax
  const forewing = `M58,48 C 44,${30 - sharp * 6} ${tipX + 6},${tipY} ${tipX},${tipY + 8} C ${tipX - 1},${tipY + 20} ${tipX + 10},${tipY + 26} 30,54 C 40,58 50,57 56,54 Z`;
  // rounded hindwing lobe below, optionally trailing a soft tail
  const hindwing = tail
    ? `M56,56 C ${hx + 4},60 ${hx - 2},70 ${hx},80 C ${hx + 1},${84 + tail} ${30},${80 + tail} ${34},74 C 44,70 52,64 56,60 Z`
    : `M56,56 C ${hx + 4},60 ${hx - 2},70 ${hx + 2},80 C ${hx + 8},88 48,78 56,62 Z`;

  // feathered (bipectinate) antenna — the moth signature, and prettier than a thin line
  const shaft = `<path d="M57,40 C 50,32 46,27 41,23" fill="none" stroke="${pal.body}" stroke-width="1.5" stroke-linecap="round"/>`;
  const teeth = Array.from({ length: combs }, (_, k) => {
    const t = k / combs;
    const x = 56 - t * 15;
    const y = 39 - t * 16;
    return `<line x1="${x}" y1="${y}" x2="${x - 3.2}" y2="${y - 1.4}" stroke="${pal.body}" stroke-width="0.9" stroke-linecap="round" opacity="0.9"/>`;
  }).join("");
  const antenna = shaft + teeth;

  // a marking that follows the wing's OUTER edge (a pale band, or a thin crescent lunule) — never a pair of
  // spots near the top, which the eye reads as a goofy face. Subtle, elegant, lower on the wing.
  const marks = look.silhouette
    ? ""
    : band
      ? `<path d="M${tipX + 5},${tipY + 16} C 38,${tipY + 19} 47,${tipY + 20} 53,${tipY + 18}" fill="none" stroke="${pal.accent}" stroke-width="2.2" stroke-linecap="round" opacity="0.6"/>`
      : `<path d="M${tipX + 7},${tipY + 9} C ${tipX + 2},${tipY + 16} ${tipX + 4},${tipY + 22} ${tipX + 12},${tipY + 24}" fill="none" stroke="${pal.accent}" stroke-width="1.6" stroke-linecap="round" opacity="0.55"/><circle cx="${tipX + 6}" cy="${tipY + 15}" r="1.3" fill="${pal.accent}" opacity="0.7"/>`;

  const wingFill = look.silhouette ? "#161c2b" : `url(#wing-${id})`;
  const wingEdge = look.silhouette ? "#10151f" : pal.edge;

  const half = `
    <path d="${forewing}" fill="${wingFill}" stroke="${wingEdge}" stroke-width="1.2"/>
    <path d="${hindwing}" fill="${wingFill}" stroke="${wingEdge}" stroke-width="1.2"/>
    ${marks}
    ${look.silhouette ? "" : antenna}`;

  const body = `<path d="M60,43 C 56.5,43 55.5,49 55.5,57 C 55.5,69 58,80 60,85 C 62,80 64.5,69 64.5,57 C 64.5,49 63.5,43 60,43 Z" fill="${look.silhouette ? "#10151f" : pal.body}"/><circle cx="60" cy="41" r="3.6" fill="${look.silhouette ? "#10151f" : pal.body}"/>`;

  const shimmer =
    look.silhouette || id === "unproven"
      ? ""
      : [0, 1, 2].map(() => `<circle cx="${tipX + 6 + rng() * 30}" cy="${tipY + 8 + rng() * 22}" r="0.8" fill="#fff" opacity="0.7"/>`).join("");

  return `<svg viewBox="0 0 120 120" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg" role="img">
  <defs>
    <radialGradient id="glow-${id}" cx="50%" cy="46%" r="52%">
      <stop offset="0%" stop-color="${look.silhouette ? "#1a2233" : LANTERN}" stop-opacity="${look.silhouette ? 0.0 : 0.22}"/>
      <stop offset="60%" stop-color="${LANTERN}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="wing-${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${pal.wing}"/>
      <stop offset="100%" stop-color="${pal.edge}"/>
    </linearGradient>
  </defs>
  <ellipse cx="60" cy="56" rx="56" ry="54" fill="url(#glow-${id})"/>
  <g>
    <g>${half}</g>
    <g transform="translate(120,0) scale(-1,1)">${half}</g>
  </g>
  ${body}
  ${shimmer}
</svg>`;
}
