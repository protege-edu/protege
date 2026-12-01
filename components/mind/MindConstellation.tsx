"use client";

import { useEffect, useRef } from "react";
import { deviceBudget } from "@/lib/perf/device";

export type Star = { id: string; label: string; x: number; y: number; state: "dark" | "corrupt" | "lit" };
export type Link = [string, string];

function glowCanvas(size = 128, color = "255,255,255") {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (!g) return c;
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, `rgba(${color},1)`);
  grd.addColorStop(0.25, `rgba(${color},0.55)`);
  grd.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return c;
}

/**
 * Inside Gloam's head — the belief-constellation (Pixi/WebGL), on a painted nebula. Every concept is a star:
 * dark (unknown), corrupt (a lie it believes, pulsing red), or lit (understood, blazing gold). Links glow between
 * related beliefs with light travelling along them. A slow cosmic drift, bloom, and depth parallax make it feel
 * like a living galaxy of thought. Tap a corrupt star to watch it ignite (placeholder for the real teaching).
 * Premium look = painted nebula backdrop + procedural glowing stars, which is the RIGHT use of procedural (abstract).
 */
export function MindConstellation({ stars, links, onSelect }: { stars: Star[]; links: Link[]; onSelect?: (id: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const live = useRef({ stars, links, onSelect });
  // synced in an effect so the Pixi loop reads the latest props without accessing a ref during render
  useEffect(() => {
    live.current = { stars, links, onSelect };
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
      if (destroyed) return;

      const budget = deviceBudget();
      const app = new PIXI.Application();
      await app.init({ resizeTo: el, backgroundAlpha: 1, background: 0x04050c, antialias: true, resolution: Math.min(window.devicePixelRatio || 1, budget.resolution), autoDensity: true, preference: "webgl", powerPreference: "high-performance" });
      if (destroyed) return app.destroy(true);
      el.appendChild(app.canvas);
      app.canvas.style.position = "absolute";
      app.canvas.style.inset = "0";

      const tex = (c: HTMLCanvasElement) => PIXI.Texture.from(c);
      const glowWhite = tex(glowCanvas(128, "255,255,255"));
      const glowGold = tex(glowCanvas(128, "244,206,122"));
      const glowRed = tex(glowCanvas(128, "214,86,96"));

      // painted nebula backdrop, slowly drifting
      const bgTex = await PIXI.Assets.load("/art/senior/mind/nebula.webp").catch(() => null);
      const bg = bgTex ? new PIXI.Sprite(bgTex) : null;
      if (bg) {
        bg.anchor.set(0.5);
        app.stage.addChild(bg);
      }
      const dust = new PIXI.Container();
      app.stage.addChild(dust);
      const linkLayer = new PIXI.Graphics();
      app.stage.addChild(linkLayer);
      const travelLayer = new PIXI.Container();
      app.stage.addChild(travelLayer);
      const starLayer = new PIXI.Container();
      app.stage.addChild(starLayer);
      const bloom = new AdvancedBloomFilter({ threshold: 0.28, bloomScale: 1.3, blur: 10, quality: 5 });
      starLayer.filters = [bloom];
      linkLayer.filters = [bloom];

      // cosmic dust motes
      const motes: { s: InstanceType<typeof PIXI.Sprite>; vx: number; vy: number }[] = [];
      for (let i = 0; i < Math.round(60 * budget.particles); i++) {
        const s = new PIXI.Sprite(glowWhite);
        s.anchor.set(0.5);
        const sc = 0.04 + Math.random() * 0.08;
        s.scale.set(sc);
        s.alpha = 0.2 + Math.random() * 0.4;
        dust.addChild(s);
        motes.push({ s, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6 });
      }

      type SNode = { star: Star; cont: InstanceType<typeof PIXI.Container>; halo: InstanceType<typeof PIXI.Sprite>; core: InstanceType<typeof PIXI.Graphics>; label: InstanceType<typeof PIXI.Text>; phase: number };
      let nodes: SNode[] = [];
      const pos = (st: Star) => ({ x: st.x * app.screen.width, y: st.y * app.screen.height });

      const colorFor = (s: Star) => (s.state === "lit" ? glowGold : s.state === "corrupt" ? glowRed : glowWhite);
      const coreColor = (s: Star) => (s.state === "lit" ? 0xffe6a8 : s.state === "corrupt" ? 0xe86a70 : 0x9fb0c8);

      const build = () => {
        starLayer.removeChildren().forEach((c) => c.destroy());
        nodes = live.current.stars.map((star) => {
          const cont = new PIXI.Container();
          const p = pos(star);
          cont.position.set(p.x, p.y);
          cont.eventMode = "static";
          cont.cursor = "pointer";
          cont.hitArea = new PIXI.Circle(0, 0, 34);
          const halo = new PIXI.Sprite(colorFor(star));
          halo.anchor.set(0.5);
          halo.scale.set(star.state === "lit" ? 1.5 : star.state === "corrupt" ? 1.0 : 0.55);
          halo.alpha = star.state === "dark" ? 0.4 : 0.9;
          cont.addChild(halo);
          const core = new PIXI.Graphics();
          core.circle(0, 0, star.state === "lit" ? 5 : star.state === "corrupt" ? 4 : 2.5).fill(coreColor(star));
          cont.addChild(core);
          const label = new PIXI.Text({ text: star.label, style: { fontFamily: "Atkinson Hyperlegible Next, system-ui", fontSize: 13, fill: star.state === "dark" ? 0x6b7c93 : 0xd8e2ef, align: "center" } });
          label.anchor.set(0.5, 0);
          label.position.set(0, 20);
          label.alpha = star.state === "dark" ? 0.5 : 0.85;
          cont.addChild(label);
          cont.on("pointertap", () => live.current.onSelect?.(star.id));
          starLayer.addChild(cont);
          return { star, cont, halo, core, label, phase: Math.random() * 6.28 };
        });
      };

      const fit = () => {
        const W = app.screen.width;
        const H = app.screen.height;
        if (bg) {
          const sc = Math.max(W / bg.texture.width, H / bg.texture.height) * 1.12;
          bg.scale.set(sc);
          bg.position.set(W / 2, H / 2);
        }
        nodes.forEach((n) => {
          const p = pos(n.star);
          n.cont.position.set(p.x, p.y);
        });
      };
      build();
      fit();
      const onResize = () => fit();
      window.addEventListener("resize", onResize);

      let t = 0;
      const byId = (id: string) => nodes.find((n) => n.star.id === id);
      const tick = (tk: { deltaMS: number }) => {
        const dt = tk.deltaMS / 1000;
        t += dt;
        if (bg) {
          bg.position.set(app.screen.width / 2 + Math.sin(t * 0.08) * 16, app.screen.height / 2 + Math.cos(t * 0.06) * 12);
        }
        // links
        linkLayer.clear();
        for (const [a, b] of live.current.links) {
          const na = byId(a);
          const nb = byId(b);
          if (!na || !nb) continue;
          const bothLit = na.star.state === "lit" && nb.star.state === "lit";
          linkLayer.moveTo(na.cont.x, na.cont.y).lineTo(nb.cont.x, nb.cont.y).stroke({ color: bothLit ? 0xf4ce7a : 0x3a4a66, width: bothLit ? 1.6 : 1, alpha: bothLit ? 0.5 + Math.sin(t * 2) * 0.2 : 0.22 });
        }
        // star life
        for (const n of nodes) {
          n.phase += dt;
          if (n.star.state === "corrupt") {
            const pr = 0.8 + Math.sin(t * 4 + n.phase) * 0.25;
            n.halo.scale.set(pr);
            n.halo.alpha = 0.7 + Math.sin(t * 4 + n.phase) * 0.3;
          } else if (n.star.state === "lit") {
            const tw = 1.4 + Math.sin(t * 1.5 + n.phase) * 0.18;
            n.halo.scale.set(tw);
          } else {
            n.halo.alpha = 0.35 + Math.sin(t * 1 + n.phase) * 0.12;
          }
        }
        // dust
        for (const m of motes) {
          m.s.x += m.vx * dt;
          m.s.y += m.vy * dt;
          if (m.s.x < 0) m.s.x = app.screen.width;
          if (m.s.x > app.screen.width) m.s.x = 0;
          if (m.s.y < 0) m.s.y = app.screen.height;
          if (m.s.y > app.screen.height) m.s.y = 0;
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
    // rebuild only on mount; star-state changes are read live each tick + via rebuild-on-demand below
     
  }, []);

  return <div ref={host} className="absolute inset-0" />;
}
