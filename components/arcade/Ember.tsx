"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { deviceBudget } from "@/lib/perf/device";
import * as sfx from "@/components/codex/sound";

/**
 * EMBER — the arcade. You are Gloam's lantern-light, gliding through the dark valley. Sweep over drifting fireflies
 * to pull them into a glowing comet-tail behind you; every firefly in the tail raises your MULTIPLIER, so the more
 * you hold the faster your score climbs. But shadow-wisps hunt your light — one touch scatters your whole swarm and
 * costs a lantern. Three lanterns and the night takes you. Grab a rare GOLD ember to flash every wisp away. Pure
 * reflex and greed-vs-safety; endless, escalating, score-chase. GPU-rendered (Pixi + bloom); no teaching, just fun.
 */

type Api = { start: () => void };

export function Ember() {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<Api>({ start: () => {} });
  const [phase, setPhase] = useState<"start" | "playing" | "over">("start");
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [mult, setMult] = useState(1);
  const [lives, setLives] = useState(3);

  /* eslint-disable react-hooks/set-state-in-effect -- one-time client-only read of the best score from localStorage */
  useEffect(() => {
    try {
      setBest(Number(localStorage.getItem("protege-ember-best") ?? 0));
    } catch {
      /* no storage */
    }
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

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
      await app.init({ resizeTo: el, background: 0x060b0e, antialias: false, resolution: Math.min(window.devicePixelRatio || 1, budget.resolution), autoDensity: true, preference: "webgl", powerPreference: "high-performance" });
      if (destroyed) return app.destroy(true);
      el.appendChild(app.canvas);
      app.canvas.style.position = "absolute";
      app.canvas.style.inset = "0";
      app.canvas.style.touchAction = "none";

      // ---- textures: soft glowing discs ----
      const glow = (size: number, color: string) => {
        const c = document.createElement("canvas");
        c.width = c.height = size;
        const g = c.getContext("2d")!;
        const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
        grd.addColorStop(0, `rgba(${color},1)`);
        grd.addColorStop(0.3, `rgba(${color},0.75)`);
        grd.addColorStop(1, `rgba(${color},0)`);
        g.fillStyle = grd;
        g.fillRect(0, 0, size, size);
        return PIXI.Texture.from(c);
      };
      const texOrb = glow(128, "255,236,168");
      const texFly = glow(64, "214,238,138");
      const texGold = glow(96, "255,210,90");
      const texWisp = glow(96, "40,22,40");
      const texSpark = glow(32, "255,246,216");

      // painted valley, dimmed, as the night ground
      const bgTex = await PIXI.Assets.load("/art/senior/valley-0-lit.webp").catch(() => null);
      const bg = bgTex ? new PIXI.Sprite(bgTex) : null;
      if (bg) {
        bg.anchor.set(0.5);
        bg.tint = 0x3a5560;
        bg.alpha = 0.5;
        app.stage.addChild(bg);
      }
      const night = new PIXI.Graphics();
      app.stage.addChild(night);

      const world = new PIXI.Container();
      app.stage.addChild(world);
      const glowLayer = new PIXI.Container();
      world.addChild(glowLayer);
      glowLayer.filters = [new AdvancedBloomFilter({ threshold: 0.2, bloomScale: 1.4, blur: 9, quality: 5 })];

      type Fly = { s: InstanceType<typeof PIXI.Sprite>; x: number; y: number; vx: number; vy: number; gold: boolean };
      type Wisp = { s: InstanceType<typeof PIXI.Sprite>; x: number; y: number };
      type Spark = { s: InstanceType<typeof PIXI.Sprite>; vx: number; vy: number; life: number; max: number };

      const orb = new PIXI.Sprite(texOrb);
      orb.anchor.set(0.5);
      orb.scale.set(0.9);
      glowLayer.addChild(orb);

      const tail = new PIXI.Container(); // the swarm trailing behind
      glowLayer.addChild(tail);
      const flies: Fly[] = [];
      const wisps: Wisp[] = [];
      const sparks: Spark[] = [];
      const swarm: InstanceType<typeof PIXI.Sprite>[] = [];
      const trailPts: { x: number; y: number }[] = [];

      let W = app.screen.width;
      let H = app.screen.height;
      const fit = () => {
        W = app.screen.width;
        H = app.screen.height;
        if (bg) {
          const sc = Math.max(W / bg.texture.width, H / bg.texture.height) * 1.05;
          bg.scale.set(sc);
          bg.position.set(W / 2, H / 2);
        }
        night.clear();
        night.rect(0, 0, W, H).fill({ color: 0x04070a, alpha: 0.55 });
      };
      fit();
      const onResize = () => fit();
      window.addEventListener("resize", onResize);

      // pointer steers the lantern
      const px = { x: W / 2, y: H / 2 };
      const move = (e: PointerEvent) => {
        const r = app.canvas.getBoundingClientRect();
        px.x = e.clientX - r.left;
        px.y = e.clientY - r.top;
      };
      app.canvas.addEventListener("pointermove", move);
      app.canvas.addEventListener("pointerdown", move);

      let playing = false;
      let score = 0;
      let lives = 3;
      let flyT = 0;
      let wispT = 0;
      let flash = 0;
      let invuln = 0;

      const spawnFly = (gold = false) => {
        const s = new PIXI.Sprite(gold ? texGold : texFly);
        s.anchor.set(0.5);
        s.scale.set(gold ? 0.55 : 0.4);
        glowLayer.addChildAt(s, 0);
        flies.push({ s, x: 30 + Math.random() * (W - 60), y: 30 + Math.random() * (H - 60), vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, gold });
      };
      const spawnWisp = () => {
        const s = new PIXI.Sprite(texWisp);
        s.anchor.set(0.5);
        s.scale.set(0.9 + Math.random() * 0.4);
        s.tint = 0x1a0f1a;
        world.addChildAt(s, 0);
        // enter from a random edge
        const edge = Math.floor(Math.random() * 4);
        const x = edge === 0 ? -40 : edge === 1 ? W + 40 : Math.random() * W;
        const y = edge === 2 ? -40 : edge === 3 ? H + 40 : Math.random() * H;
        wisps.push({ s, x, y });
      };
      const burstSparks = (x: number, y: number, n: number, color?: number) => {
        for (let i = 0; i < n; i++) {
          const s = new PIXI.Sprite(texSpark);
          s.anchor.set(0.5);
          s.position.set(x, y);
          if (color) s.tint = color;
          glowLayer.addChild(s);
          const a = Math.random() * 6.283;
          const sp = 120 + Math.random() * 220;
          sparks.push({ s, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 0.5 + Math.random() * 0.4 });
        }
      };

      const setSwarm = (n: number) => {
        while (swarm.length < n) {
          const s = new PIXI.Sprite(texFly);
          s.anchor.set(0.5);
          s.scale.set(0.34);
          tail.addChild(s);
          swarm.push(s);
        }
        while (swarm.length > n) tail.removeChild(swarm.pop()!).destroy();
        setMult(1 + swarm.length);
      };

      const scatter = () => {
        for (const s of swarm) burstSparks(s.x, s.y, 2, 0xd6ee8a);
        setSwarm(0);
      };

      const reset = () => {
        for (const f of flies) f.s.destroy();
        flies.length = 0;
        for (const w of wisps) w.s.destroy();
        wisps.length = 0;
        setSwarm(0);
        trailPts.length = 0;
        score = 0;
        lives = 3;
        flyT = 0;
        wispT = 0;
        invuln = 1.2;
        setScore(0);
        setLives(3);
        for (let i = 0; i < 6; i++) spawnFly();
      };

      api.current.start = () => {
        reset();
        playing = true;
        setPhase("playing");
      };

      const tick = (tk: { deltaMS: number }) => {
        const dt = Math.min(0.05, tk.deltaMS / 1000);
        // orb eases toward the pointer
        orb.position.x += (px.x - orb.position.x) * Math.min(1, dt * 14);
        orb.position.y += (px.y - orb.position.y) * Math.min(1, dt * 14);
        orb.scale.set(0.85 + Math.sin(Date.now() / 300) * 0.06);
        if (flash > 0) flash -= dt;
        if (invuln > 0) invuln -= dt;
        orb.alpha = invuln > 0 ? 0.5 + Math.sin(Date.now() / 60) * 0.3 : 1;

        // trail history → swarm follows
        trailPts.unshift({ x: orb.position.x, y: orb.position.y });
        if (trailPts.length > 400) trailPts.pop();
        swarm.forEach((s, i) => {
          const p = trailPts[Math.min(trailPts.length - 1, (i + 1) * 6)];
          if (p) {
            s.position.x += (p.x - s.position.x) * Math.min(1, dt * 18);
            s.position.y += (p.y - s.position.y) * Math.min(1, dt * 18);
          }
          s.alpha = 0.6 + Math.sin(Date.now() / 200 + i) * 0.3;
        });

        // fireflies drift + magnetise when close, collect on touch
        for (let i = flies.length - 1; i >= 0; i--) {
          const f = flies[i];
          const dx = orb.position.x - f.x;
          const dy = orb.position.y - f.y;
          const d = Math.hypot(dx, dy);
          if (playing && d < 170) {
            f.x += (dx / d) * (170 - d) * dt * 2.4; // gentle magnet
            f.y += (dy / d) * (170 - d) * dt * 2.4;
          }
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          if (f.x < 20 || f.x > W - 20) f.vx *= -1;
          if (f.y < 20 || f.y > H - 20) f.vy *= -1;
          f.s.position.set(f.x, f.y);
          f.s.rotation += dt;
          if (playing && d < 34) {
            if (f.gold) {
              flash = 0.5;
              sfx.flare();
              burstSparks(f.x, f.y, 26, 0xffd27a);
              for (const w of wisps) burstSparks(w.x, w.y, 4, 0x8ec5dc);
              wisps.splice(0).forEach((w) => w.s.destroy());
              score += 50 * (1 + swarm.length);
              setScore(score);
            } else {
              sfx.ding(Math.min(12, swarm.length));
              burstSparks(f.x, f.y, 6, 0xd6ee8a);
              setSwarm(swarm.length + 1);
              score += 1 + swarm.length;
              setScore(score);
            }
            f.s.destroy();
            flies.splice(i, 1);
          }
        }

        // wisps hunt the orb
        for (let i = wisps.length - 1; i >= 0; i--) {
          const w = wisps[i];
          const dx = orb.position.x - w.x;
          const dy = orb.position.y - w.y;
          const d = Math.hypot(dx, dy) || 1;
          const sp = 55 + Math.min(120, score * 0.4);
          w.x += (dx / d) * sp * dt;
          w.y += (dy / d) * sp * dt;
          w.s.position.set(w.x, w.y);
          w.s.rotation += dt * 0.5;
          if (playing && invuln <= 0 && d < 40) {
            // a hit: scatter the swarm, lose a lantern
            sfx.miss();
            scatter();
            burstSparks(orb.position.x, orb.position.y, 16, 0x8ec5dc);
            w.s.destroy();
            wisps.splice(i, 1);
            invuln = 1.3;
            flash = 0.3;
            lives -= 1;
            setLives(lives);
            if (lives <= 0) {
              playing = false;
              try {
                const b = Number(localStorage.getItem("protege-ember-best") ?? 0);
                if (score > b) localStorage.setItem("protege-ember-best", String(score));
                setBest(Math.max(b, score));
              } catch {
                /* no storage */
              }
              setPhase("over");
            }
          }
        }

        // sparks
        for (let i = sparks.length - 1; i >= 0; i--) {
          const p = sparks[i];
          p.life += dt;
          p.s.position.x += p.vx * dt;
          p.s.position.y += p.vy * dt;
          p.vx *= 0.92;
          p.vy *= 0.92;
          p.s.alpha = Math.max(0, 1 - p.life / p.max);
          p.s.scale.set(0.3 + (1 - p.life / p.max) * 0.5);
          if (p.life >= p.max) {
            p.s.destroy();
            sparks.splice(i, 1);
          }
        }

        // flash overlay via night alpha
        night.alpha = 1 - flash;

        // spawn pacing (escalates with score)
        if (playing) {
          flyT += dt;
          if (flyT > 0.6 && flies.length < 10) {
            flyT = 0;
            spawnFly(Math.random() < 0.06);
          }
          wispT += dt;
          const wispEvery = Math.max(1.1, 3.4 - score * 0.004);
          if (wispT > wispEvery && wisps.length < 9) {
            wispT = 0;
            spawnWisp();
          }
        } else {
          // idle ambience: a few fireflies drift on the start/over screens
          if (flies.length < 5 && Math.random() < 0.02) spawnFly();
        }
      };
      app.ticker.add(tick);

      cleanup = () => {
        window.removeEventListener("resize", onResize);
        app.canvas.removeEventListener("pointermove", move);
        app.canvas.removeEventListener("pointerdown", move);
        app.ticker.remove(tick);
        app.destroy(true, { children: true });
      };
    })();

    return () => {
      destroyed = true;
      cleanup();
    };
  }, []);

  return (
    <div data-age-style="senior" className="relative h-dvh w-full overflow-hidden bg-[#060b0e] text-ink select-none">
      <div ref={host} className="absolute inset-0" />

      {/* HUD */}
      {phase === "playing" && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between p-5">
          <div>
            <div className="text-4xl font-bold tabular-nums text-[#ffe6a8] drop-shadow-[0_0_14px_rgb(244_198_106/0.6)]">{score.toLocaleString()}</div>
            <div className="mt-1 text-sm font-bold text-[#d6ee8a]">×{mult} swarm</div>
          </div>
          <div className="flex gap-1.5 text-2xl">
            {[0, 1, 2].map((i) => (
              <span key={i} style={{ opacity: i < lives ? 1 : 0.2, filter: i < lives ? "drop-shadow(0 0 8px #f4c66a)" : "none" }}>
                🏮
              </span>
            ))}
          </div>
        </div>
      )}

      {/* start + over screens */}
      <AnimatePresence>
        {phase !== "playing" && (
          <motion.div key={phase} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-20 grid place-items-center bg-[#060b0e]/55 px-6 text-center backdrop-blur-sm">
            <div className="max-w-md">
              {phase === "over" && (
                <>
                  <div className="text-sm font-bold uppercase tracking-widest text-[#8a9a90]">the night took you</div>
                  <div className="mt-2 text-6xl font-bold tabular-nums text-[#ffe6a8] drop-shadow-[0_0_20px_rgb(244_198_106/0.6)]">{score.toLocaleString()}</div>
                  <div className="mt-1 text-sm text-[#9fb0a6]">best {best.toLocaleString()}</div>
                </>
              )}
              {phase === "start" && (
                <>
                  <h1 className="title text-6xl font-bold italic text-[#ffe6a8] drop-shadow-[0_0_24px_rgb(244_198_106/0.5)]">Ember</h1>
                  <p className="mt-4 text-[15px] leading-relaxed text-[#cdd9d1]">
                    Move your light to sweep up fireflies — they trail behind you and raise your <span className="text-[#d6ee8a]">multiplier</span>. The dark wisps hunt you; one touch <span className="text-[#8ec5dc]">scatters your swarm</span> and costs a lantern. Grab a <span className="text-[#ffd27a]">gold ember</span> to blast them all away.
                  </p>
                  {best > 0 && <p className="mt-3 text-sm text-[#9fb0a6]">best {best.toLocaleString()}</p>}
                </>
              )}
              <button onClick={() => api.current.start()} className="mt-7 rounded-full bg-[#d6ee8a] px-9 py-3.5 text-lg font-bold text-[#0a1005] shadow-[0_8px_30px_rgb(214_238_138/0.35)] transition hover:brightness-105">
                {phase === "over" ? "Again →" : "Play"}
              </button>
              <p className="mt-4 text-xs text-[#6b7a71]">move the mouse (or your finger) — that&rsquo;s the whole game</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
