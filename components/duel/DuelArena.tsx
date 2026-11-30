"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { deviceBudget } from "@/lib/perf/device";

export type DuelArenaHandle = {
  setHeal: (v: number) => void;
  strike: (x: number, y: number) => void;
};

const DARK = [0, 1, 2, 3].map((k) => `/art/senior/valley-${k}-dark.webp`);
const LIT = [0, 1, 2, 3].map((k) => `/art/senior/valley-${k}-lit.webp`);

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
 * The duel arena, built on Protégé's PAINTED valley (not procedural gradients). The valley is DARK while Gloam
 * believes the lie — dim, cold, uneasy — and HEALS into its full painted colour as you teach, the lit layers
 * glowing in. heal is 0 (lie) .. 1 (truth). Embers drift while warped; fireflies while healed. strike() fires a
 * unique burst of light over the painting. The premium look comes from the painted art; the life comes from
 * animating + lighting it. Budget-aware.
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
      await app.init({ resizeTo: el, backgroundAlpha: 1, background: 0x060a0c, antialias: false, resolution: Math.min(window.devicePixelRatio || 1, budget.resolution), autoDensity: true, preference: "webgl", powerPreference: "high-performance" });
      if (destroyed) return app.destroy(true);
      el.appendChild(app.canvas);
      app.canvas.style.position = "absolute";
      app.canvas.style.inset = "0";

      const [darkTex, litTex] = await Promise.all([Promise.all(DARK.map((s) => PIXI.Assets.load(s))), Promise.all(LIT.map((s) => PIXI.Assets.load(s)))]);
      if (destroyed) return app.destroy(true);

      const world = new PIXI.Container();
      app.stage.addChild(world);
      const darkWorld = new PIXI.Container();
      const litWorld = new PIXI.Container();
      world.addChild(darkWorld);
      world.addChild(litWorld);
      const darkSprites = darkTex.map((t) => {
        const s = new PIXI.Sprite(t);
        s.anchor.set(0.5);
        darkWorld.addChild(s);
        return s;
      });
      const litSprites = litTex.map((t) => {
        const s = new PIXI.Sprite(t);
        s.anchor.set(0.5);
        litWorld.addChild(s);
        return s;
      });

      // a cold corruption tint over the dark world while the lie reigns
      const corrupt = new PIXI.Graphics();
      corrupt.blendMode = "multiply";
      world.addChild(corrupt);

      // subtle heat-haze/unease while warped
      const disp = new PIXI.Sprite(PIXI.Texture.from(noiseCanvas()));
      disp.renderable = false;
      disp.scale.set(3);
      app.stage.addChild(disp);
      const dispF = new PIXI.DisplacementFilter({ sprite: disp, scale: 0 });
      world.filters = [dispF];

      const parts = new PIXI.Container();
      app.stage.addChild(parts);
      parts.filters = [new AdvancedBloomFilter({ threshold: 0.45, bloomScale: 0.8, blur: 7, quality: 4 })];
      const pool: { g: InstanceType<typeof PIXI.Graphics>; vx: number; vy: number; life: number; max: number; ember: boolean }[] = [];
      const PCAP = Math.round(110 * budget.particles);

      const fx = new PIXI.Container();
      app.stage.addChild(fx);
      fx.filters = [new AdvancedBloomFilter({ threshold: 0.3, bloomScale: 1.5, blur: 10, quality: 4 })];

      const fit = () => {
        const W = app.screen.width;
        const Ht = app.screen.height;
        for (const s of [...darkSprites, ...litSprites]) {
          const sc = Math.max(W / s.texture.width, Ht / s.texture.height);
          s.scale.set(sc);
          s.position.set(W / 2, Ht / 2);
        }
        disp.position.set(W / 2, Ht / 2);
        corrupt.clear();
        corrupt.rect(0, 0, W, Ht).fill(0x6a2a2a);
      };
      fit();
      const onResize = () => fit();
      window.addEventListener("resize", onResize);

      const spawn = (ember: boolean) => {
        if (pool.length >= PCAP) return;
        const W = app.screen.width;
        const Ht = app.screen.height;
        const g = new PIXI.Graphics();
        const r = ember ? 1 + Math.random() * 1.8 : 1.4 + Math.random() * 1.8;
        g.circle(0, 0, r).fill(ember ? 0xff7a2a : 0xd6ee8a);
        g.position.set(Math.random() * W, ember ? Ht * (0.55 + Math.random() * 0.45) : Math.random() * Ht);
        parts.addChild(g);
        pool.push({ g, vx: (Math.random() - 0.5) * (ember ? 16 : 10), vy: ember ? -26 - Math.random() * 44 : (Math.random() - 0.5) * 12, life: 0, max: 2 + Math.random() * 3, ember });
      };

      let H = 0;
      let target = 0;
      let t = 0;
      const tick = (tk: { deltaMS: number }) => {
        const dt = tk.deltaMS / 1000;
        t += dt;
        H += (target - H) * Math.min(1, dt * 2.2);
        litWorld.alpha = H;
        corrupt.alpha = (1 - H) * 0.4;
        dispF.scale.x = dispF.scale.y = (1 - H) * 10 + Math.sin(t * 2) * (1 - H) * 3;
        disp.position.set(app.screen.width / 2 + Math.sin(t * 1.3) * 12, app.screen.height / 2 + Math.cos(t) * 12);

        if (Math.random() < (1 - H) * 0.8) spawn(true);
        if (Math.random() < H * 0.5) spawn(false);
        for (let i = pool.length - 1; i >= 0; i--) {
          const p = pool[i];
          p.life += dt;
          p.g.position.x += p.vx * dt;
          p.g.position.y += p.vy * dt;
          p.g.alpha = Math.sin(Math.min(1, p.life / p.max) * Math.PI) * (p.ember ? 0.85 : 0.8);
          if (p.life >= p.max) {
            p.g.destroy();
            pool.splice(i, 1);
          }
        }
      };
      app.ticker.add(tick);
      api.current.setHeal = (v: number) => {
        target = Math.max(0, Math.min(1, v));
      };

      api.current.strike = (fx0: number, fy0: number) => {
        const cx = fx0 * app.screen.width;
        const cy = fy0 * app.screen.height;
        const cont = new PIXI.Container();
        cont.position.set(cx, cy);
        fx.addChild(cont);
        const seed = Math.random();
        const rays = 7 + Math.floor(seed * 9);
        for (let i = 0; i < rays; i++) {
          const g = new PIXI.Graphics();
          const ang = (i / rays) * Math.PI * 2 + seed * 6;
          const len = 110 + Math.random() * 230;
          g.moveTo(0, 0).lineTo(Math.cos(ang) * len, Math.sin(ang) * len).stroke({ color: 0xffe6a8, width: 2 + Math.random() * 3, alpha: 0.95 });
          cont.addChild(g);
        }
        const flash = new PIXI.Graphics();
        flash.circle(0, 0, 54).fill({ color: 0xffffff, alpha: 0.95 });
        cont.addChild(flash);
        const start = t;
        const anim = () => {
          const k = (t - start) / 0.6;
          cont.alpha = Math.max(0, 1 - k);
          cont.scale.set(0.25 + k * 1.3);
          if (k >= 1) {
            cont.destroy({ children: true });
            app.ticker.remove(anim);
          }
        };
        app.ticker.add(anim);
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
