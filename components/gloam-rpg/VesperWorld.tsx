"use client";

import { useEffect, useRef } from "react";
import type * as PixiNS from "pixi.js";
import { useReducedMotion } from "motion/react";
import { deviceBudget } from "@/lib/perf/device";
import type { GloamActor } from "@/components/gloam/rig/GloamActor";
import { loadActor } from "@/components/gloam/rig/load";
import { seniorGloam } from "@/lib/age-styles/rigs/senior-gloam";
import type { GloamMood } from "@/components/gloam/poses";

/**
 * VESPER's world — the nightmare rendered from PAINTED art (FLUX, per `form`), not procedural gradients. The
 * painted scene is the environment the AI described; the engine composites it into a living place: a slow drift
 * (Ken Burns) so it breathes, drifting embers + soft fog for depth, bloom lifting the painted light, a vignette
 * framing it like a film, all tinted subtly by the AI's `menace`. Gloam stands in front, lit by it.
 */

const MENACE_TINT: Record<string, number> = { creeping: 0x3f5fd6, looming: 0x7a3fd0, ravenous: 0xdb5626 };
const MENACE_HOT: Record<string, number> = { creeping: 0xaec2ff, looming: 0xd6b0ff, ravenous: 0xffc090 };
// one painted world per form — all six painted by FLUX, so every nightmare the AI dreams is its own place
const FORM_ART: Record<string, string> = {
  maze: "/art/senior/vesper/maze.png",
  spire: "/art/senior/vesper/spire.png",
  flood: "/art/senior/vesper/flood.png",
  swarm: "/art/senior/vesper/swarm.png",
  maw: "/art/senior/vesper/maw.png",
  veil: "/art/senior/vesper/veil.png",
};

function softTexture(PIXI: typeof PixiNS, size: number, stops: [number, string][]): PixiNS.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) g.addColorStop(o, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return PIXI.Texture.from(c);
}

// a seamless, tiling displacement map (periodic sine field, so it scrolls forever with no visible seam). Its red
// channel pushes pixels sideways, green up/down — scrolled every frame, it makes the painted nightmare RIPPLE and
// breathe like a bad dream. Built once; the filter's strength is what the menace + the moment drive.
function warpTexture(PIXI: typeof PixiNS, size: number): PixiNS.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const r = 0.5 + 0.25 * (Math.sin(u * 2) + Math.cos(v * 3));
      const g = 0.5 + 0.25 * (Math.cos(u * 3) + Math.sin(v * 2));
      const i = (y * size + x) * 4;
      img.data[i] = r * 255;
      img.data[i + 1] = g * 255;
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return PIXI.Texture.from(c);
}

// how hard each menace warps the dream (px of displacement): a creeping dread barely ripples; a ravenous one churns
const WARP: Record<string, number> = { creeping: 7, looming: 13, ravenous: 22 };

// a single volumetric light shaft: bright at the top, feathered at the sides, fading down — so a few of these,
// bloomed + swaying, read as cold light raining through the painted hall (the Gris/Ori atmosphere).
function shaftTexture(PIXI: typeof PixiNS, w: number, h: number): PixiNS.Texture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const vy = Math.pow(1 - y / h, 1.4); // bright at the top, fading to nothing at the floor
    for (let x = 0; x < w; x++) {
      const hx = Math.pow(Math.max(0, 1 - Math.abs(x / w - 0.5) * 2), 2.2); // soft feathered edges
      const i = (y * w + x) * 4;
      img.data[i] = 255;
      img.data[i + 1] = 255;
      img.data[i + 2] = 255;
      img.data[i + 3] = vy * hx * 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return PIXI.Texture.from(c);
}

export function VesperWorld({
  menace,
  form = "maze",
  mood = "confused",
  light = 0.2,
  typingTick = 0,
  eurekaTick = 0,
  hitTick = 0,
  className = "",
}: {
  menace: string;
  form?: string;
  mood?: GloamMood;
  light?: number;
  typingTick?: number;
  eurekaTick?: number;
  /** increments the instant you STRIKE — the world hit-stops (freezes a beat, then snaps back) for impact */
  hitTick?: number;
  className?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  // the ticker reads the LATEST props each frame (the effect below captures them once); updated every render
  const live = useRef({ mood, light, typingTick, eurekaTick, hitTick, reduced: !!reduced });
  useEffect(() => {
    live.current = { mood, light, typingTick, eurekaTick, hitTick, reduced: !!reduced };
  });

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let app: PixiNS.Application | null = null;
    let destroyed = false;

    (async () => {
      const PIXI = await import("pixi.js");
      await import("pixi.js/unsafe-eval");
      const budget = deviceBudget();
      if (budget.tier === "none") return;

      const a = new PIXI.Application();
      await a.init({ resizeTo: el, background: 0x04030a, antialias: false, resolution: Math.min(window.devicePixelRatio || 1, budget.resolution), autoDensity: true, preference: "webgl" });
      if (destroyed) return void a.destroy(true, { children: true });
      app = a;
      el.appendChild(a.canvas);
      a.canvas.style.position = "absolute";
      a.canvas.style.inset = "0";

      const tint = MENACE_TINT[menace] ?? MENACE_TINT.creeping;
      const hot = MENACE_HOT[menace] ?? MENACE_HOT.creeping;
      const W = () => a.screen.width;
      const H = () => a.screen.height;

      // ---- the PAINTED nightmare (the environment the AI dreamed) ----
      const tex = await PIXI.Assets.load(FORM_ART[form] ?? FORM_ART.maze).catch(() => null);
      const bg = tex ? new PIXI.Sprite(tex) : null;
      let baseScale = 1;
      const fitBg = () => {
        if (!bg) return;
        baseScale = Math.max(W() / bg.texture.width, H() / bg.texture.height) * 1.08;
        bg.anchor.set(0.5);
        bg.x = W() / 2;
        bg.y = H() / 2;
      };
      if (bg) {
        fitBg();
        bg.alpha = reduced ? 1 : 0; // non-reduced: the nightmare MATERIALIZES out of darkness (conjure cinematic)
        a.stage.addChild(bg);
      }

      // ---- the LIVING-DREAM WARP: a displacement shader that makes the painted nightmare ripple + breathe ----
      // (skipped on the weakest devices and under reduced motion — the painted world still stands on its own)
      let warpF: PixiNS.Filter | null = null;
      let disp: PixiNS.Sprite | null = null;
      if (bg && budget.tier !== "low" && !reduced) {
        const wt = warpTexture(PIXI, 256);
        wt.source.addressMode = "repeat"; // tile the map as it scrolls, so the ripple never shows an edge
        disp = new PIXI.Sprite(wt);
        disp.scale.set(Math.max(W(), H()) / 128); // cover the screen generously
        disp.alpha = 0; // the map drives the filter; it is never itself seen
        a.stage.addChild(disp);
        warpF = new PIXI.DisplacementFilter({ sprite: disp, scale: WARP[menace] ?? WARP.creeping }) as unknown as PixiNS.Filter;
        bg.filters = [warpF];
      }

      // a breath of the menace colour over the paint, so each night is tinted by the AI's cue
      const wash = new PIXI.Graphics();
      const drawWash = () => {
        wash.clear();
        wash.rect(0, 0, W(), H()).fill({ color: tint, alpha: 0.1 });
      };
      drawWash();
      wash.blendMode = "overlay";
      a.stage.addChild(wash);

      // ---- glow layer (bloomed): drifting embers + soft fog rising through the painted hall ----
      const glow = new PIXI.Container();
      glow.blendMode = "add";
      a.stage.addChild(glow);

      const spark = softTexture(PIXI, 64, [
        [0, "rgba(255,255,255,1)"],
        [0.35, "rgba(255,255,255,0.5)"],
        [1, "rgba(255,255,255,0)"],
      ]);
      const moteN = Math.round(44 * budget.particles);
      const dots: { g: PixiNS.Sprite; vy: number; ph: number }[] = [];
      for (let i = 0; i < moteN; i++) {
        const d = new PIXI.Sprite(spark);
        d.anchor.set(0.5);
        d.tint = hot;
        d.scale.set(0.05 + Math.random() * 0.12);
        d.x = Math.random() * W();
        d.y = Math.random() * H();
        glow.addChild(d);
        dots.push({ g: d, vy: 6 + Math.random() * 14, ph: Math.random() * 6.28 });
      }
      const haze = softTexture(PIXI, 256, [
        [0, "rgba(255,255,255,0.5)"],
        [1, "rgba(255,255,255,0)"],
      ]);
      const fogs: { f: PixiNS.Sprite; vx: number; ph: number }[] = [];
      const fogN = budget.tier === "low" ? 2 : 4;
      for (let i = 0; i < fogN; i++) {
        const f = new PIXI.Sprite(haze);
        f.anchor.set(0.5);
        f.tint = tint;
        f.alpha = 0.1;
        f.scale.set(2.5 + Math.random() * 3);
        f.x = Math.random() * W();
        f.y = H() * (0.45 + Math.random() * 0.5);
        glow.addChild(f);
        fogs.push({ f, vx: (Math.random() - 0.5) * 5, ph: Math.random() * 6.28 });
      }

      // ---- volumetric light shafts: cold light raining down through the hall, slow-swaying, bloomed with the glow ----
      const shaftTex = shaftTexture(PIXI, 64, 256);
      const shaftN = budget.tier === "low" ? 2 : budget.tier === "mid" ? 3 : 5;
      const shafts: { s: PixiNS.Sprite; fx: number; baseRot: number; ph: number }[] = [];
      for (let i = 0; i < shaftN; i++) {
        const s = new PIXI.Sprite(shaftTex);
        s.anchor.set(0.5, 0);
        s.tint = hot;
        const fx = (i + 0.5) / shaftN; // spread across the top
        const baseRot = (fx - 0.5) * 0.55; // fan outward from an overhead source
        s.alpha = 0.12;
        glow.addChild(s);
        shafts.push({ s, fx, baseRot, ph: i * 1.3 });
      }
      const fitShafts = () => {
        for (const sh of shafts) {
          sh.s.x = W() * sh.fx;
          sh.s.y = -H() * 0.12;
          sh.s.width = Math.max(140, W() * 0.2);
          sh.s.height = H() * 1.3;
          sh.s.rotation = sh.baseRot;
        }
      };
      fitShafts();
      if (budget.bloom) {
        const { AdvancedBloomFilter } = await import("pixi-filters");
        glow.filters = [new AdvancedBloomFilter({ threshold: 0.25, bloomScale: 1.1, blur: 8, quality: 4 }) as unknown as PixiNS.Filter];
      }

      // ---- vignette: frame it like a film, draw the eye down the hall ----
      const vig = new PIXI.Sprite(
        softTexture(PIXI, 512, [
          [0, "rgba(0,0,0,0)"],
          [0.55, "rgba(0,0,0,0)"],
          [1, "rgba(4,3,10,0.82)"],
        ]),
      );
      const fitVig = () => {
        vig.width = W() * 1.5;
        vig.height = H() * 1.5;
        vig.anchor.set(0.5);
        vig.x = W() / 2;
        vig.y = H() / 2;
      };
      fitVig();
      a.stage.addChild(vig);

      // ---- the REAL Gloam: the painted Pixi rig, standing IN the nightmare, driven live by the engine's mood ----
      let actor: GloamActor | null = null;
      let actorFade = 0; // Gloam materializes in gracefully once its rig textures load (no abrupt pop-in)
      const gloamPx = () => Math.min(320, Math.max(150, H() * 0.32));
      const placeActor = () => {
        if (!actor) return;
        actor.setHeight(gloamPx());
        actor.container.position.set(W() / 2, H() * 0.78);
      };
      try {
        const built = await loadActor(PIXI, seniorGloam);
        if (destroyed) built.container.destroy({ children: true });
        else {
          actor = built;
          actor.container.alpha = 0;
          a.stage.addChildAt(actor.container, a.stage.getChildIndex(vig)); // in the world, under the vignette frame
          placeActor();
        }
      } catch {
        /* no rig available: the painted world + fog still carry the scene */
      }

      // ---- foreground embers: big soft motes drifting IN FRONT of Gloam, for real depth (foreground framing) ----
      const fore = new PIXI.Container();
      fore.blendMode = "add";
      a.stage.addChildAt(fore, a.stage.getChildIndex(vig));
      const foreN = budget.tier === "low" ? 3 : 7;
      const foreDots: { g: PixiNS.Sprite; vy: number; ph: number }[] = [];
      for (let i = 0; i < foreN; i++) {
        const d = new PIXI.Sprite(spark);
        d.anchor.set(0.5);
        d.tint = hot;
        d.scale.set(0.22 + Math.random() * 0.34);
        d.x = Math.random() * W();
        d.y = Math.random() * H();
        fore.addChild(d);
        foreDots.push({ g: d, vy: 12 + Math.random() * 22, ph: Math.random() * 6.28 });
      }

      // ---- life ----
      let t = 0;
      let born = 0; // seconds since the nightmare formed — drives the conjure materialize
      let warpStrength = (WARP[menace] ?? WARP.creeping) * 3; // starts chaotic, settles to the menace level (birth)
      let lastHit = live.current.hitTick; // hit-stop bookkeeping
      let freeze = 0; // seconds of freeze left after a strike
      let punch = 0; // 0..1 impact zoom, eased out after the freeze
      const tick = (tk: PixiNS.Ticker) => {
        const dt = tk.deltaMS / 1000;
        // HIT-STOP: the instant you strike, the whole nightmare FREEZES for a beat — Gloam, water, embers, all of it —
        // then snaps back with a zoom-punch. A few held frames read as real impact (the #1 juice lever).
        if (live.current.hitTick !== lastHit) {
          lastHit = live.current.hitTick;
          freeze = 0.085;
          punch = 1;
        }
        if (freeze > 0) {
          freeze -= dt;
          return; // every update skipped: the world holds, dead still, for the length of the freeze
        }
        punch *= Math.max(0, 1 - dt * 6);
        t += dt;
        // the real Gloam animates every frame (breathing, blinking, reacting) — even under reduced motion (it goes calm)
        if (actor) {
          actorFade = Math.min(1, actorFade + dt * 2.2);
          actor.container.alpha = actorFade;
          actor.update(dt, { mood: live.current.mood, typingTick: live.current.typingTick, eurekaTick: live.current.eurekaTick, light: live.current.light, at: { x: 0, y: 0 }, calm: live.current.reduced, talking: false, walk: 0, lookAt: null, waiting: true });
        }
        if (reduced) return;
        born += dt;
        // CONJURE CINEMATIC: the nightmare forms out of darkness — the painting fades up while the warp churns hard
        // then settles and the scene eases in from zoomed-out, all over the first ~1.4s (synced to the drone rising)
        const birth = Math.max(0, 1 - born / 1.4);
        if (bg) bg.alpha = Math.min(1, born / 1.1);
        // the living-dream warp: scroll the displacement map (flowing ripple) and breathe its strength — it spikes
        // as you STRIKE (the nightmare recoils) and falls to near-still on a BANISH (the dream calms as it breaks)
        if (warpF && disp) {
          disp.x += 13 * dt;
          disp.y += 7 * dt;
          const base = WARP[menace] ?? WARP.creeping;
          const mood = live.current.mood;
          const settled = mood === "eureka" ? 0.6 : mood === "thinking" ? base * 2.1 : base * (1 + 0.35 * Math.sin(t * 0.85));
          const target = settled + birth * base * 2.4; // churns hard at birth, then settles to the menace's level
          warpStrength += (target - warpStrength) * Math.min(1, dt * 3);
          const f = warpF as unknown as { scale: { x: number; y: number } };
          f.scale.x = f.scale.y = warpStrength;
        }
        if (bg) {
          // a slow breath into the hall (Ken Burns) so the painting feels alive, not a static image — plus the
          // strike's zoom-punch (punch eases from 1→0 right after the freeze), plus the birth rush (eases in zoomed-out)
          bg.scale.set(baseScale * (1 + 0.035 + Math.sin(t * 0.12) * 0.035 + punch * 0.05 + birth * 0.09));
          bg.x = W() / 2 + Math.sin(t * 0.08) * 8;
          bg.y = H() / 2 + Math.cos(t * 0.06) * 6;
        }
        for (const m of dots) {
          m.g.y -= m.vy * (tk.deltaMS / 1000);
          if (m.g.y < -6) {
            m.g.y = H() + 6;
            m.g.x = Math.random() * W();
          }
          m.g.x += Math.sin(t + m.ph) * 0.3;
          m.g.alpha = 0.25 + 0.45 * Math.abs(Math.sin(t * 0.7 + m.ph));
        }
        for (const fg of fogs) {
          fg.f.x += fg.vx * (tk.deltaMS / 1000);
          if (fg.f.x < -fg.f.width / 2) fg.f.x = W() + fg.f.width / 2;
          if (fg.f.x > W() + fg.f.width / 2) fg.f.x = -fg.f.width / 2;
          fg.f.alpha = 0.07 + 0.07 * Math.abs(Math.sin(t * 0.2 + fg.ph));
        }
        // the light shafts sway slowly and breathe — cold light shifting through the hall (brighter as it forms)
        for (const sh of shafts) {
          sh.s.rotation = sh.baseRot + Math.sin(t * 0.15 + sh.ph) * 0.045;
          sh.s.alpha = (0.09 + 0.07 * Math.abs(Math.sin(t * 0.33 + sh.ph))) * (1 - birth * 0.5);
        }
        for (const m of foreDots) {
          m.g.y -= m.vy * (tk.deltaMS / 1000);
          if (m.g.y < -10) {
            m.g.y = H() + 10;
            m.g.x = Math.random() * W();
          }
          m.g.x += Math.sin(t * 1.3 + m.ph) * 0.6;
          m.g.alpha = 0.12 + 0.22 * Math.abs(Math.sin(t * 0.9 + m.ph));
        }
      };
      a.ticker.add(tick);

      const ro = new ResizeObserver(() => {
        if (destroyed) return;
        fitBg();
        drawWash();
        fitVig();
        fitShafts();
        placeActor();
      });
      ro.observe(el);
      (a as unknown as { _ro?: ResizeObserver })._ro = ro;
    })();

    return () => {
      destroyed = true;
      (app as unknown as { _ro?: ResizeObserver } | null)?._ro?.disconnect();
      if (app) {
        try {
          app.destroy(true, { children: true });
        } catch {
          /* already gone */
        }
      }
    };
  }, [menace, form, reduced]);

  return <div ref={host} aria-hidden className={`absolute inset-0 overflow-hidden ${className}`} />;
}
