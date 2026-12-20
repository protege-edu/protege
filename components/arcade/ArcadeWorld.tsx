"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type * as PixiNS from "pixi.js";
import { deviceBudget } from "@/lib/perf/device";
import { glowTexture, ringTexture } from "./engine/textures";
import { GAMES, type ArcadeGame } from "./games";
import { CHARMS } from "@/lib/arcade/charms";

/** the student's arcade wallet from /api/arcade: one teaching-light jar + what they've woken */
interface ArcadeWallet {
  signedIn: boolean;
  jar: number;
  games: string[];
  /** plays remaining per woken game ({ "dart": 2 }); a game at 0 re-locks until re-woken by teaching */
  plays: Record<string, number>;
  charms: string[];
  lastConcept: string | null;
}

// painted assets (generated on the Arc GPU); each has a fallback until it's wired
const GROUNDS = "/art/arcade/iso-grounds.webp";
const GROUNDS_FB = "/art/arcade/castle.webp";
const GLOAM = "/art/arcade/gloam-top.webp";
const GLOAM_FB = "/art/arcade/gloam.webp";
const SHRINE = "/art/arcade/shrine-node.webp";
const PATH_STONE = "/art/arcade/path-stone.webp";

// a winding lantern-path across the courtyard, in normalised (0..1) world coords
const PATH: [number, number][] = [
  [0.07, 0.74],
  [0.18, 0.56],
  [0.3, 0.7],
  [0.42, 0.5],
  [0.53, 0.66],
  [0.64, 0.46],
  [0.75, 0.62],
  [0.86, 0.44],
  [0.94, 0.58],
];

const hexNum = (hex: string) => parseInt(hex.replace("#", ""), 16) || 0xffd27a;

/**
 * The arcade home: an isometric painted dark-castle courtyard you look down into. A small Gloam walks a glowing
 * lantern-path winding across it (always ON the path), the camera panning the diorama to follow. Each game is a
 * shrine along the path; its lantern wakes in the game's colour as Gloam nears, and stepping in (↑) flares it and
 * floods you into the game. All GPU (Pixi + bloom); a hidden nav + no-WebGL fallback keep it accessible.
 */
export function ArcadeWorld() {
  const host = useRef<HTMLDivElement | null>(null);
  const router = useRouter();
  const enterRef = useRef<(slug: string) => void>(() => {});
  const [noGpu, setNoGpu] = useState(false);

  // the student's arcade wallet (one teaching-light jar + which games they've woken). Logged out = free play.
  const [wallet, setWallet] = useState<ArcadeWallet | null>(null);
  const walletRef = useRef<ArcadeWallet | null>(null);
  const [wakeFor, setWakeFor] = useState<ArcadeGame | null>(null); // the locked game whose "wake it?" prompt is open
  const [charmsOpen, setCharmsOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // refs the Pixi scene reads/sets, so the canvas and React stay in sync without rebuilding the world
  const lockedRef = useRef<(slug: string) => boolean>(() => false);
  const openWakeRef = useRef<(slug: string) => void>(() => {});
  const warpIntoRef = useRef<(slug: string) => void>(() => {});
  const applyLocksRef = useRef<() => void>(() => {});

  useEffect(() => {
    enterRef.current = (slug: string) => router.push(`/arcade/${slug}`);
  }, [router]);

  // a game is locked only for a signed-in student who hasn't woken it yet (free starters never lock; logged out = free)
  useEffect(() => {
    lockedRef.current = (slug) => {
      const w = walletRef.current;
      if (!w || !w.signedIn) return false;
      const g = GAMES.find((x) => x.slug === slug);
      return !!g && g.price > 0 && !w.games.includes(slug);
    };
    openWakeRef.current = (slug) => {
      setErr(null);
      setWakeFor(GAMES.find((x) => x.slug === slug) ?? null);
    };
  }, []);

  // load the wallet once
  useEffect(() => {
    let ok = true;
    fetch("/api/arcade")
      .then((r) => r.json())
      .then((d: Partial<ArcadeWallet> & { signedIn?: boolean }) => {
        if (!ok) return;
        const w: ArcadeWallet = { signedIn: !!d.signedIn, jar: d.jar ?? 0, games: d.games ?? [], plays: d.plays ?? {}, charms: d.charms ?? [], lastConcept: d.lastConcept ?? null };
        walletRef.current = w;
        setWallet(w);
        applyLocksRef.current();
      })
      .catch(() => {});
    return () => {
      ok = false;
    };
  }, []);

  // spend teaching-light to wake the locked game, then dive into it
  const doWake = async () => {
    if (!wakeFor || busy) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/arcade", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "wake", slug: wakeFor.slug }) });
      const d = await r.json();
      if (!r.ok || !d.ok) {
        setErr(d.error ?? "Couldn't wake it. Try again.");
        setBusy(false);
        return;
      }
      const w: ArcadeWallet = { signedIn: true, jar: d.arcade.jar, games: d.arcade.games, plays: d.arcade.plays, charms: d.arcade.charms, lastConcept: d.arcade.lastConcept };
      walletRef.current = w;
      setWallet(w);
      applyLocksRef.current();
      const slug = wakeFor.slug;
      setWakeFor(null);
      setBusy(false);
      warpIntoRef.current(slug); // the freshly-lit corner blooms open and dives you in
    } catch {
      setErr("Couldn't reach Gloam's valley. Try again.");
      setBusy(false);
    }
  };

  // buy a charm (power-up) with teaching-light
  const doBuyCharm = async (id: string) => {
    if (busy) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch("/api/arcade", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "charm", id }) });
      const d = await r.json();
      if (!r.ok || !d.ok) {
        setErr(d.error ?? "Couldn't get that charm. Try again.");
        setBusy(false);
        return;
      }
      const w: ArcadeWallet = { signedIn: true, jar: d.arcade.jar, games: d.arcade.games, plays: d.arcade.plays, charms: d.arcade.charms, lastConcept: d.arcade.lastConcept };
      walletRef.current = w;
      setWallet(w);
      setBusy(false);
    } catch {
      setErr("Couldn't reach Gloam's valley. Try again.");
      setBusy(false);
    }
  };

  // mirror owned charms to localStorage so each game can read + apply them at run start (offline-tolerant)
  useEffect(() => {
    if (!wallet) return;
    try {
      localStorage.setItem("protege.arcade.charms", JSON.stringify(wallet.signedIn ? wallet.charms : []));
      localStorage.setItem("protege.arcade.lastConcept", (wallet.signedIn && wallet.lastConcept) || "");
    } catch {
      /* no storage */
    }
  }, [wallet]);

  const isLocked = (g: ArcadeGame) => !!wallet?.signedIn && g.price > 0 && !wallet.games.includes(g.slug);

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
      await app.init({ resizeTo: host.current, background: 0x05060b, antialias: false, resolution: Math.min(window.devicePixelRatio || 1, budget.resolution), autoDensity: true, preference: "webgl" });
      if (destroyed) {
        app.destroy(true);
        return;
      }
      host.current.appendChild(app.canvas);

      // load assets, each with a fallback
      const pick = async (url: string, fb: string) => {
        try {
          await PIXI.Assets.load(url);
          const t = PIXI.Texture.from(url);
          if (t.width > 2) return url;
        } catch {
          /* missing */
        }
        await PIXI.Assets.load(fb).catch(() => {});
        return fb;
      };
      const groundsUrl = await pick(GROUNDS, GROUNDS_FB);
      const gloamUrl = await pick(GLOAM, GLOAM_FB);
      let hasShrine = true;
      try {
        await PIXI.Assets.load(SHRINE);
      } catch {
        hasShrine = false;
      }
      let hasPath = true;
      try {
        await PIXI.Assets.load(PATH_STONE);
      } catch {
        hasPath = false;
      }
      if (destroyed) return;

      const emberTex = glowTexture(PIXI, 40, "255,206,140", 0.34);
      const lanternTex = glowTexture(PIXI, 180, "255,255,255", 0.3);
      const flashTex = glowTexture(PIXI, 600, "255,255,255", 0.22);
      const nodeTex = glowTexture(PIXI, 60, "40,30,54", 0.5); // dark pedestal if no painted shrine
      const shadowTex = glowTexture(PIXI, 96, "0,0,0", 0.55); // soft ground shadow blob

      // ---- world (the diorama; pans with the camera) ----
      let VW = app.screen.width;
      let VH = app.screen.height;
      // the courtyard is a bit bigger than the screen so there is room to pan as you walk
      const grTex = PIXI.Texture.from(groundsUrl);
      const WORLD_W = Math.max(VW * 1.7, 1700);
      const WORLD_H = WORLD_W * ((grTex.height || 768) / (grTex.width || 1344));

      const world = new PIXI.Container();
      const grounds = PIXI.Sprite.from(groundsUrl);
      grounds.width = WORLD_W;
      grounds.height = WORLD_H;
      const stationLayer = new PIXI.Container();
      const lightFx = new PIXI.Container(); // bloom: lanterns + embers only
      const fogLayer = new PIXI.Container(); // drifting ground fog
      const gloamLayer = new PIXI.Container(); // Gloam, crisp — no bloom wash on the painted creature
      world.addChild(grounds, stationLayer, lightFx, fogLayer, gloamLayer); // the stone-path MeshRope gets inserted above grounds in layout()
      app.stage.addChild(world);
      if (budget.bloom) lightFx.filters = [new AdvancedBloomFilter({ threshold: 0.42, bloomScale: 0.7, blur: 8, quality: budget.tier === "high" ? 5 : 4 })];

      // smooth the waypoints into a natural winding curve (Catmull-Rom) → dense points
      const wp = PATH.map(([nx, ny]) => ({ x: nx * WORLD_W, y: ny * WORLD_H }));
      const cr = (a: number, b: number, c: number, d: number, tt: number) => {
        const t2 = tt * tt;
        const t3 = t2 * tt;
        return 0.5 * (2 * b + (-a + c) * tt + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      };
      const pts: { x: number; y: number }[] = [];
      for (let i = 0; i < wp.length - 1; i++) {
        const p0 = wp[Math.max(0, i - 1)];
        const p1 = wp[i];
        const p2 = wp[i + 1];
        const p3 = wp[Math.min(wp.length - 1, i + 2)];
        const SUB = 22;
        for (let k = 0; k < SUB; k++) {
          const tt = k / SUB;
          pts.push({ x: cr(p0.x, p1.x, p2.x, p3.x, tt), y: cr(p0.y, p1.y, p2.y, p3.y, tt) });
        }
      }
      pts.push(wp[wp.length - 1]);
      // the painted cobblestone pathway, a textured mesh (MeshRope) flowing along the smooth curve
      const PATH_W = 52; // path width in px at gScale 1
      let rope: PixiNS.MeshRope | null = null;
      let ropeShadow: PixiNS.MeshRope | null = null;
      function buildRope() {
        if (!hasPath || !app) return;
        for (const old of [rope, ropeShadow]) {
          if (old) {
            world.removeChild(old);
            old.destroy();
          }
        }
        rope = null;
        ropeShadow = null;
        const tex = PIXI.Texture.from(PATH_STONE);
        const g = VH / 820;
        // a soft dark shadow rope, a touch wider + lower, so the path sits INTO the floor instead of floating on it
        const sScale = (PATH_W * 1.3 * g) / (tex.height || 512);
        const spts = pts.map((p) => new PIXI.Point(p.x / sScale, (p.y + 7 * g) / sScale));
        const sh = new PIXI.MeshRope({ texture: tex, points: spts, textureScale: 0.9 });
        sh.scale.set(sScale);
        sh.tint = 0x05060b;
        sh.alpha = 0.5;
        world.addChildAt(sh, 1);
        ropeShadow = sh;
        // the painted path itself
        const rScale = (PATH_W * g) / (tex.height || 512);
        const rpts = pts.map((p) => new PIXI.Point(p.x / rScale, p.y / rScale));
        const r = new PIXI.MeshRope({ texture: tex, points: rpts, textureScale: 0.9 });
        r.scale.set(rScale);
        r.tint = 0xb9c4c0; // a cool light grey-teal so the worn path reads as lit, matching the courtyard
        r.alpha = 0.97;
        world.addChildAt(r, 2); // above the grounds + its shadow, below the shrines
        rope = r;
      }
      const seg: number[] = [0];
      for (let i = 1; i < pts.length; i++) seg.push(seg[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
      const LEN = seg[seg.length - 1];
      function at(s: number): { x: number; y: number; tx: number; ty: number } {
        s = Math.max(0, Math.min(LEN, s));
        let i = 1;
        while (i < seg.length && seg[i] < s) i++;
        const a = pts[i - 1];
        const b = pts[i] ?? a;
        const f = (s - seg[i - 1]) / Math.max(1, seg[i] - seg[i - 1]);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1;
        return { x: a.x + dx * f, y: a.y + dy * f, tx: dx / d, ty: dy / d };
      }

      // ---- stations ----
      interface Station {
        g: ArcadeGame;
        s: number;
        x: number;
        y: number;
        color: number;
        shadow: PixiNS.Sprite;
        shrine: PixiNS.Sprite;
        lantern: PixiNS.Sprite;
        label: PixiNS.Text;
        genre: PixiNS.Text;
        focus: number;
        locked: boolean;
      }
      const N = GAMES.length;
      const stations: Station[] = GAMES.map((g, i) => {
        const s = ((i + 0.5) / N) * LEN;
        const p = at(s);
        const color = hexNum(g.accent);
        const shadow = new PIXI.Sprite(shadowTex);
        shadow.anchor.set(0.5);
        stationLayer.addChild(shadow); // ground shadow, under the shrine
        const shrine = hasShrine ? PIXI.Sprite.from(SHRINE) : new PIXI.Sprite(nodeTex);
        shrine.anchor.set(0.5, 0.82);
        stationLayer.addChild(shrine);
        const lantern = new PIXI.Sprite(lanternTex);
        lantern.anchor.set(0.5);
        lantern.tint = color;
        lightFx.addChild(lantern);
        const label = new PIXI.Text({ text: g.title, style: { fontFamily: "Fraunces, Georgia, serif", fontSize: 24, fill: 0xf4ead2, fontWeight: "600" } });
        label.anchor.set(0.5, 1);
        stationLayer.addChild(label);
        const genre = new PIXI.Text({ text: g.status === "live" ? g.genre : "still being built", style: { fontFamily: "Atkinson Hyperlegible Next, sans-serif", fontSize: 13, fill: 0xb9b0d0 } });
        genre.anchor.set(0.5, 0);
        stationLayer.addChild(genre);
        return { g, s, x: p.x, y: p.y, color, shadow, shrine, lantern, label, genre, focus: 0, locked: false };
      });

      // reflect the wallet onto the shrines: a dark game shows its light price; a woken one shows plays left in its pack
      function applyLocks() {
        const w = walletRef.current;
        for (const st of stations) {
          st.locked = lockedRef.current(st.g.slug);
          const left = w?.signedIn ? w.plays[st.g.slug] : undefined;
          st.genre.text =
            st.g.status !== "live" ? "still being built" : st.locked ? `✦ ${st.g.price} to wake` : left != null ? `${left} play${left === 1 ? "" : "s"} left` : st.g.genre;
        }
      }
      applyLocksRef.current = applyLocks;
      applyLocks();
      warpIntoRef.current = (slug) => {
        const st = stations.find((s) => s.g.slug === slug);
        if (st) {
          applyLocks(); // the just-woken game is no longer locked
          startEnter(st);
        }
      };

      // ---- Gloam ----
      const gShadow = new PIXI.Sprite(shadowTex);
      gShadow.anchor.set(0.5);
      gloamLayer.addChild(gShadow); // stays on the floor while Gloam bobs above it
      const gloamC = new PIXI.Container();
      const gGlow = new PIXI.Sprite(glowTexture(PIXI, 80, "255,210,130", 0.34));
      gGlow.anchor.set(0.5);
      gGlow.alpha = 0.22;
      const gPaint = PIXI.Sprite.from(gloamUrl);
      gPaint.anchor.set(0.5, 0.78);
      gloamC.addChild(gGlow, gPaint);
      gloamLayer.addChild(gloamC);

      // vignette (screen-space, darkens the edges for mood + focus)
      const vigCanvas = document.createElement("canvas");
      vigCanvas.width = vigCanvas.height = 256;
      const vctx = vigCanvas.getContext("2d")!;
      const vg = vctx.createRadialGradient(128, 128, 48, 128, 128, 182);
      vg.addColorStop(0, "rgba(5,6,11,0)");
      vg.addColorStop(1, "rgba(5,6,11,0.9)");
      vctx.fillStyle = vg;
      vctx.fillRect(0, 0, 256, 256);
      const vignette = new PIXI.Sprite(PIXI.Texture.from(vigCanvas));
      vignette.anchor.set(0.5);
      app.stage.addChild(vignette);

      // a shockwave ring that bursts from a shrine when you step in
      const warpRing = new PIXI.Sprite(ringTexture(PIXI, 256, "255,255,255"));
      warpRing.anchor.set(0.5);
      warpRing.visible = false;
      lightFx.addChild(warpRing);

      // flash (screen space)
      const flash = new PIXI.Sprite(flashTex);
      flash.anchor.set(0.5);
      flash.alpha = 0;
      app.stage.addChild(flash);

      // embers
      interface Ember { s: PixiNS.Sprite; x: number; y: number; vy: number; vx: number; ph: number }
      const embers: Ember[] = [];
      for (let i = 0; i < (reduced ? 10 : Math.round(55 * budget.particles)); i++) {
        const s = new PIXI.Sprite(emberTex);
        s.anchor.set(0.5);
        s.scale.set(0.1 + (i % 5) * 0.05);
        lightFx.addChild(s);
        embers.push({ s, x: Math.random() * WORLD_W, y: Math.random() * WORLD_H, vy: -4 - Math.random() * 7, vx: (Math.random() - 0.5) * 5, ph: Math.random() * 6 });
      }

      // drifting ground fog
      const fogTex = glowTexture(PIXI, 256, "120,150,142", 0.55);
      interface Fog { s: PixiNS.Sprite; x: number; y: number; vx: number; ph: number }
      const fogs: Fog[] = [];
      for (let i = 0; i < (reduced ? 3 : Math.round(9 * Math.max(0.4, budget.particles))); i++) {
        const s = new PIXI.Sprite(fogTex);
        s.anchor.set(0.5);
        s.tint = 0x2b3b39;
        s.alpha = 0.09;
        fogLayer.addChild(s);
        fogs.push({ s, x: Math.random() * WORLD_W, y: WORLD_H * (0.45 + Math.random() * 0.5), vx: 7 + Math.random() * 9, ph: Math.random() * 6 });
      }

      // fireflies that gather around the shrine you're near (so an "awake" game feels alive)
      const shrineFlies: PixiNS.Sprite[] = [];
      for (let i = 0; i < (reduced ? 3 : 7); i++) {
        const s = new PIXI.Sprite(emberTex);
        s.anchor.set(0.5);
        s.scale.set(0.12 + (i % 3) * 0.04);
        s.alpha = 0;
        lightFx.addChild(s);
        shrineFlies.push(s);
      }
      // little dust puffs kicked up when Gloam walks
      interface Puff { s: PixiNS.Sprite; x: number; y: number; life: number }
      const puffs: Puff[] = [];
      const puffPool: PixiNS.Sprite[] = [];
      let puffTimer = 0;
      const spawnPuff = (x: number, y: number) => {
        if (reduced) return;
        const s = puffPool.pop() ?? new PIXI.Sprite(shadowTex);
        s.anchor.set(0.5);
        s.tint = 0x3a4a48;
        s.visible = true;
        gloamLayer.addChildAt(s, 0); // under Gloam
        puffs.push({ s, x, y, life: 0.5 });
      };

      // ---- state ----
      let sPos = stations[0].s; // start Gloam at the first shrine
      let walkDir = 0;
      let facing = 1;
      let walkPhase = 0;
      let camX = 0;
      let camY = 0;
      let t = 0;
      let entering: Station | null = null;
      let enterT = 0;
      let gScale = 1;

      function layout() {
        if (!app) return;
        VW = app.screen.width;
        VH = app.screen.height;
        gScale = VH / 820;
        gPaint.scale.set((gScale * 82) / (gPaint.texture.height || 435));
        for (const st of stations) {
          st.shrine.scale.set((gScale * 132) / (st.shrine.texture.height || 455));
          st.shrine.position.set(st.x, st.y - 30 * gScale); // the shrine sits a step behind the path point so Gloam stands in front of it
          st.lantern.position.set(st.x, st.y - 98 * gScale); // its orb, up top
          st.shadow.position.set(st.x, st.y + 4 * gScale);
          st.shadow.scale.set(1.05 * gScale, 0.36 * gScale); // a flat soft shadow grounding the shrine
          st.shadow.alpha = 0.5;
          st.label.position.set(st.x, st.y - 152 * gScale);
          st.genre.position.set(st.x, st.y - 148 * gScale);
        }
        buildRope();
        vignette.position.set(VW / 2, VH / 2);
        vignette.width = VW * 1.25;
        vignette.height = VH * 1.25;
      }
      layout();
      app.renderer.on("resize", layout);

      function startEnter(st: Station) {
        if (entering || st.g.status !== "live") return;
        if (st.locked) {
          openWakeRef.current(st.g.slug); // a dark corner — ask to wake it with light instead of diving in
          return;
        }
        entering = st;
        enterT = 0;
        flash.tint = st.color;
        warpRing.tint = st.color;
        warpRing.visible = true;
      }

      app.ticker.add((tk: PixiNS.Ticker) => {
        const dt = Math.min(0.05, tk.deltaMS / 1000);
        t += dt;

        if (entering) {
          enterT += dt;
          const k = Math.min(1, enterT / 0.95);
          const gp = at(entering.s);
          // dive the camera into the shrine
          camX += (gp.x - VW / 2 - camX) * Math.min(1, dt * 7);
          camY += (gp.y - VH / 2 - camY) * Math.min(1, dt * 7);
          // the lantern flares awake, then blooms into a flood of light
          entering.lantern.scale.set((0.5 + k * 0.5) * gScale * (1 + k * k * 24));
          entering.lantern.alpha = 1;
          // a shockwave ring bursts out of the shrine
          warpRing.position.set(gp.x, gp.y - 80 * gScale);
          warpRing.scale.set((0.3 + k * 4.5) * gScale);
          warpRing.alpha = Math.max(0, 1 - k * 1.25);
          // the screen floods with the game's colour, then whites out
          flash.position.set(VW / 2, VH / 2);
          flash.scale.set(0.3 + k * k * 8);
          flash.alpha = Math.max(0, (k - 0.35) / 0.65);
          world.scale.set(1 + k * k * 0.9);
          if (k >= 1) {
            const slug = entering.g.slug;
            entering = null;
            enterRef.current(slug);
          }
          return;
        }

        // walk along the path — brisk, so reaching a far shrine never drags (and you can click any visible
        // shrine to glide straight there and step in)
        const speed = 360;
        if (walkDir !== 0) {
          sPos = Math.max(0, Math.min(LEN, sPos + walkDir * speed * dt));
          walkPhase += dt * 9;
        } else {
          walkPhase += dt * 2;
        }
        const gp = at(sPos);
        facing = walkDir !== 0 ? (gp.tx >= 0 ? 1 : -1) : facing;

        // camera pans the diorama to keep Gloam centred (clamped to the courtyard)
        const tcx = Math.max(0, Math.min(WORLD_W - VW, gp.x - VW * 0.5));
        const tcy = Math.max(-VH * 0.1, Math.min(WORLD_H - VH * 0.9, gp.y - VH * 0.55));
        camX += (tcx - camX) * Math.min(1, dt * 4);
        camY += (tcy - camY) * Math.min(1, dt * 4);
        world.position.set(-camX, -camY);

        const walking = walkDir !== 0 && !reduced;
        const bob = walking ? Math.abs(Math.sin(walkPhase)) * 5 * gScale : Math.sin(t * 1.5) * 1.2;
        gloamC.position.set(gp.x, gp.y - bob);
        // a cute waddle walk-cycle: rock side to side, squash+widen when a foot plants, bounce each step
        if (walking) {
          const plant = 1 - Math.abs(Math.sin(walkPhase)); // 1 at the bottom of each step
          gloamC.scale.set(facing * (1 + plant * 0.08), 1 - plant * 0.08);
          gloamC.rotation = Math.sin(walkPhase) * 0.12; // the waddle rock
        } else {
          const breathe = Math.sin(t * 1.5) * 0.015; // idle breathing
          gloamC.scale.set(facing, 1 + breathe);
          gloamC.rotation = gloamC.rotation * 0.88;
        }
        gGlow.position.set(0, -24 * gScale);
        gGlow.scale.set((0.13 + Math.sin(t * 3) * 0.012) * gScale);
        // ground shadow stays on the floor and shrinks a touch as Gloam bobs up
        gShadow.position.set(gp.x, gp.y + 4 * gScale);
        gShadow.scale.set((0.5 - bob * 0.012) * gScale, (0.17 - bob * 0.004) * gScale);
        gShadow.alpha = 0.42;

        // dust puffs kicked up as Gloam walks
        if (walkDir !== 0 && !reduced) {
          puffTimer -= dt;
          if (puffTimer <= 0) {
            puffTimer = 0.22;
            spawnPuff(gp.x - facing * 6 * gScale, gp.y + 5 * gScale);
          }
        }

        // stations: light the nearest within range
        let near: Station | null = null;
        let nd = 140;
        for (const st of stations) {
          const d = Math.abs(st.s - sPos);
          if (d < nd) {
            nd = d;
            near = st;
          }
        }
        for (const st of stations) {
          const want = st === near ? 1 : 0;
          st.focus += (want - st.focus) * Math.min(1, dt * 6);
          const pulse = Math.sin(t * 3 + st.x) * 0.5 + 0.5;
          const flick = reduced ? 0 : Math.sin(t * 2.3 + st.x * 0.7) * 0.06; // each shrine's own slow candle-breath
          const live = st.g.status === "live";
          const dim = !live || st.locked; // asleep: still being built, or a corner not yet woken by teaching
          st.lantern.scale.set((0.34 + st.focus * 0.4 + pulse * 0.05) * gScale * (dim ? 0.58 : 1));
          // a distinct resting ember in the game's colour, surging as Gloam nears — dimmer while the corner sleeps
          st.lantern.alpha = (dim ? 0.15 : 0.42) + flick + st.focus * (dim ? 0.34 : 0.52);
          st.shrine.tint = dim ? 0x8a8ab0 : 0xffffff;
          st.label.alpha = 0.2 + st.focus * 0.8;
          st.label.scale.set((0.9 + st.focus * 0.1) * gScale);
          st.genre.alpha = 0.12 + st.focus * 0.7;
          st.genre.scale.set(gScale);
        }

        // fireflies gather around the shrine you're near
        for (let i = 0; i < shrineFlies.length; i++) {
          const f = shrineFlies[i];
          if (near) {
            const a = t * 0.8 + (i / shrineFlies.length) * Math.PI * 2;
            const r = (30 + Math.sin(t * 1.3 + i) * 9) * gScale;
            f.position.set(near.x + Math.cos(a) * r, near.y - 92 * gScale + Math.sin(a) * r * 0.5 + Math.sin(t * 2 + i) * 5 * gScale);
            f.alpha = near.focus * (0.45 + (Math.sin(t * 4 + i) * 0.5 + 0.5) * 0.4);
            f.tint = near.color;
          } else {
            f.alpha *= 0.9;
          }
        }

        // embers drift up
        for (const e of embers) {
          e.ph += dt;
          e.x += (e.vx + Math.cos(e.ph) * 4) * dt;
          e.y += e.vy * dt;
          if (e.y < -20) {
            e.y = WORLD_H + 20;
            e.x = camX + Math.random() * VW;
          }
          e.s.position.set(e.x, e.y);
          e.s.alpha = 0.2 + (Math.sin(e.ph * 1.6) * 0.5 + 0.5) * 0.45;
        }

        // ground fog drifts slowly across the courtyard
        for (const f of fogs) {
          f.ph += dt * 0.3;
          f.x += f.vx * dt * (reduced ? 0.3 : 1);
          if (f.x > WORLD_W + 340) f.x = -340;
          f.s.position.set(f.x, f.y + Math.sin(f.ph) * 8 * gScale);
          f.s.scale.set((2.4 + Math.sin(f.ph) * 0.3) * gScale, 1.1 * gScale);
          f.s.alpha = 0.07 + (Math.sin(f.ph * 0.8) * 0.5 + 0.5) * 0.06;
        }

        // dust puffs fade + rise, then recycle
        for (let i = puffs.length - 1; i >= 0; i--) {
          const pf = puffs[i];
          pf.life -= dt;
          pf.y -= 14 * dt * gScale;
          const u = 1 - pf.life / 0.5;
          pf.s.position.set(pf.x, pf.y);
          pf.s.scale.set((0.18 + u * 0.22) * gScale, (0.08 + u * 0.1) * gScale);
          pf.s.alpha = Math.max(0, 0.3 * (1 - u));
          if (pf.life <= 0) {
            pf.s.visible = false;
            gloamLayer.removeChild(pf.s);
            puffPool.push(pf.s);
            puffs.splice(i, 1);
          }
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
            const st = stations.find((s) => Math.abs(s.s - sPos) < 140 && s.g.status === "live");
            if (st) startEnter(st);
            ev.preventDefault();
          }
        };
      }
      const kd = onKey(true);
      const ku = onKey(false);
      window.addEventListener("keydown", kd);
      window.addEventListener("keyup", ku);

      function onPointer(ev: PointerEvent) {
        const rect = app!.canvas.getBoundingClientRect();
        const wx = ev.clientX - rect.left + camX;
        const wy = ev.clientY - rect.top + camY;
        const st = stations.find((s) => Math.hypot(s.x - wx, s.y - wy) < 90 * gScale && s.g.status === "live");
        if (st) {
          sPos = st.s;
          startEnter(st);
        }
      }
      app.canvas.addEventListener("pointerdown", onPointer);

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
    <div data-age-style="senior" className="relative h-dvh w-full overflow-hidden bg-[#05060b] text-[#e8e4f0] select-none">
      <div ref={host} className="absolute inset-0" />

      {/* a signed-in student: their light jar + a way back to their Gloam */}
      {wallet?.signedIn && (
        <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between p-4" style={{ fontFamily: "var(--font-atkinson)" }}>
          <Link href="/me" className="rounded-full bg-black/35 px-4 py-1.5 text-[13px] text-[#cfc7e6] backdrop-blur-sm hover:text-white">
            ← your Gloam
          </Link>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setErr(null);
                setCharmsOpen(true);
              }}
              className="rounded-full bg-black/35 px-4 py-1.5 text-[13px] text-[#cfc7e6] backdrop-blur-sm hover:text-white"
            >
              charms{wallet.charms.length ? ` · ${wallet.charms.length}` : ""}
            </button>
            <span className="rounded-full bg-black/35 px-4 py-1.5 text-[14px] backdrop-blur-sm">
              <span className="text-[#8a82a8]">light </span>
              <span className="font-semibold tabular-nums text-[#f6d79a]">✦ {wallet.jar}</span>
            </span>
          </div>
        </div>
      )}

      <p className="pointer-events-none absolute inset-x-0 bottom-5 z-10 text-center text-[13px] text-[#8a82a8]" style={{ fontFamily: "var(--font-atkinson)" }}>
        ← → walk the path · ↑ step into a game
      </p>

      {/* a dark corner of the valley: spend teaching-light to wake it, then dive in */}
      {wakeFor && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#05060b]/75 px-6" style={{ fontFamily: "var(--font-atkinson)" }} onClick={() => !busy && setWakeFor(null)}>
          <div className="w-full max-w-[420px] rounded-[22px] border border-white/10 bg-[#0c0e18] p-7 text-center" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontFamily: "var(--font-fraunces)" }} className="text-[26px] font-semibold text-[#f4ead2]">{wakeFor.title}</h2>
            <p className="mt-2 text-[14px] text-[#b9b0d0]">{wakeFor.blurb}</p>
            <p className="mt-4 text-[14px] leading-relaxed text-[#cfc7e6]">
              This corner of Gloam&rsquo;s valley is still dark. The light you made by teaching wakes it for <span className="font-semibold text-[#f6d79a]">3 plays</span>. When they run out it sleeps again — teach a little more and wake it any time.
            </p>
            <p className="mt-3 text-[15px]">
              <span className="font-semibold text-[#f6d79a]">✦ {wakeFor.price}</span>
              <span className="text-[#8a82a8]"> for 3 plays · you have </span>
              <span className="font-semibold text-[#f6d79a]">✦ {wallet?.jar ?? 0}</span>
            </p>
            {err && <p className="mt-3 text-[13px] text-[#ff8a7a]">{err}</p>}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              {(wallet?.jar ?? 0) >= wakeFor.price ? (
                <button disabled={busy} onClick={doWake} className="rounded-full bg-[#f6d79a] px-7 py-2 text-[15px] font-semibold text-[#2a1e08] transition-transform hover:scale-[1.03] disabled:opacity-50">
                  {busy ? "waking…" : "wake it"}
                </button>
              ) : (
                <span className="max-w-[28ch] text-[13px] text-[#8a82a8]">Teach Gloam ✦ {wakeFor.price - (wallet?.jar ?? 0)} more light, and this corner is yours.</span>
              )}
              <button disabled={busy} onClick={() => setWakeFor(null)} className="rounded-full border border-white/15 px-5 py-2 text-[14px] text-[#cfc7e6] hover:bg-white/5">
                not yet
              </button>
            </div>
          </div>
        </div>
      )}

      {/* charms — power-ups made from teaching-light. Anti-frustration aids, each a little of what you taught. */}
      {charmsOpen && wallet && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#05060b]/75 px-6" style={{ fontFamily: "var(--font-atkinson)" }} onClick={() => !busy && setCharmsOpen(false)}>
          <div className="w-full max-w-[460px] rounded-[22px] border border-white/10 bg-[#0c0e18] p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-baseline justify-between">
              <h2 style={{ fontFamily: "var(--font-fraunces)" }} className="text-[24px] font-semibold text-[#f4ead2]">Charms</h2>
              <span className="text-[13px]">
                <span className="text-[#8a82a8]">light </span>
                <span className="font-semibold text-[#f6d79a]">✦ {wallet.jar}</span>
              </span>
            </div>
            <p className="mt-1 text-[13px] leading-relaxed text-[#b9b0d0]">
              Little helpers made from the light you taught Gloam{wallet.lastConcept ? ` — like ${wallet.lastConcept}` : ""}. They make a run kinder, never unfair.
            </p>
            {err && <p className="mt-2 text-[13px] text-[#ff8a7a]">{err}</p>}
            <ul className="mt-4 space-y-2.5">
              {CHARMS.map((c) => {
                const owned = wallet.charms.includes(c.id);
                const afford = wallet.jar >= c.cost;
                return (
                  <li key={c.id} className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-[15px] font-semibold text-[#e8e4f0]">{c.name}</div>
                      <div className="text-[13px] text-[#9f97c0]">{c.blurb}</div>
                    </div>
                    {owned ? (
                      <span className="shrink-0 rounded-full border border-[#86e6b4]/40 px-3 py-1 text-[12px] text-[#86e6b4]">owned</span>
                    ) : afford ? (
                      <button disabled={busy} onClick={() => doBuyCharm(c.id)} className="shrink-0 rounded-full bg-[#f6d79a] px-4 py-1.5 text-[13px] font-semibold text-[#2a1e08] transition-transform hover:scale-[1.03] disabled:opacity-50">
                        ✦ {c.cost}
                      </button>
                    ) : (
                      <span className="shrink-0 text-[12px] text-[#8a82a8]" title="teach Gloam for more light">
                        ✦ {c.cost}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="mt-5 text-center">
              <button onClick={() => setCharmsOpen(false)} className="rounded-full border border-white/15 px-6 py-2 text-[14px] text-[#cfc7e6] hover:bg-white/5">
                done
              </button>
            </div>
          </div>
        </div>
      )}

      <nav className={noGpu ? "relative z-20 mx-auto flex h-full max-w-[640px] flex-col justify-center gap-2 px-6" : "sr-only"} aria-label="Arcade games">
        {noGpu && (
          <h1 className="mb-2 text-[40px] font-bold" style={{ fontFamily: "var(--font-fraunces)" }}>
            the arcade
          </h1>
        )}
        {GAMES.map((g) =>
          g.status !== "live" ? (
            <span key={g.slug} className="py-1 text-[#8a82a8]">
              {g.title} — still being built
            </span>
          ) : isLocked(g) ? (
            <button
              key={g.slug}
              onClick={() => {
                setErr(null);
                setWakeFor(g);
              }}
              className="rounded-md py-1 text-left text-[#b9b0d0] underline-offset-4 hover:underline"
            >
              {g.title} — ✦ {g.price} to wake
            </button>
          ) : (
            <Link key={g.slug} href={`/arcade/${g.slug}`} className="rounded-md py-1 text-[#e8e4f0] underline-offset-4 hover:underline">
              {g.title} — {g.genre}
            </Link>
          ),
        )}
      </nav>
    </div>
  );
}
