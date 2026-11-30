"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { deviceBudget } from "@/lib/perf/device";

export type CodexStageHandle = { rewrite: () => Promise<void> };

// a little greyscale noise texture to drive the corruption displacement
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
 * The Codex's living illustration (Pixi/WebGL). It shows the corrupted "lie" plate, breathing with a dark
 * displacement shimmer, and holds the true plate hidden beneath it. Calling rewrite() plays the cinematic: the
 * page shudders, a gold pen-sweep wipes the truth across it left-to-right trailing sparks, the lantern bloom
 * flares, and the corruption settles into the real page. Budget-aware for cheap Chromebooks.
 */
export const CodexStage = forwardRef<CodexStageHandle, { lie: string; truth: string }>(function CodexStage({ lie, truth }, ref) {
  const host = useRef<HTMLDivElement>(null);
  const impl = useRef<CodexStageHandle>({ rewrite: async () => {} });
  useImperativeHandle(ref, () => ({ rewrite: () => impl.current.rewrite() }), []);

  useEffect(() => {
    let destroyed = false;
    let cleanup = () => {};
    const el = host.current;
    if (!el) return;

    (async () => {
      const PIXI = await import("pixi.js");
      await import("pixi.js/unsafe-eval");
      const { AdvancedBloomFilter } = await import("pixi-filters");
      const gsap = (await import("gsap")).default;
      if (destroyed) return;

      const budget = deviceBudget();
      const app = new PIXI.Application();
      await app.init({
        resizeTo: el,
        backgroundAlpha: 0,
        antialias: true,
        resolution: Math.min(window.devicePixelRatio || 1, budget.resolution),
        autoDensity: true,
        preference: "webgl",
        powerPreference: "high-performance",
      });
      if (destroyed) return app.destroy(true);
      el.appendChild(app.canvas);
      app.canvas.style.position = "absolute";
      app.canvas.style.inset = "0";

      const [lieTex, trueTex] = await Promise.all([PIXI.Assets.load(lie), PIXI.Assets.load(truth)]);
      if (destroyed) return app.destroy(true);

      const scene = new PIXI.Container();
      app.stage.addChild(scene);

      const trueSprite = new PIXI.Sprite(trueTex);
      const lieSprite = new PIXI.Sprite(lieTex);
      for (const s of [trueSprite, lieSprite]) s.anchor.set(0.5);
      // the lie sits underneath; the truth is layered on TOP and revealed by a growing mask so it wipes over the lie
      scene.addChild(lieSprite);
      scene.addChild(trueSprite);

      // the truth is revealed through a mask that grows left->right during the rewrite
      const mask = new PIXI.Graphics();
      scene.addChild(mask);
      trueSprite.mask = mask;
      let revealW = 0;
      const drawMask = () => {
        mask.clear();
        mask.rect(0, 0, revealW, app.screen.height).fill(0xffffff);
      };

      // corruption: a dark displacement shimmer + a desaturating, dim colour grade on the lie
      const disp = new PIXI.Sprite(PIXI.Texture.from(noiseCanvas()));
      disp.anchor.set(0.5);
      disp.scale.set(3);
      disp.renderable = false;
      scene.addChild(disp);
      const dispF = new PIXI.DisplacementFilter({ sprite: disp, scale: 12 });
      const grade = new PIXI.ColorMatrixFilter();
      grade.saturate(-0.35, false);
      grade.brightness(0.82, true);
      lieSprite.filters = [dispF, grade];

      // a bruised vignette that fades as the lie leaves
      const bruise = new PIXI.Graphics();
      const drawBruise = () => {
        bruise.clear();
        bruise.rect(0, 0, app.screen.width, app.screen.height).fill({ color: 0x3a0f14, alpha: 0.28 });
      };
      bruise.blendMode = "multiply";
      scene.addChild(bruise);

      // the gold pen-sweep + its sparks, both lit by a bloom
      const fx = new PIXI.Container();
      scene.addChild(fx);
      const sweep = new PIXI.Graphics();
      fx.addChild(sweep);
      const sparks = new PIXI.Container();
      fx.addChild(sparks);
      const bloom = new AdvancedBloomFilter({ threshold: 0.45, bloomScale: 1.0, blur: 8, quality: 4 });
      fx.filters = [bloom];

      // a full-frame gold flash as the truth lands
      const flash = new PIXI.Graphics();
      scene.addChild(flash);
      const drawFlash = (a: number) => {
        flash.clear();
        if (a > 0.001) flash.rect(0, 0, app.screen.width, app.screen.height).fill({ color: 0xffe6a8, alpha: a });
      };

      const fit = () => {
        const W = app.screen.width;
        const H = app.screen.height;
        for (const s of [trueSprite, lieSprite]) {
          // overscale past cover so the plate's own painted border is cropped away (our gold frame is the only frame)
          const sc = Math.max(W / s.texture.width, H / s.texture.height) * 1.13;
          s.scale.set(sc);
          s.position.set(W / 2, H / 2);
        }
        disp.position.set(W / 2, H / 2);
        drawMask();
        drawBruise();
      };
      fit();
      const onResize = () => fit();
      window.addEventListener("resize", onResize);

      // the lie never sits still — a slow, uneasy drift of the displacement map
      let t = 0;
      const tick = (tk: { deltaMS: number }) => {
        t += tk.deltaMS / 1000;
        disp.position.set(app.screen.width / 2 + Math.sin(t * 1.1) * 10, app.screen.height / 2 + Math.cos(t * 0.8) * 10);
      };
      app.ticker.add(tick);

      impl.current.rewrite = () =>
        new Promise<void>((done) => {
          const W = app.screen.width;
          const H = app.screen.height;
          const spark = (x: number, big = false) => {
            const p = new PIXI.Graphics();
            const r = (big ? 3 : 1.5) + Math.random() * (big ? 4 : 3);
            p.circle(0, 0, r).fill(0xffe6a8);
            p.position.set(x, Math.random() * H);
            sparks.addChild(p);
            gsap.to(p, { alpha: 0, duration: 0.7 + Math.random() * 0.4, ease: "power1.in", onComplete: () => p.destroy() });
            gsap.to(p.position, { x: p.x + (Math.random() * 60 - 30), y: p.y - 40 - Math.random() * 40, duration: 1 });
          };
          const tl = gsap.timeline({ onComplete: done });
          // the page recoils, the corruption boils up
          tl.to(dispF.scale, { x: 60, y: 60, duration: 0.3, yoyo: true, repeat: 1, ease: "power2.out" });
          // the truth is written across, a glowing nib leading, sparks trailing
          const st = { x: 0 };
          tl.to(
            st,
            {
              x: W,
              duration: 1.7,
              ease: "power1.inOut",
              onUpdate: () => {
                revealW = st.x;
                drawMask();
                sweep.clear();
                // a wide warm glow behind a bright gold nib
                sweep.rect(st.x - 26, 0, 52, H).fill({ color: 0xf4b23c, alpha: 0.22 });
                sweep.rect(st.x - 3, 0, 7, H).fill({ color: 0xfff0c0, alpha: 0.98 });
                if (Math.random() < 0.9) spark(st.x);
                if (Math.random() < 0.25) spark(st.x, true);
              },
              onComplete: () => sweep.clear(),
            },
            "<",
          );
          // the corruption lifts as the truth lands
          tl.to(bruise, { alpha: 0, duration: 1.1 }, "<");
          tl.to(dispF.scale, { x: 0, y: 0, duration: 0.9 }, "<");
          // the lantern catches: a flash and a bloom flare
          const fl = { a: 0 };
          tl.to(fl, { a: 0.55, duration: 0.18, yoyo: true, repeat: 1, ease: "power2.out", onUpdate: () => drawFlash(fl.a) }, "-=0.5");
          tl.to(bloom, { bloomScale: 2.8, duration: 0.4, yoyo: true, repeat: 1, ease: "power2.out" }, "<");
          // a last breath of dust rising
          tl.add(() => {
            for (let i = 0; i < 18; i++) spark(Math.random() * W, Math.random() < 0.3);
          }, "-=0.3");
        });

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
  }, [lie, truth]);

  return <div ref={host} className="absolute inset-0" aria-hidden />;
});
