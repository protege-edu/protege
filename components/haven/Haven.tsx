"use client";

import { useEffect, useRef } from "react";
import { deviceBudget } from "@/lib/perf/device";

function glowCanvas(size = 256, color = "255,255,255", soft = 0.0) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (!g) return c;
  const grd = g.createRadialGradient(size / 2, size / 2, size * soft, size / 2, size / 2, size / 2);
  grd.addColorStop(0, `rgba(${color},1)`);
  grd.addColorStop(0.55, `rgba(${color},0.6)`);
  grd.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return c;
}

function fogCanvas(size = 512) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (!g) return c;
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, "rgba(4,7,11,0)");
  grd.addColorStop(0.5, "rgba(4,7,11,0)");
  grd.addColorStop(0.78, "rgba(3,6,10,0.72)");
  grd.addColorStop(1, "rgba(2,4,8,0.98)");
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return c;
}

const DARK = [0, 1, 2, 3].map((k) => `/art/senior/valley-${k}-dark.webp`);
const LIT = [0, 1, 2, 3].map((k) => `/art/senior/valley-${k}-lit.webp`);

/**
 * The Haven — you carve a sanctuary of light out of a dark painted valley. Click to plant a lantern: a warm pool
 * reveals the LIT painted valley beneath the dark, a lantern stands in it, and fireflies drift up. Each lantern
 * costs fireflies (earned by teaching). The premium look is the painted valley + the dark→lit reveal through a
 * soft light-mask; the strategy is where you spend your light. Budget-aware. onPlace()/canPlace gate spending.
 */
type Mode = "lantern" | "garden" | "grove";
export type HavenSave = { lanterns: [number, number][]; gardens: [number, number][]; groves: [number, number][] };

export function Haven({ mode, canPlace, onPlace, onProduce, initial, onChange }: { mode: Mode; canPlace: (m: Mode) => boolean; onPlace: (m: Mode) => void; onProduce: (n: number) => void; initial?: HavenSave | null; onChange?: (s: HavenSave) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const live = useRef({ mode, canPlace, onPlace, onProduce, onChange });
  // keep the Pixi loop reading the latest props/callbacks, synced in an effect (not during render)
  useEffect(() => {
    live.current = { mode, canPlace, onPlace, onProduce, onChange };
  });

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
      await app.init({ resizeTo: el, backgroundAlpha: 1, background: 0x05080a, antialias: false, resolution: Math.min(window.devicePixelRatio || 1, budget.resolution), autoDensity: true, preference: "webgl", powerPreference: "high-performance" });
      if (destroyed) return app.destroy(true);
      el.appendChild(app.canvas);
      app.canvas.style.position = "absolute";
      app.canvas.style.inset = "0";

      const tex = (c: HTMLCanvasElement) => PIXI.Texture.from(c);
      const revealTex = tex(glowCanvas(256, "255,255,255", 0.15));
      const warmTex = tex(glowCanvas(256, "255,206,122"));

      const [darkTex, litTex, lanternTex, gardenTex, groveTex] = await Promise.all([
        Promise.all(DARK.map((s) => PIXI.Assets.load(s))),
        Promise.all(LIT.map((s) => PIXI.Assets.load(s))),
        PIXI.Assets.load("/art/senior/haven/lantern.webp").catch(() => null),
        PIXI.Assets.load("/art/senior/haven/garden.webp").catch(() => null),
        PIXI.Assets.load("/art/senior/haven/grove.webp").catch(() => null),
      ]);
      if (destroyed) return app.destroy(true);

      const fitSprite = (s: InstanceType<typeof PIXI.Sprite>) => {
        const sc = Math.max(app.screen.width / s.texture.width, app.screen.height / s.texture.height);
        s.scale.set(sc);
        s.position.set(app.screen.width / 2, app.screen.height / 2);
      };

      const darkWorld = new PIXI.Container();
      const litWorld = new PIXI.Container();
      app.stage.addChild(darkWorld);
      app.stage.addChild(litWorld);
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

      // the light-mask: soft pools accumulated into a render-texture so the reveal is SOFT. (A container of sprites
      // used directly as a mask is rectangular — this keeps the glow's alpha.)
      const maskRT = PIXI.RenderTexture.create({ width: Math.max(2, app.screen.width), height: Math.max(2, app.screen.height) });
      const maskSprite = new PIXI.Sprite(maskRT);
      litWorld.mask = maskSprite;
      const poolContainer = new PIXI.Container();

      // the dark tide: a creeping dark that advances inward over time and is pushed back when you plant light
      const fog = new PIXI.Sprite(tex(fogCanvas()));
      fog.anchor.set(0.5);
      app.stage.addChild(fog);
      let tide = 0.35; // 0 = pushed to the edges, 1 = closing in

      const warmLayer = new PIXI.Container();
      warmLayer.filters = [new AdvancedBloomFilter({ threshold: 0.4, bloomScale: 0.9, blur: 8, quality: 4 })];
      app.stage.addChild(warmLayer);
      const lanternLayer = new PIXI.Container();
      app.stage.addChild(lanternLayer);
      const flyLayer = new PIXI.Container();
      flyLayer.filters = [new AdvancedBloomFilter({ threshold: 0.4, bloomScale: 1.1, blur: 6, quality: 4 })];
      app.stage.addChild(flyLayer);

      const flies: { s: InstanceType<typeof PIXI.Sprite>; vx: number; vy: number; life: number; max: number }[] = [];

      const fit = () => {
        [...darkSprites, ...litSprites].forEach(fitSprite);
        maskRT.resize(Math.max(2, app.screen.width), Math.max(2, app.screen.height));
        fog.position.set(app.screen.width / 2, app.screen.height / 2);
      };
      fit();
      const onResize = () => fit();
      window.addEventListener("resize", onResize);

      const lanterns: { x: number; y: number }[] = [];
      const plantLantern = (x: number, y: number) => {
        lanterns.push({ x, y });
        tide = Math.max(0, tide - 0.13); // light pushes the dark back
        // reveal pool (grows into the mask)
        const pool = new PIXI.Sprite(revealTex);
        pool.anchor.set(0.5);
        pool.position.set(x, y);
        pool.scale.set(0.1);
        poolContainer.addChild(pool);
        gsap.to(pool.scale, { x: 1.4, y: 1.4, duration: 1.1, ease: "power2.out" });

        // warm glow
        const glow = new PIXI.Sprite(warmTex);
        glow.anchor.set(0.5);
        glow.position.set(x, y);
        glow.scale.set(0.1);
        glow.alpha = 0;
        glow.blendMode = "add";
        warmLayer.addChild(glow);
        gsap.to(glow, { alpha: 0.7, duration: 0.8 });
        gsap.to(glow.scale, { x: 1.1, y: 1.1, duration: 1.0, ease: "power2.out" });

        // the painted lantern (anchored at its base)
        if (lanternTex) {
          const lant = new PIXI.Sprite(lanternTex);
          lant.anchor.set(0.5, 1);
          lant.position.set(x, y + 10);
          const h = 150;
          lant.scale.set(h / lant.texture.height);
          lant.alpha = 0;
          lant.y += 14;
          lanternLayer.addChild(lant);
          gsap.to(lant, { alpha: 1, y: y + 10, duration: 0.5, ease: "power2.out" });
        }

        // a puff of fireflies
        for (let i = 0; i < 10; i++) {
          const s = new PIXI.Sprite(warmTex);
          s.anchor.set(0.5);
          s.scale.set(0.02 + Math.random() * 0.03);
          s.position.set(x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 30);
          s.tint = 0xf4e089;
          flyLayer.addChild(s);
          flies.push({ s, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 40, life: 0, max: 1.5 + Math.random() * 1.5 });
        }
      };

      // gardens invest (produce fireflies slowly) — but a garden crowded by too many lanterns WILTS and dies, and
      // you lose it. Light holds the dark; life needs room to breathe. That balance is the risk.
      type Garden = { x: number; y: number; health: number; baseScale: number; sprite: InstanceType<typeof PIXI.Sprite> | null; glow: InstanceType<typeof PIXI.Sprite>; pool: InstanceType<typeof PIXI.Sprite> };
      const gardens: Garden[] = [];
      const plantGarden = (x: number, y: number) => {
        tide = Math.max(0, tide - 0.05);
        const pool = new PIXI.Sprite(revealTex);
        pool.anchor.set(0.5);
        pool.position.set(x, y);
        pool.scale.set(0.1);
        poolContainer.addChild(pool);
        gsap.to(pool.scale, { x: 0.8, y: 0.8, duration: 1, ease: "power2.out" });
        const glow = new PIXI.Sprite(warmTex);
        glow.anchor.set(0.5);
        glow.position.set(x, y);
        glow.scale.set(0.1);
        glow.alpha = 0;
        glow.tint = 0xbfe08a;
        glow.blendMode = "add";
        warmLayer.addChild(glow);
        gsap.to(glow, { alpha: 0.5, duration: 0.8 });
        gsap.to(glow.scale, { x: 0.68, y: 0.68, duration: 1, ease: "power2.out" });
        let sprite: InstanceType<typeof PIXI.Sprite> | null = null;
        let baseScale = 1;
        if (gardenTex) {
          sprite = new PIXI.Sprite(gardenTex);
          sprite.anchor.set(0.5, 1);
          sprite.position.set(x, y + 10);
          baseScale = 104 / sprite.texture.height;
          sprite.scale.set(baseScale);
          sprite.alpha = 0;
          lanternLayer.addChild(sprite);
          gsap.to(sprite, { alpha: 1, duration: 0.5 });
        }
        gardens.push({ x, y, health: 1, baseScale, sprite, glow, pool });
      };

      // moth groves draw moths FAST — but only in the DARK (no lantern nearby). They don't light the valley and
      // they don't wilt; they belong to the dark. Place them in the risky edges, away from your light.
      const groves: { x: number; y: number }[] = [];
      const plantGrove = (x: number, y: number) => {
        const glow = new PIXI.Sprite(warmTex);
        glow.anchor.set(0.5);
        glow.position.set(x, y);
        glow.scale.set(0.1);
        glow.alpha = 0;
        glow.tint = 0x9a7fe0;
        glow.blendMode = "add";
        warmLayer.addChild(glow);
        gsap.to(glow, { alpha: 0.42, duration: 0.8 });
        gsap.to(glow.scale, { x: 0.5, y: 0.5, duration: 1, ease: "power2.out" });
        if (groveTex) {
          const g = new PIXI.Sprite(groveTex);
          g.anchor.set(0.5, 1);
          g.position.set(x, y + 10);
          g.scale.set(108 / g.texture.height);
          g.alpha = 0;
          lanternLayer.addChild(g);
          gsap.to(g, { alpha: 1, duration: 0.5 });
        }
        groves.push({ x, y });
      };

      const emitChange = () => {
        const W = app.screen.width;
        const Ht = app.screen.height;
        live.current.onChange?.({
          lanterns: lanterns.map((l) => [l.x / W, l.y / Ht]),
          gardens: gardens.map((g) => [g.x / W, g.y / Ht]),
          groves: groves.map((g) => [g.x / W, g.y / Ht]),
        });
      };

      // restore a saved haven, or start with a single lantern so it isn't pure black
      if (initial && (initial.lanterns.length || initial.gardens.length || initial.groves.length)) {
        for (const [nx, ny] of initial.lanterns) plantLantern(nx * app.screen.width, ny * app.screen.height);
        for (const [nx, ny] of initial.gardens) plantGarden(nx * app.screen.width, ny * app.screen.height);
        for (const [nx, ny] of initial.groves) plantGrove(nx * app.screen.width, ny * app.screen.height);
      } else {
        plantLantern(app.screen.width * 0.5, app.screen.height * 0.62);
      }

      app.stage.eventMode = "static";
      app.stage.hitArea = app.screen;
      app.stage.on("pointertap", (e: { global: { x: number; y: number } }) => {
        const m = live.current.mode;
        if (!live.current.canPlace(m)) return;
        if (m === "lantern") plantLantern(e.global.x, e.global.y);
        else if (m === "garden") plantGarden(e.global.x, e.global.y);
        else plantGrove(e.global.x, e.global.y);
        live.current.onPlace(m);
        emitChange();
      });

      // gardens draw MOTHS (a collectible), slowly — NOT fireflies. Fireflies come ONLY from teaching; the Haven
      // only ever spends them. onProduce hands up whole moths, accumulated so fractions aren't lost.
      let prodAccum = 0;
      const PER_GARDEN_PER_SEC = 1.5 / 3600;
      const PER_GROVE_PER_SEC = 3 / 3600; // groves draw moths faster, but only in the dark

      const tick = (tk: { deltaMS: number }) => {
        const dt = tk.deltaMS / 1000;
        // redraw the soft light-mask from the growing pools
        app.renderer.render({ container: poolContainer, target: maskRT, clear: true });
        // the dark tide creeps in over time
        tide = Math.min(1, tide + 0.015 * dt);
        const base = Math.hypot(app.screen.width, app.screen.height) / 512;
        fog.scale.set(base * (2.4 - tide * 1.7));
        fog.alpha = 0.6 + tide * 0.4;
        // gardens: too many lanterns nearby -> wilt; room to breathe -> recover; dead -> lost
        const CROWD_R2 = 175 * 175;
        let alive = 0;
        for (let i = gardens.length - 1; i >= 0; i--) {
          const gd = gardens[i];
          let near = 0;
          for (const ln of lanterns) {
            const dx = ln.x - gd.x;
            const dy = ln.y - gd.y;
            if (dx * dx + dy * dy < CROWD_R2) near++;
          }
          gd.health = Math.max(0, Math.min(1, gd.health + (near >= 3 ? -0.08 : 0.02) * dt));
          if (gd.sprite) {
            gd.sprite.tint = gd.health > 0.5 ? 0xffffff : 0xb59a66; // browns as it wilts
            gd.sprite.scale.y = gd.baseScale * (0.72 + gd.health * 0.28); // droops
          }
          gd.glow.alpha = 0.5 * gd.health;
          if (gd.health <= 0) {
            const d = gd;
            if (d.sprite) gsap.to(d.sprite, { alpha: 0, duration: 0.8, onComplete: () => d.sprite?.destroy() });
            gsap.to(d.glow, { alpha: 0, duration: 0.8, onComplete: () => d.glow.destroy() });
            gsap.to(d.pool, { alpha: 0, duration: 0.8, onComplete: () => d.pool.destroy() });
            gardens.splice(i, 1);
            emitChange();
            continue;
          }
          alive++;
        }
        // groves draw moths fast, but only in the dark (no lantern within range)
        let dimGroves = 0;
        const GROVE_R2 = 180 * 180;
        for (const gr of groves) {
          let lit = false;
          for (const ln of lanterns) {
            const dx = ln.x - gr.x;
            const dy = ln.y - gr.y;
            if (dx * dx + dy * dy < GROVE_R2) {
              lit = true;
              break;
            }
          }
          if (!lit) dimGroves++;
        }
        // living gardens + dark groves draw moths, slowly
        const mothRate = alive * PER_GARDEN_PER_SEC + dimGroves * PER_GROVE_PER_SEC;
        if (mothRate > 0) {
          prodAccum += mothRate * dt;
          if (prodAccum >= 1) {
            const n = Math.floor(prodAccum);
            prodAccum -= n;
            live.current.onProduce(n);
          }
        }
        // dark groves breathe out pale moths
        if (dimGroves && Math.random() < 0.3) {
          const gr = groves[Math.floor(Math.random() * groves.length)];
          const s = new PIXI.Sprite(warmTex);
          s.anchor.set(0.5);
          s.scale.set(0.015 + Math.random() * 0.02);
          s.tint = 0xb9a0ec;
          s.position.set(gr.x + (Math.random() - 0.5) * 50, gr.y - 10);
          flyLayer.addChild(s);
          flies.push({ s, vx: (Math.random() - 0.5) * 18, vy: -16 - Math.random() * 22, life: 0, max: 2.5 + Math.random() * 2 });
        }
        // gardens breathe out fireflies
        if (gardens.length && Math.random() < 0.4) {
          const gd = gardens[Math.floor(Math.random() * gardens.length)];
          const s = new PIXI.Sprite(warmTex);
          s.anchor.set(0.5);
          s.scale.set(0.02 + Math.random() * 0.02);
          s.tint = 0xd6ee8a;
          s.position.set(gd.x + (Math.random() - 0.5) * 50, gd.y - 10);
          flyLayer.addChild(s);
          flies.push({ s, vx: (Math.random() - 0.5) * 20, vy: -22 - Math.random() * 28, life: 0, max: 2 + Math.random() * 2 });
        }
        for (let i = flies.length - 1; i >= 0; i--) {
          const f = flies[i];
          f.life += dt;
          f.s.position.x += f.vx * dt;
          f.s.position.y += f.vy * dt;
          f.s.alpha = Math.sin(Math.min(1, f.life / f.max) * Math.PI);
          if (f.life >= f.max) {
            f.s.destroy();
            flies.splice(i, 1);
          }
        }
      };
      app.ticker.add(tick);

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

  return <div ref={host} className="absolute inset-0" />;
}
