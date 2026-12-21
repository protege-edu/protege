"use client";

import { motion } from "motion/react";
import { useCalmMotion } from "@/lib/useCalmMotion";
import { seniorGloam as R } from "@/lib/age-styles/rigs/senior-gloam";

/**
 * GLOAM, BIG AND ALIVE, on a coding kid screen (coding-centre redesign — see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * The REAL senior Gloam: the painted felt body (public/art/senior/gloam2-body.webp) + the curly stalk + the
 * lantern, with the face drawn in code from the SAME rig spec the in-lesson Gloam and the share card use
 * (lib/age-styles/rigs/senior-gloam.ts), so it's the same creature kids teach — one connected world. No Pixi:
 * it composites the painted art in SVG and animates it (breathing, sway, blink, lantern flicker + embers, and a
 * big happy "cheer" hop). Reduced-motion safe. This is NOT the banned pink SVG Gloam and NOT the banned static
 * gloam.webp — it's the approved orange rig art, brought to life in code.
 *
 * `mood`: "curious" (default greeting) or "happy" (after a win). `cheerTick`: bump it to trigger a celebration hop.
 */
const F = R.face;
// the curly stalk, in body-image coordinates (absolute = base + each offset)
const STALK = R.stalk.rest.map(([dx, dy]) => [R.stalk.base[0] + dx, R.stalk.base[1] + dy] as const);
const HOOK = STALK[STALK.length - 1];
const LW = R.lantern.w * R.lantern.scale;
const LH = R.lantern.h * R.lantern.scale;
const LX = HOOK[0] - R.lantern.hang[0] * R.lantern.scale; // lantern top-left
const LY = HOOK[1] - R.lantern.hang[1] * R.lantern.scale;
const FLAME = [LX + R.lantern.flame[0] * R.lantern.scale, LY + R.lantern.flame[1] * R.lantern.scale] as const;

function Eye({ cx, cy, happy }: { cx: number; cy: number; happy: boolean }) {
  const [rx, ry] = F.eyeR;
  const ir = Math.min(rx, ry) * F.irisR;
  return (
    <g>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={F.sclera} />
      {/* iris looks a touch up — engaged, curious */}
      <circle cx={cx} cy={cy - (happy ? 3 : 1)} r={ir} fill={F.iris} />
      <circle cx={cx} cy={cy - (happy ? 3 : 1)} r={ir * 0.55} fill={F.irisDark} />
      <circle cx={cx - ir * 0.3} cy={cy - ry * 0.4} r={ir * 0.28} fill="#fff" opacity={0.9} />
      {/* blink: an eyelid that drops shut on a slow cycle */}
      <motion.rect
        x={cx - rx - 1}
        y={cy - ry - 1}
        width={rx * 2 + 2}
        height={ry * 2 + 2}
        fill={R.body.color}
        initial={{ scaleY: 0 }}
        animate={{ scaleY: [0, 0, 1, 0] }}
        transition={{ duration: 0.22, times: [0, 0.82, 0.9, 1], repeat: Infinity, repeatDelay: 3.4, ease: "easeInOut" }}
        style={{ transformOrigin: `${cx}px ${cy - ry}px` }}
      />
    </g>
  );
}

export function GloamGreeter({ mood = "curious", cheerTick = 0, className }: { mood?: "curious" | "happy"; cheerTick?: number; className?: string }) {
  const calm = useCalmMotion();
  const happy = mood === "happy";

  return (
    <motion.svg
      viewBox="-24 -84 572 688"
      className={className}
      role="img"
      aria-label="Gloam, your curious creature"
      // a gentle hop every time cheerTick changes (a level finished!)
      animate={calm ? {} : { y: [0, 0], scale: [1, 1] }}
      key={cheerTick}
    >
      <defs>
        <radialGradient id="gg-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffd27a" stopOpacity="0.95" />
          <stop offset="45%" stopColor="#ff9b4c" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#ff9b4c" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* the whole creature breathes + sways + hops on cheer */}
      <motion.g
        animate={calm ? {} : { scaleY: [1, 1.015, 1], rotate: [-0.8, 0.8, -0.8] }}
        transition={{ duration: 4.6, repeat: Infinity, ease: "easeInOut" }}
        style={{ transformOrigin: "250px 548px" }}
      >
        <motion.g
          // cheer hop: keyed remount makes this fire each cheerTick
          initial={calm ? false : { y: 0 }}
          animate={calm ? {} : { y: [0, -46, 0, -14, 0] }}
          transition={{ duration: 0.85, ease: "easeOut" }}
          key={cheerTick}
        >
          {/* curly stalk */}
          <polyline
            points={STALK.map((p) => p.join(",")).join(" ")}
            fill="none"
            stroke={R.stalk.color}
            strokeWidth={R.stalk.width}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* lantern (painted) + alive flame flicker + rising embers */}
          <image href={R.lantern.lit} x={LX} y={LY} width={LW} height={LH} />
          <motion.ellipse
            cx={FLAME[0]}
            cy={FLAME[1]}
            rx={26}
            ry={30}
            fill="url(#gg-glow)"
            style={{ mixBlendMode: "screen" }}
            animate={calm ? {} : { opacity: [0.7, 1, 0.75, 0.95, 0.7], scaleY: [1, 1.12, 0.96, 1.06, 1] }}
            transition={{ duration: 0.5, repeat: Infinity, ease: "easeInOut" }}
            {...(calm ? {} : {})}
          />
          {!calm &&
            [0, 1, 2].map((i) => (
              <motion.circle
                key={i}
                cx={FLAME[0]}
                cy={FLAME[1]}
                r={2.2}
                fill="#ffcf8a"
                initial={{ opacity: 0 }}
                animate={{ y: [-2, -46], x: [0, i === 1 ? 10 : -8], opacity: [0, 0.9, 0] }}
                transition={{ duration: 2.2, repeat: Infinity, delay: i * 0.7, ease: "easeOut" }}
              />
            ))}

          {/* painted body */}
          <image href={R.body.src} x={0} y={0} width={R.body.w} height={R.body.h} />

          {/* face, drawn from the real rig spec so it's the same creature kids teach */}
          {/* cheeks */}
          {F.cheeks?.map((c, i) => (
            <ellipse key={i} cx={c[0]} cy={c[1]} rx={F.cheekR} ry={(F.cheekR ?? 20) * 0.7} fill={F.cheekColor} opacity={happy ? 0.6 : 0.42} />
          ))}
          {/* brows */}
          {F.brow &&
            F.eyes.map((e, i) => (
              <line
                key={i}
                x1={e[0] - F.brow!.length / 2}
                x2={e[0] + F.brow!.length / 2}
                y1={e[1] - F.eyeR[1] - F.brow!.above - (happy ? 4 : 0)}
                y2={e[1] - F.eyeR[1] - F.brow!.above - (happy ? 7 : 2) * (i === 0 ? 1 : 1)}
                stroke={F.brow!.color}
                strokeWidth={F.brow!.thick}
                strokeLinecap="round"
              />
            ))}
          {/* eyes */}
          <Eye cx={F.eyes[0][0]} cy={F.eyes[0][1]} happy={happy} />
          <Eye cx={F.eyes[1][0]} cy={F.eyes[1][1]} happy={happy} />
          {/* mouth: a small smile idle, a big open grin on happy */}
          {F.mouth &&
            (happy ? (
              <g>
                <path d={`M ${F.mouth[0] - F.mouthW} ${F.mouth[1] - 2} Q ${F.mouth[0]} ${F.mouth[1] + F.mouthW + 8} ${F.mouth[0] + F.mouthW} ${F.mouth[1] - 2} Z`} fill={F.mouthColor} />
                <path d={`M ${F.mouth[0] - F.mouthW * 0.6} ${F.mouth[1] + 8} Q ${F.mouth[0]} ${F.mouth[1] + F.mouthW + 4} ${F.mouth[0] + F.mouthW * 0.6} ${F.mouth[1] + 8} Z`} fill={F.tongue ?? "#c4584b"} />
              </g>
            ) : (
              <path d={`M ${F.mouth[0] - F.mouthW * 0.7} ${F.mouth[1]} Q ${F.mouth[0]} ${F.mouth[1] + 14} ${F.mouth[0] + F.mouthW * 0.7} ${F.mouth[1]}`} fill="none" stroke={F.mouthColor} strokeWidth={6} strokeLinecap="round" />
            ))}
        </motion.g>
      </motion.g>
    </motion.svg>
  );
}
