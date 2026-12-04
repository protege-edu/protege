"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type * as PixiNS from "pixi.js";
import { deviceBudget } from "@/lib/perf/device";
import { glowTexture, ringTexture } from "./engine/textures";
import { GAMES, type ArcadeGame } from "./games";

// the painted castle backdrop (generated on the Arc GPU); falls back to the dark valley until it's wired
const BG_URL = "/art/arcade/castle.webp";
const BG_FALLBACK = "/art/senior/valley-0-dark.webp";
const GLOAM_URL = "/art/arcade/gloam.webp";

const hexNum = (hex: string) => parseInt(hex.replace("#", ""), 16) || 0xffd27a;

/**
 * The arcade home as an explorable world: a small Gloam walks a torch-lit stone path through a dark castle; each
 * game is a glowing portal-station along the way. Walk to one and step in (↑) and a warp of light sweeps you into
 * the game. All GPU (Pixi + bloom), no buttons. A hidden nav keeps it operable for keyboard/screen-reader users,
 * and a visible fallback list shows if there's no WebGL.
 */
export function ArcadeWorld() {
  const host = useRef<HTMLDivElement | null>(null);
  const router = useRouter();
  const enterRef = useRef<(slug: string) => void>(() => {});
  const [noGpu, setNoGpu] = useState(false);

  useEffect(() => {
    enterRef.current = (slug: string) => router.push(`/arcade/${slug}`);
  }, [router]);

  useEffect(() => {
    let destroyed = false;
    let app: PixiNS.Application | null = null;
    const budget = deviceBudget();
    const reduced = typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (budget.tier === "none") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time no-WebGL check, shows the fallback nav
      setNoGpu(true);
      return;
    }

    (async () => {
      const PIXI = (await import("pixi.js")) as typeof PixiNS;
      await import("pixi.js/unsafe-eval");
      const { AdvancedBloomFilter } = (await import("pixi-filters")) as unknown as { AdvancedBloomFilter: new (o: Record<string, unknown>) => PixiNS.Filter };
      if (destroyed || !host.current) return;

      app = new PIXI.Application();
      await app.init({
        resizeTo: host.current,
        background: 0x06060c,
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

      // textures
      const emberTex = glowTexture(PIXI, 40, "255,206,140", 0.34);
      const portalTex = glowTexture(PIXI, 220, "255,255,255", 0.3);
      const ringTex = ringTexture(PIXI, 256, "255,255,255");
      const torchTex = glowTexture(PIXI, 180, "255,160,70", 0.32);
      const flashTex = glowTexture(PIXI, 512, "255,255,255", 0.25);

      await PIXI.Assets.load(BG_FALLBACK).catch(() => {});
      await PIXI.Assets.load(GLOAM_URL).catch(() => {});
      let hasCastle = false;
      try {
        await PIXI.Assets.load(BG_URL);
        hasCastle = true;
      } catch {
        /* castle art not wired yet → fall back to the dark valley */
      }
      const bgTex = hasCastle ? BG_URL : BG_FALLBACK;

      let VW = app.screen.width;
      let VH = app.screen.height;
      const N = GAMES.length;
      const SPACING = Math.max(360, Math.min(VW * 0.52, 560));
      const MARGIN = Math.max(260, VW * 0.4);
      const WORLD_W = MARGIN * 2 + (N - 1) * SPACING;
      let PATH_Y = 0;

      // ---- world container (scrolls with the camera) ----
      const world = new PIXI.Container();
      const bgLayer = new PIXI.Container();
      const midFog = new PIXI.Container();
      const stationLayer = new PIXI.Container();
      const lightFx = new PIXI.Container(); // bloom: portals, embers, gloam lantern, torches, flash
      world.addChild(bgLayer, midFog, stationLayer, lightFx);
      app.stage.addChild(world);
      if (budget.bloom) lightFx.filters = [new AdvancedBloomFilter({ threshold: 0.34, bloomScale: 0.9, blur: 8, quality: budget.tier === "high" ? 5 : 4 })];

      // backdrop: tile the painted castle across the world width, parallax-slow
      const tiles: PixiNS.Sprite[] = [];
      const bgSprite = PIXI.Texture.from(bgTex);
      const tileW = VH * ((bgSprite.width || 1344) / (bgSprite.height || 768));
      const far = new PIXI.Graphics(); // deep night wash behind everything
      bgLayer.addChild(far);
      for (let x = -tileW; x < WORLD_W + tileW; x += tileW - 2) {
        const s = PIXI.Sprite.from(bgTex);
        s.anchor.set(0, 0);
        s.height = VH;
        s.width = tileW;
        s.x = x;
        s.alpha = 0.92;
        bgLayer.addChild(s);
        tiles.push(s);
      }

      // a dark gradient scrim along the bottom so the path + Gloam read
      const scrim = new PIXI.Graphics();
      midFog.addChild(scrim);

      // ---- stations (one glowing portal per game) ----
      interface Station {
        g: ArcadeGame;
        x: number;
        color: number;
        portal: PixiNS.Sprite;
        arch: PixiNS.Graphics;
        ring: PixiNS.Sprite;
        torchL: PixiNS.Sprite;
        label: PixiNS.Text;
        genre: PixiNS.Text;
        focus: number; // 0..1 eased
      }
      const stations: Station[] = GAMES.map((g, i) => {
        const x = MARGIN + i * SPACING;
        const color = hexNum(g.accent);
        const arch = new PIXI.Graphics();
        stationLayer.addChild(arch);
        const portal = new PIXI.Sprite(portalTex);
        portal.anchor.set(0.5);
        portal.tint = color;
        lightFx.addChild(portal);
        const ring = new PIXI.Sprite(ringTex);
        ring.anchor.set(0.5);
        ring.tint = color;
        ring.alpha = 0.5;
        lightFx.addChild(ring);
        const torchL = new PIXI.Sprite(torchTex);
        torchL.anchor.set(0.5);
        lightFx.addChild(torchL);
        const label = new PIXI.Text({ text: g.title, style: { fontFamily: "Fraunces, Georgia, serif", fontSize: 26, fill: 0xf4ead2, fontWeight: "600" } });
        label.anchor.set(0.5);
        stationLayer.addChild(label);
        const genre = new PIXI.Text({ text: g.status === "live" ? g.genre : "still being built", style: { fontFamily: "Atkinson Hyperlegible Next, sans-serif", fontSize: 14, fill: 0xb9b0d0 } });
        genre.anchor.set(0.5);
        stationLayer.addChild(genre);
        return { g, x, color, portal, arch, ring, torchL, label, genre, focus: 0 };
      });

      // ---- Gloam ----
      const gloamC = new PIXI.Container();
      const gGlow = new PIXI.Sprite(glowTexture(PIXI, 90, "255,226,150", 0.34));
      gGlow.anchor.set(0.5);
      gGlow.alpha = 0.3;
      const gPaint = PIXI.Sprite.from(GLOAM_URL);
      gPaint.anchor.set(0.5, 0.92); // feet near the path
      gloamC.addChild(gGlow, gPaint);
      lightFx.addChild(gloamC);

      // ---- flash overlay (screen-space, above world) for the warp ----
      const flash = new PIXI.Sprite(flashTex);
      flash.anchor.set(0.5);
      flash.alpha = 0;
      app.stage.addChild(flash);

      // embers
      interface Ember { s: PixiNS.Sprite; x: number; y: number; vy: number; vx: number; ph: number }
      const embers: Ember[] = [];
      const emberCount = reduced ? 10 : Math.round(60 * budget.particles);
      for (let i = 0; i < emberCount; i++) {
        const s = new PIXI.Sprite(emberTex);
        s.anchor.set(0.5);
        s.scale.set(0.12 + (i % 5) * 0.05);
        lightFx.addChild(s);
        embers.push({ s, x: Math.random() * WORLD_W, y: Math.random() * VH, vy: -4 - Math.random() * 8, vx: (Math.random() - 0.5) * 6, ph: Math.random() * 6 });
      }

      // ---- state ----
      let gx = MARGIN; // Gloam world x
      let facing = 1;
      let walkDir = 0;
      let walkPhase = 0;
      let camX = 0;
      let t = 0;
      let entering: Station | null = null;
      let enterT = 0;

      function layout() {
        if (!app) return;
        VW = app.screen.width;
        VH = app.screen.height;
        PATH_Y = Math.round(VH * 0.82);
        far.clear();
        far.rect(0, 0, WORLD_W, VH).fill({ color: 0x06060c });
        scrim.clear();
        scrim.rect(0, VH * 0.5, WORLD_W, VH * 0.5).fill({ color: 0x06060c, alpha: 0.55 });
        for (const s of tiles) s.height = VH;
        // small Gloam, from the TEXTURE height (not the already-scaled sprite height), ~64px tall at 768
        gPaint.scale.set(((VH / 768) * 64) / (gPaint.texture.height || 609));
        gGlow.position.set(0, -34 * (VH / 768));
        gGlow.scale.set(0.22);
        for (const st of stations) {
          st.label.position.set(st.x, PATH_Y - 150);
          st.genre.position.set(st.x, PATH_Y - 124);
          st.torchL.position.set(st.x, PATH_Y - 120);
        }
      }
      layout();
      app.renderer.on("resize", layout);

      function startEnter(st: Station) {
        if (entering || st.g.status !== "live") return;
        entering = st;
        enterT = 0;
        flash.tint = st.color;
      }

      function drawArch(st: Station, pulse: number) {
        const g = st.arch;
        g.clear();
        const h = 150;
        const w = 86;
        const x = st.x;
        const topY = PATH_Y - h;
        // two stone pillars + an arch, tinted faintly by focus
        const stone = 0x171426;
        g.roundRect(x - w / 2 - 8, topY + 30, 14, h - 30, 3).fill({ color: stone });
        g.roundRect(x + w / 2 - 6, topY + 30, 14, h - 30, 3).fill({ color: stone });
        g.moveTo(x - w / 2 - 8, topY + 36).quadraticCurveTo(x, topY - 24, x + w / 2 + 8, topY + 36).lineTo(x + w / 2 - 6, topY + 44).quadraticCurveTo(x, topY - 2, x - w / 2 + 6, topY + 44).closePath().fill({ color: stone });
        // the portal opening glow (rendered via the portal sprite); here draw a faint inner fill
        g.roundRect(x - w / 2 + 6, topY + 40, w - 12, h - 44, 6).fill({ color: st.color, alpha: 0.05 + st.focus * 0.12 + pulse * 0.04 });
      }

      app.ticker.add((tk: PixiNS.Ticker) => {
        const dt = Math.min(0.05, tk.deltaMS / 1000);
        t += dt;

        // ---- enter transition ----
        if (entering) {
          enterT += dt;
          const k = Math.min(1, enterT / 0.9);
          // dive the camera toward the portal + blow the portal light up
          const targetCam = entering.x - VW / 2;
          camX += (targetCam - camX) * Math.min(1, dt * 6);
          const warp = 1 + k * k * 14;
          entering.portal.scale.set(1.2 * warp);
          entering.portal.alpha = 1;
          flash.position.set(VW / 2, VH / 2);
          flash.scale.set(1 + k * 6);
          flash.alpha = Math.max(0, (k - 0.45) / 0.55);
          world.scale.set(1 + k * 0.5);
          if (k >= 1) {
            const slug = entering.g.slug;
            entering = null;
            enterRef.current(slug);
          }
          return; // freeze the rest while warping
        }

        // ---- walk ----
        const speed = 300;
        if (walkDir !== 0) {
          gx += walkDir * speed * dt;
          facing = walkDir;
          walkPhase += dt * 9;
        } else {
          walkPhase += dt * 2;
        }
        gx = Math.max(MARGIN - 120, Math.min(WORLD_W - MARGIN + 120, gx));

        // camera follows Gloam, clamped to the world
        const targetCam = Math.max(0, Math.min(WORLD_W - VW, gx - VW * 0.42));
        camX += (targetCam - camX) * Math.min(1, dt * 5);
        world.position.set(-camX, 0);
        // parallax: nudge the backdrop slightly slower
        bgLayer.position.x = camX * 0.12;

        // Gloam on the path, bobbing + facing
        const bob = walkDir !== 0 && !reduced ? Math.abs(Math.sin(walkPhase)) * 5 : Math.sin(t * 1.5) * 1.5;
        gloamC.position.set(gx, PATH_Y - bob);
        gloamC.scale.x = facing >= 0 ? 1 : -1;
        gGlow.scale.set((0.2 + Math.sin(t * 3) * 0.02) * (VH / 768));

        // stations: focus = closeness; glow/label fade; portal swirl
        let near: Station | null = null;
        let nd = 150;
        for (const st of stations) {
          const d = Math.abs(st.x - gx);
          if (d < nd) {
            nd = d;
            near = st;
          }
        }
        for (const st of stations) {
          const want = st === near ? 1 : 0;
          st.focus += (want - st.focus) * Math.min(1, dt * 6);
          const pulse = Math.sin(t * 3 + st.x) * 0.5 + 0.5;
          drawArch(st, pulse);
          const live = st.g.status === "live";
          st.portal.position.set(st.x, PATH_Y - 92);
          const psc = (0.32 + st.focus * 0.22 + pulse * 0.04) * (live ? 1 : 0.6);
          st.portal.scale.set(psc, psc * 1.7); // a tall doorway of light inside the arch
          st.portal.alpha = (live ? 0.55 : 0.22) + st.focus * 0.45;
          st.ring.position.set(st.x, PATH_Y - 92);
          st.ring.rotation = t * (live ? 0.6 : 0.1);
          st.ring.scale.set(0.5 + st.focus * 0.25 + (reduced ? 0 : pulse * 0.03));
          st.ring.alpha = (live ? 0.3 : 0.12) + st.focus * 0.4;
          st.torchL.alpha = 0.35 + (reduced ? 0 : Math.sin(t * 7 + st.x) * 0.08) + st.focus * 0.3;
          st.torchL.scale.set(0.8 + st.focus * 0.3);
          st.label.alpha = 0.25 + st.focus * 0.75;
          st.label.scale.set(0.9 + st.focus * 0.1);
          st.genre.alpha = 0.15 + st.focus * 0.7;
        }

        // embers drift up
        for (const e of embers) {
          e.ph += dt;
          e.x += (e.vx + Math.cos(e.ph) * 5) * dt;
          e.y += e.vy * dt;
          if (e.y < -20) {
            e.y = VH + 20;
            e.x = camX + Math.random() * VW;
          }
          e.s.position.set(e.x, e.y);
          e.s.alpha = 0.25 + (Math.sin(e.ph * 1.6) * 0.5 + 0.5) * 0.5;
        }
      });

      // ---- input ----
      function onKey(down: boolean) {
        return (ev: KeyboardEvent) => {
          const k = ev.key.toLowerCase();
          if (k === "a" || k === "arrowleft") {
            walkDir = down ? -1 : walkDir < 0 ? 0 : walkDir;
            ev.preventDefault();
          } else if (k === "d" || k === "arrowright") {
            walkDir = down ? 1 : walkDir > 0 ? 0 : walkDir;
            ev.preventDefault();
          } else if (down && (k === "arrowup" || k === "w" || k === "enter" || k === " ")) {
            const st = stations.find((s) => Math.abs(s.x - gx) < 150 && s.g.status === "live");
            if (st) startEnter(st);
            ev.preventDefault();
          }
        };
      }
      const kd = onKey(true);
      const ku = onKey(false);
      window.addEventListener("keydown", kd);
      window.addEventListener("keyup", ku);

      // tap/click a station (pointer) to walk-enter it
      function onPointer(ev: PointerEvent) {
        const rect = app!.canvas.getBoundingClientRect();
        const wx = ev.clientX - rect.left + camX;
        const st = stations.find((s) => Math.abs(s.x - wx) < 130 && s.g.status === "live");
        if (st) {
          gx = st.x;
          startEnter(st);
        }
      }
      app.canvas.addEventListener("pointerdown", onPointer);

      // cleanup
      (app as PixiNS.Application & { _cleanup?: () => void })._cleanup = () => {
        window.removeEventListener("keydown", kd);
        window.removeEventListener("keyup", ku);
        app?.canvas.removeEventListener("pointerdown", onPointer);
        app?.renderer.off("resize", layout);
      };
    })();

    return () => {
      destroyed = true;
      if (app) {
        (app as PixiNS.Application & { _cleanup?: () => void })._cleanup?.();
        try {
          app.destroy(true, { children: true });
        } catch {
          /* already gone */
        }
      }
    };
  }, []);

  return (
    <div data-age-style="senior" className="relative h-dvh w-full overflow-hidden bg-[#06060c] text-[#e8e4f0] select-none">
      <div ref={host} className="absolute inset-0" />

      {/* in-world hint (not a button) */}
      <p className="pointer-events-none absolute inset-x-0 bottom-5 z-10 text-center text-[13px] text-[#8a82a8]" style={{ fontFamily: "var(--font-atkinson)" }}>
        ← → walk · ↑ step into a game
      </p>

      {/* visually-hidden nav so it's operable for screen readers + keyboard; visible if there's no WebGL */}
      <nav className={noGpu ? "relative z-20 mx-auto flex h-full max-w-[640px] flex-col justify-center gap-2 px-6" : "sr-only"} aria-label="Arcade games">
        {noGpu && (
          <h1 className="mb-2 text-[40px] font-bold" style={{ fontFamily: "var(--font-fraunces)" }}>
            the arcade
          </h1>
        )}
        {GAMES.map((g) =>
          g.status === "live" ? (
            <Link key={g.slug} href={`/arcade/${g.slug}`} className="rounded-md py-1 text-[#e8e4f0] underline-offset-4 hover:underline">
              {g.title} — {g.genre}
            </Link>
          ) : (
            <span key={g.slug} className="py-1 text-[#8a82a8]">
              {g.title} — still being built
            </span>
          ),
        )}
      </nav>
    </div>
  );
}
