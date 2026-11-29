/**
 * Every moth is DRAWN IN CODE (like the candles and keepsakes) — no art pipeline, and the supply is infinite.
 * A SPECIES fixes the silhouette (seeded from its id, so a dusklet is always dusklet-shaped); a MORPH seed fixes
 * the colourway (a muted HSL spun from the catch's own seed), so every catch looks different and the collection
 * never visually repeats. Refined and minimal on purpose: a clean symmetric moth, muted dusk tones, one edge
 * marking, feathered antennae, a soft lantern glow — premium, never busy. Realistic painted base art (local
 * FLUX) can replace any species 1:1 later; the morph tint rides on top either way.
 *
 * `mothSvg` returns a self-contained SVG string from fixed ids (no user input), so dangerouslySetInnerHTML is
 * safe. The React wrapper adds the idle flutter.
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

const LANTERN = "#f4c66a"; // the warm kiss on the glow — a highlight, never the understanding meter

/**
 * The morph as a CSS filter, for the realistic painted base images: a seeded hue shift (plus a little saturation
 * and brightness) turns one real moth into endless believable colour-variants, the same way the SVG morph recolours
 * the code-drawn one. Kept moderate so it still reads as a real moth.
 */
export function morphFilter(seed: number): string {
  const hue = seed % 360;
  const sat = 0.8 + ((seed >>> 3) % 9) / 22;
  const bri = 0.9 + ((seed >>> 7) % 6) / 28;
  return `hue-rotate(${hue}deg) saturate(${sat.toFixed(2)}) brightness(${bri.toFixed(2)})`;
}

export interface MothLook {
  /** the morph: spins this moth's unique colourway. omit for a neutral base look. */
  seed?: number;
  /** the silhouette, shown dark on the board until the species is discovered */
  silhouette?: boolean;
  size?: number;
}

export function mothSvg(species: string, look: MothLook = {}): string {
  const geo = stream(species); // shape is the species' identity — consistent across every morph
  const col = stream(`${species}#${look.seed ?? 0}`); // colourway is the morph — different every catch
  const size = look.size ?? 120;
  const uid = `${species}-${look.seed ?? 0}`;

  // a muted, tasteful colourway from the morph seed — low saturation so it always reads like a real moth
  const hue = Math.floor(col() * 360);
  const sat = 16 + col() * 24; // 16–40%
  const lum = 30 + col() * 12; // 30–42%
  const wing = `hsl(${hue} ${sat}% ${lum}%)`;
  const edge = `hsl(${hue} ${sat}% ${Math.max(14, lum - 13)}%)`;
  const accent = `hsl(${(hue + 28) % 360} ${Math.min(46, sat + 12)}% 82%)`;
  const body = `hsl(${hue} ${sat * 0.6}% 13%)`;

  // shape params from the species stream — spread wide so no two species share a silhouette
  const tipX = 10 + geo() * 10;
  const tipY = 20 + geo() * 10;
  const sharp = 0.3 + geo() * 0.6;
  const hx = 20 + geo() * 10;
  const tail = geo() > 0.55 ? 6 + geo() * 6 : 0;
  const band = geo() > 0.5;
  const combs = 4 + Math.floor(geo() * 3);

  // left-half content, mirrored to the right by a transform — guarantees perfect symmetry
  const forewing = `M58,48 C 44,${30 - sharp * 6} ${tipX + 6},${tipY} ${tipX},${tipY + 8} C ${tipX - 1},${tipY + 20} ${tipX + 10},${tipY + 26} 30,54 C 40,58 50,57 56,54 Z`;
  const hindwing = tail
    ? `M56,56 C ${hx + 4},60 ${hx - 2},70 ${hx},80 C ${hx + 1},${84 + tail} 30,${80 + tail} 34,74 C 44,70 52,64 56,60 Z`
    : `M56,56 C ${hx + 4},60 ${hx - 2},70 ${hx + 2},80 C ${hx + 8},88 48,78 56,62 Z`;

  const shaft = `<path d="M57,40 C 50,32 46,27 41,23" fill="none" stroke="${body}" stroke-width="1.5" stroke-linecap="round"/>`;
  const teeth = Array.from({ length: combs }, (_, k) => {
    const t = k / combs;
    const x = 56 - t * 15;
    const y = 39 - t * 16;
    return `<line x1="${x}" y1="${y}" x2="${x - 3.2}" y2="${y - 1.4}" stroke="${body}" stroke-width="0.9" stroke-linecap="round" opacity="0.9"/>`;
  }).join("");
  const antenna = shaft + teeth;

  // a marking that follows the wing's OUTER edge (a pale band, or a thin crescent) — never a pair of top spots,
  // which the eye reads as a goofy face
  const marks = look.silhouette
    ? ""
    : band
      ? `<path d="M${tipX + 5},${tipY + 16} C 38,${tipY + 19} 47,${tipY + 20} 53,${tipY + 18}" fill="none" stroke="${accent}" stroke-width="2.2" stroke-linecap="round" opacity="0.6"/>`
      : `<path d="M${tipX + 7},${tipY + 9} C ${tipX + 2},${tipY + 16} ${tipX + 4},${tipY + 22} ${tipX + 12},${tipY + 24}" fill="none" stroke="${accent}" stroke-width="1.6" stroke-linecap="round" opacity="0.55"/><circle cx="${tipX + 6}" cy="${tipY + 15}" r="1.3" fill="${accent}" opacity="0.7"/>`;

  const wingFill = look.silhouette ? "#161c2b" : `url(#wing-${uid})`;
  const wingEdge = look.silhouette ? "#10151f" : edge;

  const half = `
    <path d="${forewing}" fill="${wingFill}" stroke="${wingEdge}" stroke-width="1.2"/>
    <path d="${hindwing}" fill="${wingFill}" stroke="${wingEdge}" stroke-width="1.2"/>
    ${marks}
    ${look.silhouette ? "" : antenna}`;

  const bodyShape = `<path d="M60,43 C 56.5,43 55.5,49 55.5,57 C 55.5,69 58,80 60,85 C 62,80 64.5,69 64.5,57 C 64.5,49 63.5,43 60,43 Z" fill="${look.silhouette ? "#10151f" : body}"/><circle cx="60" cy="41" r="3.6" fill="${look.silhouette ? "#10151f" : body}"/>`;

  const shimmer = look.silhouette || species === "unproven"
    ? ""
    : [0, 1, 2].map(() => `<circle cx="${tipX + 6 + col() * 30}" cy="${tipY + 8 + col() * 22}" r="0.8" fill="#fff" opacity="0.7"/>`).join("");

  return `<svg viewBox="0 0 120 120" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg" role="img">
  <defs>
    <radialGradient id="glow-${uid}" cx="50%" cy="46%" r="52%">
      <stop offset="0%" stop-color="${look.silhouette ? "#1a2233" : LANTERN}" stop-opacity="${look.silhouette ? 0 : 0.22}"/>
      <stop offset="60%" stop-color="${LANTERN}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="wing-${uid}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${wing}"/>
      <stop offset="100%" stop-color="${edge}"/>
    </linearGradient>
  </defs>
  <ellipse cx="60" cy="56" rx="56" ry="54" fill="url(#glow-${uid})"/>
  <g>
    <g>${half}</g>
    <g transform="translate(120,0) scale(-1,1)">${half}</g>
  </g>
  ${bodyShape}
  ${shimmer}
</svg>`;
}
