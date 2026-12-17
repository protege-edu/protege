"use client";

import { seniorGloam as R } from "@/lib/age-styles/rigs/senior-gloam";

/**
 * A cohesive Gloam for the walkable world (DOM/SVG, no Pixi): the painted body + its code-drawn face, the arms and
 * legs from the rig, the curly stalk, and the lit lantern on its hook — all from the real rig spec, so it looks
 * like Gloam. When `walking`, the legs step and the arms swing (opposite phases, like a real gait); at rest it
 * stands still. One SVG in the body's 500x570 space, scaled by height. (The fully animated Pixi rig lands when the
 * home folds into this world; this is the correct version meanwhile.)
 */

// natural pixel sizes of the cut-out limb images
const SIZE: Record<string, [number, number]> = {
  "/art/senior/gloam2-arm-l.webp": [99, 203],
  "/art/senior/gloam2-arm-r.webp": [97, 154],
  "/art/senior/gloam2-leg-l.webp": [87, 88],
  "/art/senior/gloam2-leg-r.webp": [87, 76],
};

export type GloamEmotion = "neutral" | "smug" | "rattled" | "eureka";
// per-emotion face shaping: lid = eye openness (lower = wider), brow = lift, tilt = outer-brow angle, mouth = smile depth
const FACE: Record<GloamEmotion, { lid: number; brow: number; tilt: number; mouth: number; open?: boolean }> = {
  neutral: { lid: 0.9, brow: 0, tilt: 3, mouth: 0.5 },
  smug: { lid: 1.3, brow: -2, tilt: -5, mouth: 0.18 },
  rattled: { lid: 0.3, brow: 7, tilt: 5, mouth: 0, open: true },
  eureka: { lid: 0.25, brow: 8, tilt: 4, mouth: 1.0 },
};

export function GloamSprite({ height = 200, walking = false, emotion = "neutral" }: { height?: number | string; walking?: boolean; emotion?: GloamEmotion }) {
  const { body, face, arms, legs, stalk, lantern } = R;
  const E = FACE[emotion];
  const W = body.w;
  const H = body.h;
  const sb = stalk.base;
  const pts = stalk.rest.map(([dx, dy]) => [sb[0] + dx, sb[1] + dy] as const);
  const stalkD = `M ${pts.map((p) => `${p[0]},${p[1]}`).join(" L ")}`;
  const end = pts[pts.length - 1];
  const ls = 1;
  const lx = end[0] - lantern.hang[0] * ls;
  const ly = end[1] - lantern.hang[1] * ls;

  // each limb: its image placed so its pivot sits at the body attach point, a rest angle, and a walk cycle.
  // the legs sit a touch lower + wider than the raw rig point so the feet actually peek out below the round body
  // (otherwise they hide behind the belly and Gloam looks like a floating ball).
  const limbs = [
    { src: legs.l.src, pivot: legs.l.pivot, at: [legs.l.at[0] - 14, legs.l.at[1] + 30] as const, rest: 0, anim: "gw-leg", delay: "0s" },
    { src: legs.r.src, pivot: legs.r.pivot, at: [legs.r.at[0] + 14, legs.r.at[1] + 30] as const, rest: 0, anim: "gw-leg", delay: "-0.3s" },
    { src: arms.l.src, pivot: arms.l.pivot, at: arms.l.at, rest: arms.rest, anim: "gw-arm", delay: "-0.3s" },
    { src: arms.r.src, pivot: arms.r.pivot, at: arms.r.at, rest: -arms.rest, anim: "gw-arm", delay: "0s" },
  ];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ height, width: "auto", overflow: "visible" }} role="img" aria-label="Gloam">
      <defs>
        <radialGradient id="gloam-lantern-glow">
          <stop offset="0%" stopColor="#ffcf7a" stopOpacity="0.85" />
          <stop offset="55%" stopColor="#f4b740" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#f4b740" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={lx + (lantern.w * ls) / 2} cy={ly + (lantern.h * ls) / 2} r={lantern.w * ls * 1.5} fill="url(#gloam-lantern-glow)" />

      {/* arms and legs, behind the body so they peek out from its sides and base */}
      {limbs.map((l) => {
        const [w, h] = SIZE[l.src];
        return (
          <g key={l.src} style={{ transformBox: "view-box", transformOrigin: `${l.at[0]}px ${l.at[1]}px`, transform: `rotate(${l.rest}deg)` }}>
            <g style={{ transformBox: "view-box", transformOrigin: `${l.at[0]}px ${l.at[1]}px`, animation: walking ? `${l.anim} 0.6s ease-in-out ${l.delay} infinite` : undefined }}>
              <image href={l.src} x={l.at[0] - l.pivot[0]} y={l.at[1] - l.pivot[1]} width={w} height={h} />
            </g>
          </g>
        );
      })}

      {/* the painted felt body */}
      <image href={body.src} x={0} y={0} width={W} height={H} />

      {/* the curly stalk, then the lantern on its hook */}
      <path d={stalkD} fill="none" stroke={stalk.dark} strokeWidth={stalk.width + 3} strokeLinecap="round" strokeLinejoin="round" />
      <path d={stalkD} fill="none" stroke={stalk.color} strokeWidth={stalk.width} strokeLinecap="round" strokeLinejoin="round" />
      <image href={lantern.lit} x={lx} y={ly} width={lantern.w * ls} height={lantern.h * ls} />

      {/* the code-drawn face */}
      {face.cheeks.map((c, i) => (
        <ellipse key={i} cx={c[0]} cy={c[1]} rx={face.cheekR} ry={face.cheekR * 0.8} fill={face.cheekColor} opacity={0.5} />
      ))}
      {face.eyes.map((e, i) => (
        <g key={i}>
          <ellipse cx={e[0]} cy={e[1]} rx={face.eyeR[0]} ry={face.eyeR[1]} fill={face.sclera} />
          <circle cx={e[0]} cy={e[1] + 2} r={face.eyeR[1] * face.irisR} fill={face.iris} />
          <circle cx={e[0]} cy={e[1] + 2} r={face.eyeR[1] * 0.5} fill={face.irisDark} />
          <circle cx={e[0] - 6} cy={e[1] - 4} r={4} fill="#fff" opacity={0.85} />
          <path d={`M ${e[0] - face.eyeR[0] - 2},${e[1] - 3} q ${face.eyeR[0]},${-face.eyeR[1] * E.lid} ${face.eyeR[0] * 2 + 4},0 l 0,-${face.eyeR[1]} l -${face.eyeR[0] * 2 + 4},0 Z`} fill={body.color} />
          {/* a periodic blink — the single biggest "it's alive" cue (respects reduced motion) */}
          <rect className="gblink" x={e[0] - face.eyeR[0] - 2} y={e[1] - face.eyeR[1] - 3} width={face.eyeR[0] * 2 + 4} height={face.eyeR[1] * 2 + 6} fill={body.color} />
          <line x1={e[0] - face.brow.length / 2} y1={e[1] - face.eyeR[1] - face.brow.above - E.brow} x2={e[0] + face.brow.length / 2} y2={e[1] - face.eyeR[1] - face.brow.above - E.brow - E.tilt} stroke={face.brow.color} strokeWidth={face.brow.thick} strokeLinecap="round" />
        </g>
      ))}
      {E.open ? (
        <ellipse cx={face.mouth[0]} cy={face.mouth[1] + 6} rx={9} ry={11} fill={face.mouthColor} />
      ) : (
        <path d={`M ${face.mouth[0] - face.mouthW / 2},${face.mouth[1]} q ${face.mouthW / 2},${face.mouthW * E.mouth} ${face.mouthW},0`} fill="none" stroke={face.mouthColor} strokeWidth={5} strokeLinecap="round" />
      )}

      <style>{`
        @keyframes gw-leg { 0%,100%{transform:rotate(-15deg)} 50%{transform:rotate(15deg)} }
        @keyframes gw-arm { 0%,100%{transform:rotate(9deg)} 50%{transform:rotate(-9deg)} }
        .gblink { transform-box: fill-box; transform-origin: center top; animation: gblink 4.6s ease-in-out infinite; }
        @keyframes gblink { 0%,93%,100%{transform:scaleY(0)} 96%{transform:scaleY(1)} }
        @media (prefers-reduced-motion: reduce) { .gblink { animation: none } }
      `}</style>
    </svg>
  );
}
