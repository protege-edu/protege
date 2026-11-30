"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { deviceBudget } from "@/lib/perf/device";

export type DuelArenaHandle = {
  setHeal: (v: number) => void;
  strike: (x: number, y: number) => void;
};

// a canvas gradient texture, top->bottom
function gradient(stops: [number, string][], w = 16, h = 256) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (!g) return c;
  const grd = g.createLinearGradient(0, 0, 0, h);
  for (const [o, col] of stops) grd.addColorStop(o, col);
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  return c;
}
function noiseCanvas(size = 256) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (!g) return c;
  const img = g.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

/**
 * The duel arena (Pixi/WebGL). A living environment that is WARPED while Gloam believes the lie — a hot, red,
 * heat-hazed sky churning with embers — and HEALS as you teach the truth, cooling into a calm true night full of
 * fireflies and stars, the heat-haze settling. heal is 0 (lie reigns) .. 1 (truth won). strike() fires a unique
 * procedural burst of light. Procedural = instant, never the same, and runs on a cheap Chromebook. Budget-aware.
 */
export const DuelArena = forwardRef<DuelArenaHandle, { className?: string }>(function DuelArena(_props, ref) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<DuelArenaHandle>({ setHeal: () => {}, strike: () => {} });
  useImperativeHandle(ref, () => ({ setHeal: (v) => api.current.setHeal(v), strike: (x, y) => api.current.strike(x, y) }), []);

  useEffect(() => {
    let destroyed = false;
    let cleanup = () => {};
    const el = host.current;
    if (!el) return;

    (async () => {
      const PIXI = await import("pixi.js");
      await import("pixi.js/unsafe-eval");
      const { AdvancedBloomFilter } = await import("pixi-filters");
      if (destroyed) return;

      const budget = deviceBudget();
      const app = new PIXI.Application();
      await app.init({ resizeTo: el, backgroundAlpha: 1, background: 0x05080a, antialias: false, resolution: Math.min(window.devicePixelRatio || 1, budget.resolution), autoDensity: true, preference: "webgl", powerPreference: "high-performance" });
      if (destroyed) return app.destroy(true);
      el.appendChild(app.canvas);
      app.canvas.style.position = "absolute";
      app.canvas.style.inset = "0";

      const tex = (c: HTMLCanvasElement) => PIXI.Texture.from(c);
      const warpTex = tex(gradient([[0, "#1a0604"], [0.42, "#7c1d0b"], [0.66, "#e0531a"], [0.82, "#f59120"], [1, "#2a0a04"]]));
      const healTex = tex(gradient([[0, "#05070f"], [0.5, "#0a1430"], [0.78, "#123a4a"], [1, "#061018"]]));

      const sky = new PIXI.Container();
      app.stage.addChild(sky);
      const warp = new PIXI.Sprite(warpTex);
      const heal = new PIXI.Sprite(healTex);
      sky.addChild(warp);
      sky.addChild(heal);

      // stars (only in the healed night)
      const stars = new PIXI.Container();
      app.stage.addChild(stars);
      for (let i = 0; i < Math.round(90 * budget.particles); i++) {
        const s = new PIXI.Graphics();
        s.circle(0, 0, Math.random() < 0.85 ? 1 : 1.8).fill(0xdfeaff);
        s.position.set(Math.random(), Math.random()); // normalized; placed in fit()
        stars.addChild(s);
      }

      // horizon silhouette
      const horizon = new PIXI.Graphics();
      app.stage.addChild(horizon);

      // heat-haze displacement (strong when warped)
      const disp = new PIXI.Sprite(tex(noiseCanvas()));
      disp.renderable = false;
      disp.scale.set(3);
      app.stage.addChild(disp);
      const dispF = new PIXI.DisplacementFilter({ sprite: disp, scale: 0 });
      sky.filters = [dispF];

      // particle field: embers rise when warped, fireflies drift when healed
      const parts = new PIXI.Container();
      app.stage.addChild(parts);
      const bloom = new AdvancedBloomFilter({ threshold: 0.4, bloomScale: 0.9, blur: 8, quality: 4 });
      parts.filters = [bloom];
      const pool: { g: InstanceType<typeof PIXI.Graphics>; vx: number; vy: number; life: number; max: number; ember: boolean }[] = [];
      const PCAP = Math.round(120 * budget.particles);

      // the strike layer
      const fx = new PIXI.Container();
      app.stage.addChild(fx);
      fx.filters = [new AdvancedBloomFilter({ threshold: 0.3, bloomScale: 1.4, blur: 10, quality: 4 })];

      const vignette = new PIXI.Graphics();
      app.stage.addChild(vignette);

      let H = 0; // current heal 0..1
      let target = 0;

      const fit = () => {
        const W = app.screen.width;
        const Ht = app.screen.height;
        for (const s of [warp, heal]) {
          s.width = W;
          s.height = Ht;
        }
        stars.children.forEach((s) => {
          const g = s as InstanceType<typeof PIXI.Graphics>;
          // keep a stable per-star position using its stored normalized coords
          const nx = (g as unknown as { _nx?: number })._nx ?? ((g as unknown as { _nx?: number })._nx = Math.random());
          const ny = (g as unknown as { _ny?: number })._ny ?? ((g as unknown as { _ny?: number })._ny = Math.random() * 0.7);
          g.position.set(nx * W, ny * Ht);
        });
        horizon.clear();
        horizon.moveTo(0, Ht * 0.78);
        for (let x = 0; x <= W; x += 40) horizon.lineTo(x, Ht * 0.78 + Math.sin(x * 0.01) * 10 - (x % 120 === 0 ? 24 : 0));
        horizon.lineTo(W, Ht);
        horizon.lineTo(0, Ht);
        horizon.fill(0x04070a);
        disp.position.set(W / 2, Ht / 2);
        vignette.clear();
        vignette.rect(0, 0, W, Ht).fill(0x000000);
        vignette.setMask?.({ mask: undefined });
        vignette.alpha = 0; // we fake vignette with a radial sprite instead (kept simple)
      };
      fit();
      const onResize = () => fit();
      window.addEventListener("resize", onResize);

      const spawn = (ember: boolean) => {
        if (pool.length >= PCAP) return;
        const g = new PIXI.Graphics();
        const r = ember ? 1 + Math.random() * 2 : 1.5 + Math.random() * 2;
        g.circle(0, 0, r).fill(ember ? 0xff7a2a : 0xd6ee8a);
        const W = app.screen.width;
        const Ht = app.screen.height;
        g.position.set(Math.random() * W, ember ? Ht * (0.6 + Math.random() * 0.4) : Math.random() * Ht);
        parts.addChild(g);
        pool.push({ g, vx: (Math.random() - 0.5) * (ember ? 20 : 12), vy: ember ? -30 - Math.random() * 50 : (Math.random() - 0.5) * 14, life: 0, max: 2 + Math.random() * 3, ember });
      };

      let t = 0;
      const tick = (tk: { deltaMS: number }) => {
        const dt = tk.deltaMS / 1000;
        t += dt;
        H += (target - H) * Math.min(1, dt * 2.2);
        warp.alpha = 1 - H;
        heal.alpha = H;
        stars.alpha = Math.max(0, H * 1.1 - 0.1);
        dispF.scale.x = dispF.scale.y = (1 - H) * 34 + Math.sin(t * 2) * (1 - H) * 6;
        disp.position.set(app.screen.width / 2 + Math.sin(t * 1.3) * 12, app.screen.height / 2 + Math.cos(t) * 12);

        // spawn embers while warped, fireflies while healed
        if (Math.random() < (1 - H) * 0.9) spawn(true);
        if (Math.random() < H * 0.5) spawn(false);
        for (let i = pool.length - 1; i >= 0; i--) {
          const p = pool[i];
          p.life += dt;
          p.g.position.x += p.vx * dt;
          p.g.position.y += p.vy * dt;
          const k = p.life / p.max;
          p.g.alpha = Math.sin(Math.min(1, k) * Math.PI) * (p.ember ? 0.9 : 0.8);
          if (p.life >= p.max) {
            p.g.destroy();
            pool.splice(i, 1);
          }
        }
        api.current.setHeal = (v: number) => {
          target = Math.max(0, Math.min(1, v));
        };
      };
      app.ticker.add(tick);
      api.current.setHeal = (v: number) => {
        target = Math.max(0, Math.min(1, v));
      };

      // a unique procedural burst of light at (x,y) in screen fraction
      api.current.strike = (fx0: number, fy0: number) => {
        const W = app.screen.width;
        const Ht = app.screen.height;
        const cx = fx0 * W;
        const cy = fy0 * Ht;
        const hue = 0xffe6a8;
        const seed = Math.random();
        const rays = 6 + Math.floor(seed * 10);
        for (let i = 0; i < rays; i++) {
          const g = new PIXI.Graphics();
          const ang = (i / rays) * Math.PI * 2 + seed * 6;
          const len = 120 + Math.random() * 240;
          g.moveTo(cx, cy);
          g.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len).stroke({ color: hue, width: 2 + Math.random() * 3, alpha: 0.9 });
          fx.addChild(g);
          const grow = { s: 0.2 };
          const start = t;
          const anim = () => {
            const k = (t - start) / 0.6;
            g.alpha = Math.max(0, 1 - k);
            g.scale.set(0.2 + k * 1.2);
            g.position.set(cx - cx * g.scale.x + cx, cy - cy * g.scale.y + cy);
            if (k >= 1) {
              g.destroy();
              app.ticker.remove(anim);
            }
          };
          void grow;
          app.ticker.add(anim);
        }
        const flashG = new PIXI.Graphics();
        flashG.circle(cx, cy, 60).fill({ color: 0xffffff, alpha: 0.9 });
        fx.addChild(flashG);
        const fs = t;
        const fa = () => {
          const k = (t - fs) / 0.5;
          flashG.alpha = Math.max(0, 0.9 - k);
          flashG.scale.set(1 + k * 2);
          if (k >= 1) {
            flashG.destroy();
            app.ticker.remove(fa);
          }
        };
        app.ticker.add(fa);
      };

      cleanup = () => {
        window.removeEventListener("resize", onResize);
        app.ticker.remove(tick);
        app.destroy(true, { children: true });
      };
    })();

    return () => {
      destroyed = true;
      cleanup();
    };
  }, []);

  return <div ref={host} className="absolute inset-0" aria-hidden />;
});
