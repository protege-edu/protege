"use client";

import { seniorGloam as R } from "@/lib/age-styles/rigs/senior-gloam";

/**
 * A cohesive still Gloam for the walkable world (DOM, no Pixi): the painted body + its code-drawn face, the curly
 * stalk, and the lantern hanging on the stalk's hook — all from the real rig spec, so it looks like Gloam, not a
 * blank blob with a floating lamp. One SVG in the body's 500x570 coordinate space, scaled by height. (The fully
 * animated rig lands when the home folds into this world; this is the correct still version meanwhile.)
 */
export function GloamSprite({ height = 180 }: { height?: number }) {
  const { body, face, stalk, lantern } = R;
  const W = body.w;
  const H = body.h;
  const sb = stalk.base;
  const pts = stalk.rest.map(([dx, dy]) => [sb[0] + dx, sb[1] + dy] as const);
  const stalkD = `M ${pts.map((p) => `${p[0]},${p[1]}`).join(" L ")}`;
  const end = pts[pts.length - 1]; // the hook the lantern hangs from
  const ls = 1; // the raw spec scale reads tiny here; a real paper lantern is ~its own image height on the body
  const lx = end[0] - lantern.hang[0] * ls;
  const ly = end[1] - lantern.hang[1] * ls;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ height, width: "auto", overflow: "visible" }} role="img" aria-label="Gloam">
      <defs>
        <radialGradient id="gloam-lantern-glow">
          <stop offset="0%" stopColor="#ffcf7a" stopOpacity="0.85" />
          <stop offset="55%" stopColor="#f4b740" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#f4b740" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* the warm light the lantern casts (behind everything, so it haloes the head) */}
      <circle cx={lx + (lantern.w * ls) / 2} cy={ly + (lantern.h * ls) / 2} r={lantern.w * ls * 1.5} fill="url(#gloam-lantern-glow)" />
      {/* the painted felt body */}
      <image href={body.src} x={0} y={0} width={W} height={H} />
      {/* the curly stalk out of the head, then the lantern hanging on its hook */}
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
          {/* a heavy half-lid for the dry, unimpressed look */}
          <path d={`M ${e[0] - face.eyeR[0] - 2},${e[1] - 3} q ${face.eyeR[0]},${-face.eyeR[1] * 0.9} ${face.eyeR[0] * 2 + 4},0 l 0,-${face.eyeR[1]} l -${face.eyeR[0] * 2 + 4},0 Z`} fill={body.color} />
          <line x1={e[0] - face.brow.length / 2} y1={e[1] - face.eyeR[1] - face.brow.above} x2={e[0] + face.brow.length / 2} y2={e[1] - face.eyeR[1] - face.brow.above - 3} stroke={face.brow.color} strokeWidth={face.brow.thick} strokeLinecap="round" />
        </g>
      ))}
      <path d={`M ${face.mouth[0] - face.mouthW / 2},${face.mouth[1]} q ${face.mouthW / 2},${face.mouthW * 0.5} ${face.mouthW},0`} fill="none" stroke={face.mouthColor} strokeWidth={5} strokeLinecap="round" />
    </svg>
  );
}
