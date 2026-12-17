"use client";

import { useEffect, useRef } from "react";
import type * as PixiNS from "pixi.js";
import { useReducedMotion } from "motion/react";
import { deviceBudget } from "@/lib/perf/device";

/**
 * VESPER's world — a BESPOKE nightmare realm, built from nothing (no valley art, nothing recycled). A deep void
 * lit only by the dread above: a churning mass bleeds light shafts down through drifting fog, embers rise, and
 * jagged dark shapes loom at the edges so you feel you're standing somewhere. Everything is tinted live by the
 * AI's `menace` cue and bloomed on the GPU. This is world-layer 1 (the place); the rig-Gloam, the AI-directed
 * `form` structures, juice and reactive sound layer on top. Isolated Pixi app, full cleanup.
 */

const MENACE: Record<string, { hot: number; glow: number; deepTop: string; deepBot: string }> = {
  creeping: { hot: 0xaec2ff, glow: 0x3f5fd6, deepTop: "#1a2360", deepBot: "#05040c" },
  looming: { hot: 0xd6b0ff, glow: 0x7a3fd0, deepTop: "#2a1456", deepBot: "#08040e" },
  ravenous: { hot: 0xffc090, glow: 0xdb5626, deepTop: "#4a1408", deepBot: "#0a0404" },
};

function gradientTexture(PIXI: typeof PixiNS, h: number, top: string, bot: string): PixiNS.Texture {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = Math.max(2, Math.floor(h));
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, top);
  g.addColorStop(0.55, bot);
  g.addColorStop(1, bot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, c.height);
  return PIXI.Texture.from(c);
}

export function VesperWorld({ menace, className = "" }: { menace: string; form?: string; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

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

      const P = MENACE[menace] ?? MENACE.creeping;
      const W = () => a.screen.width;
      const H = () => a.screen.height;

      // ---- deep void backdrop (a bespoke vertical gradient, menace at the top) ----
      const bg = new PIXI.Sprite(gradientTexture(PIXI, H(), P.deepTop, P.deepBot));
      const fitBg = () => {
        bg.width = W();
        bg.height = H();
      };
      fitBg();
      a.stage.addChild(bg);

      // ---- the glow world (bloomed): shafts, dread mass, embers ----
      const glow = new PIXI.Container();
      glow.blendMode = "add";
      a.stage.addChild(glow);

      // light shafts raining down from the dread
      const shafts = new PIXI.Container();
      shafts.x = W() * 0.5;
      shafts.y = H() * 0.16;
      glow.addChild(shafts);
      const shaftDefs: { g: PixiNS.Graphics; baseRot: number }[] = [];
      const shaftN = budget.tier === "low" ? 4 : 7;
      for (let i = 0; i < shaftN; i++) {
        const g = new PIXI.Graphics();
        const spread = 26;
        g.moveTo(0, 0).lineTo(-spread, H()).lineTo(spread, H()).fill({ color: P.hot, alpha: 0.11 });
        g.rotation = (i - (shaftN - 1) / 2) * 0.16;
        shaftDefs.push({ g, baseRot: g.rotation });
        shafts.addChild(g);
      }
      shafts.filters = [new PIXI.BlurFilter({ strength: 14, quality: 2 })];

      // the churning dread mass
      const mass = new PIXI.Container();
      mass.filters = [new PIXI.BlurFilter({ strength: 30, quality: 3 })];
      const gm = new PIXI.Graphics();
      gm.ellipse(0, 0, 230, 150).fill({ color: P.glow, alpha: 0.8 });
      gm.ellipse(-80, -34, 110, 80).fill({ color: P.hot, alpha: 0.3 });
      gm.ellipse(90, 30, 90, 66).fill({ color: P.glow, alpha: 0.5 });
      mass.addChild(gm);
      mass.x = W() * 0.5;
      mass.y = H() * 0.12;
      glow.addChild(mass);

      // embers rising
      const moteN = Math.round(60 * budget.particles);
      const dots: { g: PixiNS.Graphics; vy: number; ph: number }[] = [];
      for (let i = 0; i < moteN; i++) {
        const d = new PIXI.Graphics();
        d.circle(0, 0, 1 + Math.random() * 2.2).fill({ color: P.hot, alpha: 0.9 });
        d.x = Math.random() * W();
        d.y = Math.random() * H();
        glow.addChild(d);
        dots.push({ g: d, vy: 6 + Math.random() * 16, ph: Math.random() * 6.28 });
      }

      if (budget.bloom) {
        const { AdvancedBloomFilter } = await import("pixi-filters");
        glow.filters = [new AdvancedBloomFilter({ threshold: 0.2, bloomScale: 1.3, blur: 10, quality: 4 }) as unknown as PixiNS.Filter];
      }

      // a dark void-eye punched into the heart of the dread (normal blend, over the glow) — menace, not a moon
      const fore = new PIXI.Container();
      a.stage.addChild(fore);
      const core = new PIXI.Graphics();
      core.ellipse(0, 0, 118, 76).fill({ color: 0x030109, alpha: 0.95 });
      core.ellipse(0, 0, 150, 98).stroke({ color: 0x030109, alpha: 0.5, width: 40 });
      core.filters = [new PIXI.BlurFilter({ strength: 20, quality: 3 })];
      core.x = W() * 0.5;
      core.y = H() * 0.12;
      fore.addChild(core);

      // ---- jagged dark shapes looming at the edges, so you feel you're IN a place (parallax) ----
      const scape = new PIXI.Container();
      a.stage.addChildAt(scape, 1); // above bg, below glow
      const makeMass = (x: number, w: number, top: number, col: number, alpha: number) => {
        const g = new PIXI.Graphics();
        const pts: number[] = [x - w / 2, H()];
        let yx = x - w / 2;
        while (yx < x + w / 2) {
          pts.push(yx, top + Math.random() * 60 - 30);
          yx += 30 + Math.random() * 60;
        }
        pts.push(x + w / 2, H());
        g.poly(pts).fill({ color: col, alpha });
        return g;
      };
      const silhouettes: { g: PixiNS.Graphics; depth: number; x: number }[] = [];
      const addSil = (x: number, w: number, top: number, depth: number, alpha: number) => {
        const g = makeMass(x, w, top, 0x070610, alpha);
        scape.addChild(g);
        silhouettes.push({ g, depth, x });
      };
      addSil(W() * 0.08, W() * 0.5, H() * 0.55, 0.3, 0.9);
      addSil(W() * 0.92, W() * 0.55, H() * 0.5, 0.45, 0.92);
      addSil(W() * 0.5, W() * 1.2, H() * 0.78, 0.15, 0.96);

      // ---- life ----
      let t = 0;
      const tick = (tk: PixiNS.Ticker) => {
        t += tk.deltaMS / 1000;
        if (reduced) return;
        mass.scale.set(1 + Math.sin(t * 0.5) * 0.06);
        mass.rotation = Math.sin(t * 0.25) * 0.04;
        core.scale.set(1 + Math.sin(t * 0.5 + 0.6) * 0.07);
        shafts.rotation = Math.sin(t * 0.18) * 0.05;
        for (let i = 0; i < shaftDefs.length; i++) shaftDefs[i].g.alpha = 0.6 + 0.4 * Math.sin(t * 0.6 + i);
        for (const m of dots) {
          m.g.y -= m.vy * (tk.deltaMS / 1000);
          if (m.g.y < -4) {
            m.g.y = H() + 4;
            m.g.x = Math.random() * W();
          }
          m.g.x += Math.sin(t + m.ph) * 0.3;
          m.g.alpha = 0.3 + 0.5 * Math.abs(Math.sin(t * 0.7 + m.ph));
        }
        for (const s of silhouettes) s.g.x = Math.sin(t * 0.12) * 10 * s.depth;
      };
      a.ticker.add(tick);

      const ro = new ResizeObserver(() => {
        if (destroyed) return;
        fitBg();
        shafts.x = W() * 0.5;
        mass.x = W() * 0.5;
        core.x = W() * 0.5;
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
  }, [menace, reduced]);

  return <div ref={host} aria-hidden className={`absolute inset-0 overflow-hidden ${className}`} />;
}
