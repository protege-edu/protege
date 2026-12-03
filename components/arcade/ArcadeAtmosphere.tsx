"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import type * as PixiNS from "pixi.js";
import { deviceBudget } from "@/lib/perf/device";
import { glowTexture } from "./engine/textures";

export interface AtmosphereHandle {
  /** send a swarm of light drifting toward a point (0..1 of width), tinted — called when a game is hovered. */
  pulse(xFrac: number, color: number): void;
}

interface Fly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  speed: number;
  size: number;
  tint: number;
  pull: number; // 0 normal; >0 = being drawn toward a pulse target
  tx: number;
  ty: number;
  s: PixiNS.Sprite;
}

/**
 * The living night behind the arcade: a drifting field of fireflies lit by Gloam's lantern, a slow warm glow that
 * breathes, and a hair of parallax on the far hills. Pure ambience over the painted valley — GPU via Pixi, scaled
 * by deviceBudget so a Chromebook still floats. Transparent canvas: the painted valley shows underneath, and if
 * there's no WebGL (tier "none") or reduced motion, this stays calm/empty and the static valley carries the look.
 */
export const ArcadeAtmosphere = forwardRef<AtmosphereHandle, { reduce: boolean }>(function ArcadeAtmosphere({ reduce }, ref) {
  const host = useRef<HTMLDivElement | null>(null);
  const impl = useRef<AtmosphereHandle | null>(null);

  useImperativeHandle(ref, () => ({ pulse: (x, c) => impl.current?.pulse(x, c) }), []);

  useEffect(() => {
    let destroyed = false;
    let app: PixiNS.Application | null = null;
    const budget = deviceBudget();
    if (budget.tier === "none") return; // no WebGL → the static valley is the whole look

    (async () => {
      const PIXI = (await import("pixi.js")) as typeof PixiNS;
      await import("pixi.js/unsafe-eval");
      const { AdvancedBloomFilter } = (await import("pixi-filters")) as unknown as {
        AdvancedBloomFilter: new (o: Record<string, unknown>) => PixiNS.Filter;
      };
      if (destroyed || !host.current) return;

      app = new PIXI.Application();
      await app.init({
        resizeTo: host.current,
        backgroundAlpha: 0,
        antialias: false,
        resolution: Math.min(window.devicePixelRatio || 1, budget.resolution),
        autoDensity: true,
        preference: "webgl",
      });
      if (destroyed) {
        app.destroy(true);
        return;
      }
      host.current.appendChild(app.canvas);

      const flyTex = glowTexture(PIXI, 40, "244,219,160", 0.34);
      const glowTex = glowTexture(PIXI, 320, "226,140,60", 0.3); // warm lantern pool, rust-gold (ambience, not the "understood" gold)

      const lightFx = new PIXI.Container();
      app.stage.addChild(lightFx);
      if (budget.bloom) lightFx.filters = [new AdvancedBloomFilter({ threshold: 0.16, bloomScale: 1.4, blur: 10, quality: budget.tier === "high" ? 5 : 4 })];

      // the lantern's warm pool, low-right where Gloam stands, breathing
      const pool = new PIXI.Sprite(glowTex);
      pool.anchor.set(0.5);
      pool.alpha = 0.5;
      lightFx.addChild(pool);

      let W = app.screen.width;
      let H = app.screen.height;
      const count = reduce ? Math.round(12 * budget.particles) : Math.round(95 * budget.particles);
      const flies: Fly[] = [];
      for (let i = 0; i < count; i++) {
        const s = new PIXI.Sprite(flyTex);
        s.anchor.set(0.5);
        const scale = 0.16 + (i % 6) * 0.08; // a range from tiny sparks to fat lantern-bugs
        s.scale.set(scale);
        lightFx.addChild(s);
        flies.push({
          x: Math.random() * W,
          y: Math.random() * H,
          vx: (Math.random() - 0.5) * 6,
          vy: -4 - Math.random() * 6,
          phase: Math.random() * Math.PI * 2,
          speed: 0.4 + Math.random() * 0.8,
          size: scale,
          tint: 0xf4dba0,
          pull: 0,
          tx: 0,
          ty: 0,
          s,
        });
      }

      const layout = () => {
        if (!app) return;
        W = app.screen.width;
        H = app.screen.height;
        pool.position.set(W * 0.82, H * 0.86);
        pool.scale.set(Math.max(1, W / 900));
      };
      layout();
      app.renderer.on("resize", layout);

      impl.current = {
        pulse(xFrac: number, color: number) {
          if (reduce) return;
          const tx = xFrac * W;
          const ty = H * (0.3 + Math.random() * 0.3);
          let n = 0;
          for (const f of flies) {
            if (n++ % 2 === 0) continue; // half the swarm responds
            f.pull = 1;
            f.tx = tx;
            f.ty = ty;
            f.tint = color;
          }
        },
      };

      let t = 0;
      app.ticker.add((tk: PixiNS.Ticker) => {
        const dt = Math.min(0.05, tk.deltaMS / 1000);
        t += dt;
        pool.alpha = 0.42 + Math.sin(t * 0.8) * (reduce ? 0.02 : 0.1);
        for (const f of flies) {
          f.phase += dt * f.speed;
          if (f.pull > 0) {
            // drawn toward a hovered game, then released back to drifting
            f.x += (f.tx - f.x) * dt * 2.2;
            f.y += (f.ty - f.y) * dt * 2.2;
            f.pull -= dt * 0.5;
            if (f.pull <= 0) f.tint = 0xf4dba0;
          } else {
            f.x += (f.vx + Math.cos(f.phase) * 10) * dt;
            f.y += f.vy * dt;
            if (f.y < -20) {
              f.y = H + 20;
              f.x = Math.random() * W;
            }
            if (f.x < -20) f.x = W + 20;
            if (f.x > W + 20) f.x = -20;
          }
          f.s.position.set(f.x, f.y);
          f.s.tint = f.tint;
          f.s.alpha = 0.4 + (Math.sin(f.phase * 1.6) * 0.5 + 0.5) * 0.6;
        }
      });
    })();

    return () => {
      destroyed = true;
      impl.current = null;
      if (app) {
        try {
          app.destroy(true, { children: true });
        } catch {
          /* already gone */
        }
      }
    };
  }, [reduce]);

  return <div ref={host} aria-hidden className="absolute inset-0" />;
});
