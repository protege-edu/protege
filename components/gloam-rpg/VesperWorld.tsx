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

/** a soft radial glow, drawn once and reused — the painterly alternative to hard-edged dots/shapes */
function glowTexture(PIXI: typeof PixiNS, size = 128): PixiNS.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.55)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return PIXI.Texture.from(c);
}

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

/** The AI-directed FORM: build the actual structure the nightmare took, so the world IS what the AI described.
 *  Dark masses with lantern-lit edges, converging on the dread so you feel placed inside it. */
function buildForm(PIXI: typeof PixiNS, form: string, glow: number, w: number, h: number, c: PixiNS.Container) {
  const vpx = w / 2;
  const vpy = h * 0.14;
  const dark = 0x070510;
  if (form === "maze") {
    // a corridor: columns on both walls, larger near you, converging on the dread — you're INSIDE it
    const rows = 7;
    for (let i = rows; i >= 1; i--) {
      const f = i / rows;
      const y = vpy + (h * 1.02 - vpy) * f;
      const gap = w * 0.54 * f;
      const colW = 30 * f + 5;
      const colH = h * 0.6 * f;
      for (const side of [-1, 1]) {
        const x = vpx + side * gap;
        const g = new PIXI.Graphics();
        g.rect(x - colW / 2, y - colH, colW, colH).fill({ color: dark, alpha: 0.9 });
        g.rect(side < 0 ? x + colW / 2 - 3 : x - colW / 2, y - colH, 3, colH).fill({ color: glow, alpha: 0.28 * f + 0.1 });
        c.addChild(g);
      }
    }
  } else if (form === "spire") {
    const g = new PIXI.Graphics();
    g.poly([w / 2 - 84, h, w / 2 - 15, vpy + 28, w / 2 + 15, vpy + 28, w / 2 + 84, h]).fill({ color: dark, alpha: 0.92 });
    g.rect(w / 2 - 2, vpy + 28, 4, h - vpy).fill({ color: glow, alpha: 0.18 });
    c.addChild(g);
  } else if (form === "flood") {
    for (let i = 0; i < 5; i++) {
      const g = new PIXI.Graphics();
      const y = h * (0.52 + i * 0.1);
      const pts: number[] = [0, h + 12];
      for (let x = 0; x <= w; x += 34) pts.push(x, y + Math.sin(x * 0.025 + i * 1.3) * 9);
      pts.push(w, h + 12);
      g.poly(pts).fill({ color: i % 2 ? glow : 0x0a0818, alpha: i % 2 ? 0.22 : 0.6 });
      c.addChild(g);
    }
  }
  // swarm / maw / veil lean on the base atmosphere (embers, fog, the void-eye) — no hard structure
}

export function VesperWorld({ menace, form = "veil", className = "" }: { menace: string; form?: string; className?: string }) {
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
      const spark = glowTexture(PIXI, 64);
      const moteN = Math.round(60 * budget.particles);
      const dots: { g: PixiNS.Sprite; vy: number; ph: number }[] = [];
      for (let i = 0; i < moteN; i++) {
        const d = new PIXI.Sprite(spark);
        d.anchor.set(0.5);
        d.tint = P.hot;
        d.scale.set(0.06 + Math.random() * 0.14);
        d.x = Math.random() * W();
        d.y = Math.random() * H();
        glow.addChild(d);
        dots.push({ g: d, vy: 6 + Math.random() * 16, ph: Math.random() * 6.28 });
      }

      // ---- painterly fog: big soft hazes drifting across, the thing that unifies it all ----
      const fog = new PIXI.Container();
      a.stage.addChildAt(fog, a.stage.getChildIndex(glow));
      const haze = glowTexture(PIXI, 256);
      const fogs: { f: PixiNS.Sprite; vx: number; ph: number }[] = [];
      const fogN = budget.tier === "low" ? 3 : 5;
      for (let i = 0; i < fogN; i++) {
        const f = new PIXI.Sprite(haze);
        f.anchor.set(0.5);
        f.tint = i % 2 ? P.glow : 0x0c1030;
        f.alpha = 0.16;
        f.scale.set(3 + Math.random() * 3.5);
        f.x = Math.random() * W();
        f.y = H() * (0.35 + Math.random() * 0.55);
        fog.addChild(f);
        fogs.push({ f, vx: (Math.random() - 0.5) * 6, ph: Math.random() * 6.28 });
      }

      if (budget.bloom) {
        const { AdvancedBloomFilter } = await import("pixi-filters");
        glow.filters = [new AdvancedBloomFilter({ threshold: 0.2, bloomScale: 1.3, blur: 10, quality: 4 }) as unknown as PixiNS.Filter];
      }

      // a dark void-eye punched into the heart of the dread (normal blend, over the glow) — menace, not a moon
      const fore = new PIXI.Container();
      a.stage.addChild(fore);
      const core = new PIXI.Graphics();
      core.ellipse(0, 0, 128, 82).fill({ color: 0x060314, alpha: 0.9 });
      core.filters = [new PIXI.BlurFilter({ strength: 32, quality: 3 })];
      core.x = W() * 0.5;
      core.y = H() * 0.12;
      fore.addChild(core);

      // ---- jagged dark shapes looming at the edges, so you feel you're IN a place (parallax) ----
      const scape = new PIXI.Container();
      scape.filters = [new PIXI.BlurFilter({ strength: 3, quality: 2 })]; // soften hard edges → painterly, not debug bars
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

      // ---- the AI-directed FORM: the world becomes the specific nightmare it dreamed ----
      const formC = new PIXI.Container();
      scape.addChild(formC);
      const buildFormNow = () => {
        formC.removeChildren();
        buildForm(PIXI, form, P.glow, W(), H(), formC);
      };
      buildFormNow();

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
        for (const fg of fogs) {
          fg.f.x += fg.vx * (tk.deltaMS / 1000);
          if (fg.f.x < -fg.f.width / 2) fg.f.x = W() + fg.f.width / 2;
          if (fg.f.x > W() + fg.f.width / 2) fg.f.x = -fg.f.width / 2;
          fg.f.alpha = 0.1 + 0.08 * Math.abs(Math.sin(t * 0.2 + fg.ph));
        }
      };
      a.ticker.add(tick);

      const ro = new ResizeObserver(() => {
        if (destroyed) return;
        fitBg();
        shafts.x = W() * 0.5;
        mass.x = W() * 0.5;
        core.x = W() * 0.5;
        buildFormNow();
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
