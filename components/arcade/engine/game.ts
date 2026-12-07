// LANTERNFALL engine entry: init Pixi, build the scene, wire every system into one step loop with a
// global hit-stop / slow-mo clock, run the camera, and expose a small imperative API for the React shell.

import { deviceBudget } from "@/lib/perf/device";
import { hasCharm } from "@/lib/arcade/charms-client";
import { ARENA, CAM, LIVES, PALETTE, XP, RUN_SECONDS } from "./config";
import { buildTextures } from "./textures";
import { createInput } from "./input";
import { makePools, type GameState, type HudEvent } from "./state";
import { setupBloom, stepBloom } from "./bloom";
import { stepMovement } from "./movement";
import { tryDash, stepDash } from "./dash";
import { stepWeapons } from "./weapons";
import { stepEnemies, stepDirector } from "./enemies";
import { stepCollision, stepSparks } from "./collision";
import { stepFireflies } from "./fireflies";
import { stepJuice } from "./juice";
import { applyUpgrade, reroll, initUpgrades } from "./upgrades";
import { type RelicId } from "./meta";
import * as sfx from "@/components/codex/sound";

export interface GameApi {
  start: (relic: RelicId | null) => void;
  pause: (p: boolean) => void;
  pick: (n: 0 | 1 | 2 | 3) => void;
  reroll: () => void;
  setMuted: (m: boolean) => void;
  queueDash: () => void;
  queueSuper: () => void;
  isTouch: () => boolean;
  destroy: () => void;
}

export async function createGame(el: HTMLElement, emit: (e: HudEvent) => void, reduced: boolean): Promise<GameApi> {
  const PIXI = await import("pixi.js");
  await import("pixi.js/unsafe-eval");
  const { AdvancedBloomFilter } = await import("pixi-filters");

  const budget = deviceBudget();
  const app = new PIXI.Application();
  await app.init({
    resizeTo: el,
    background: PALETTE.bg,
    antialias: false,
    resolution: Math.min(window.devicePixelRatio || 1, budget.resolution),
    autoDensity: true,
    preference: "webgl",
    powerPreference: "high-performance",
  });
  el.appendChild(app.canvas);
  app.canvas.style.position = "absolute";
  app.canvas.style.inset = "0";
  app.canvas.style.touchAction = "none";

  const tex = buildTextures(PIXI);
  // hand-painted shadow creatures for the enemies + boss (cut-outs); fall back to the glow blobs if missing
  await PIXI.Assets.load(["/art/arcade/shadow-wisp.webp", "/art/arcade/shadow-lurker.webp", "/art/arcade/shadow-maw.webp"]).catch(() => {});
  tex.shadowSmall = PIXI.Texture.from("/art/arcade/shadow-wisp.webp");
  tex.shadowBig = PIXI.Texture.from("/art/arcade/shadow-lurker.webp");
  tex.bossMaw = PIXI.Texture.from("/art/arcade/shadow-maw.webp");
  const { state: input, destroy: destroyInput } = createInput(app.canvas);

  // ---- layers ----
  const worldBg = new PIXI.Container();
  const shadows = new PIXI.Container();
  const motes = new PIXI.Container();
  const lightFx = new PIXI.Container();
  const gloam = new PIXI.Container();
  const overlay = new PIXI.Container();
  // world root that the camera pans (everything except overlay)
  const worldRoot = new PIXI.Container();
  worldRoot.addChild(worldBg, shadows, motes, lightFx, gloam);
  app.stage.addChild(worldRoot, overlay);

  // ---- valley parallax backdrop (dark → lit crossfade) ----
  const bgDark: InstanceType<typeof PIXI.Sprite>[] = [];
  const bgLit: InstanceType<typeof PIXI.Sprite>[] = [];
  const layerCount = Math.min(budget.parallax, 4);
  for (let i = 0; i < layerCount; i++) {
    const [dTex, lTex] = await Promise.all([
      PIXI.Assets.load(`/art/senior/valley-${i}-dark.webp`).catch(() => null),
      PIXI.Assets.load(`/art/senior/valley-${i}-lit.webp`).catch(() => null),
    ]);
    if (dTex) {
      const sd = new PIXI.Sprite(dTex);
      sd.anchor.set(0.5);
      sd.alpha = 0.6;
      worldBg.addChild(sd);
      bgDark.push(sd);
    }
    if (lTex) {
      const sl = new PIXI.Sprite(lTex);
      sl.anchor.set(0.5);
      sl.alpha = 0;
      sl.blendMode = "add";
      worldBg.addChild(sl);
      bgLit.push(sl);
    }
  }
  const fitBg = () => {
    for (const s of [...bgDark, ...bgLit]) {
      const sc = Math.max(ARENA.w / s.texture.width, ARENA.h / s.texture.height) * 1.02;
      s.scale.set(sc);
      s.position.set(ARENA.w / 2, ARENA.h / 2);
    }
  };
  fitBg();

  // ---- Gloam sprite (body + lantern lives in lightFx so bloom hits it) ----
  const gloamSprite = new PIXI.Container();
  const dashRing = new PIXI.Graphics();
  gloamSprite.addChild(dashRing);
  const gloamBody = new PIXI.Sprite(tex.gloam);
  gloamBody.anchor.set(0.5);
  gloamBody.tint = PALETTE.gloamRim;
  gloamSprite.addChild(gloamBody);
  // a little inner face dot so it reads as a creature, not a disc
  const face = new PIXI.Graphics();
  face.circle(-6, -2, 3).circle(6, -2, 3).fill({ color: 0x0a0812, alpha: 0.9 });
  gloamSprite.addChild(face);
  gloam.addChild(gloamSprite);

  const lantern = new PIXI.Sprite(tex.lantern);
  lantern.anchor.set(0.5);
  lantern.scale.set(0.9);
  const lanternCore = new PIXI.Sprite(tex.lanternCore);
  lanternCore.anchor.set(0.5);
  const lanternHolder = new PIXI.Container();
  lanternHolder.addChild(lantern, lanternCore);
  lightFx.addChild(lanternHolder);

  // ---- overlay graphics ----
  const gVignette = new PIXI.Graphics();
  const gFlash = new PIXI.Graphics();
  const letterTop = new PIXI.Graphics();
  const letterBot = new PIXI.Graphics();
  overlay.addChild(gVignette, gFlash, letterTop, letterBot);

  const g: GameState = {
    PIXI, app, tex, budget, reduced, input, emit,
    layers: { worldBg, shadows, motes, lightFx, gloam, overlay },
    bgDark, bgLit,
    gx: ARENA.w / 2, gy: ARENA.h / 2, gvx: 0, gvy: 0, facing: 0, bank: 0,
    lives: LIVES, invuln: 0,
    gloamSprite, gloamBody, lantern: lanternHolder as unknown as InstanceType<typeof PIXI.Sprite>,
    lanternX: ARENA.w / 2, lanternY: ARENA.h / 2 - 34, lvx: 0, lvy: 0, dashRing,
    dashTime: 0, dashCd: 0, dashDirX: 1, dashDirY: 0, dashHitThisDash: new Set(),
    blazeCd: 0, boltCd: 0, blastCd: 0, moteCount: 0, orbitAngle: 0, orbitHitCd: [], orbitSprites: [],
    superCharge: 0, superReady: false, superSweep: 0, lastHumThreshold: 0,
    level: 1, xp: 0, xpNeed: XP.base, fireflies: 0, combo: 0, comboTimer: 0,
    lightPower: 0.05,
    bloomFilter: null,
    camX: ARENA.w / 2, camY: ARENA.h / 2, shake: 0, shakeDX: 0, shakeDY: 0,
    flash: 0, dim: 0, vignette: 0, lastStand: 0, hitStop: 0, slowmo: 0,
    time: 0, spawnTimer: 0.5, running: false, paused: false, over: false, won: false,
    eliteDone: [false, false], bossSpawned: false,
    rng: Math.random,
    levelingUp: false, pendingCards: [], rerollsLeft: 1,
    boss: { active: false, x: 0, y: 0, hp: 0, maxhp: 0, phase: 1, open: 0, slamTimer: 0, spitTimer: 0, tendrilAngle: 0, flash: 0, sprite: null, eyes: [], core: null, tendril: null },
    upg: initUpgrades(),
    pools: makePools(256, 900, 300),
    gVignette, gFlash, letterTop, letterBot,
  };

  setupBloom(g, AdvancedBloomFilter as unknown as new (o: Record<string, unknown>) => import("pixi.js").Filter & { bloomScale: number; threshold: number; blur: number });

  // ---- resize / overlay fit ----
  let VW = app.screen.width;
  let VH = app.screen.height;
  const fitOverlay = () => {
    VW = app.screen.width;
    VH = app.screen.height;
    gFlash.clear();
    gFlash.rect(0, 0, VW, VH).fill({ color: 0xffffff });
    // radial-ish vignette as 4 edge gradients approximated with a dark frame
    gVignette.clear();
  };
  fitOverlay();
  const onResize = () => fitOverlay();
  window.addEventListener("resize", onResize);

  // ---------- the step loop ----------
  const camScale = () => {
    // fit so ~1100 world-units of height are visible; scale up on bigger screens, never below a floor
    const s = Math.max(VH / 900, VW / 1500);
    return Math.max(0.55, Math.min(1.3, s));
  };

  function resetRun(relic: RelicId | null) {
    // clear pools
    const p = g.pools;
    for (let i = 0; i < p.ecount; i++) {
      p.eactive[i] = 0;
      if (p.esprite[i]) p.esprite[i]!.visible = false;
      if (p.erim[i]) p.erim[i]!.visible = false;
    }
    for (let i = 0; i < p.pcount; i++) {
      p.pactive[i] = 0;
      if (p.psprite[i]) p.psprite[i]!.visible = false;
    }
    for (let i = 0; i < p.fcount; i++) {
      p.factive[i] = 0;
      if (p.fsprite[i]) p.fsprite[i]!.visible = false;
    }
    for (let i = 0; i < p.scount; i++) {
      p.sactive[i] = 0;
      if (p.ssprite[i]) p.ssprite[i]!.visible = false;
    }
    for (const o of g.orbitSprites) o.destroy();
    g.orbitSprites = [];
    g.orbitHitCd = [];
    if (g.boss.sprite) {
      g.boss.sprite.destroy({ children: true });
      g.boss.sprite = null;
    }

    g.gx = ARENA.w / 2;
    g.gy = ARENA.h / 2;
    g.gvx = g.gvy = 0;
    g.facing = -Math.PI / 2;
    g.bank = 0;
    g.lives = LIVES;
    g.invuln = 1;
    g.lanternX = g.gx;
    g.lanternY = g.gy - 34;
    g.lvx = g.lvy = 0;
    g.dashTime = 0;
    g.dashCd = 0;
    g.dashHitThisDash.clear();
    g.blazeCd = g.boltCd = 0;
    g.blastCd = 3;
    g.moteCount = 0;
    g.superCharge = 0;
    g.superReady = false;
    g.superSweep = 0;
    g.lastHumThreshold = 0;
    g.level = 1;
    g.xp = 0;
    g.xpNeed = XP.base;
    g.fireflies = 0;
    g.combo = 0;
    g.comboTimer = 0;
    g.lightPower = 0.05;
    g.time = 0;
    g.spawnTimer = 0.5;
    g.eliteDone = [false, false];
    g.bossSpawned = false;
    g.levelingUp = false;
    g.pendingCards = [];
    g.rerollsLeft = 1;
    g.over = false;
    g.won = false;
    g.lastStand = 0;
    g.boss.active = false;
    g.upg = initUpgrades();
    g.camX = g.gx;
    g.camY = g.gy;

    // relic: a free starting advantage
    if (relic === "dashMastery") g.upg.dash = 1;
    if (relic === "orbitLantern") g.upg.orbit = 1;
    if (relic === "extraLife") g.lives = LIVES + 1;

    // charms bought with teaching-light stack on top — power-ups earned by teaching Gloam
    if (hasCharm("quickfoot")) g.upg.dash = 1;
    if (hasCharm("spare-lantern")) g.upg.orbit = 1;
    if (hasCharm("steady-flame")) g.lives += 1;

    g.emit({ t: "lives", lives: g.lives });
    g.emit({ t: "fireflies", count: 0 });
    g.emit({ t: "super", frac: 0 });
    g.emit({ t: "combo", combo: 0 });
    g.emit({ t: "timer", seconds: 0, frac: 0 });
  }

  function endRun() {
    if (g.over) return;
    g.over = true;
    g.running = false;
    if (g.won) sfx.resolve();
    else sfx.flare();
    if (!g.reduced) g.slowmo = 1.5;
    g.emit({
      t: "gameover",
      won: g.won,
      time: Math.min(RUN_SECONDS, g.time),
      fireflies: g.fireflies,
      level: g.level,
      newBest: false, // the shell recomputes vs meta
      beatBoss: g.won,
    });
  }

  function sim(dt: number) {
    tryDash(g);
    stepDash(g, dt);
    stepMovement(g, dt);
    stepWeapons(g, dt);
    stepDirector(g, dt);
    stepEnemies(g, dt);
    stepCollision(g, dt);
    stepFireflies(g, dt);
    stepSparks(g, dt);

    if (g.invuln > 0) g.invuln -= dt;

    // timer / win
    g.emit({ t: "timer", seconds: Math.min(RUN_SECONDS, g.time), frac: g.xp / g.xpNeed });
    if (g.time >= RUN_SECONDS && !g.boss.active && !g.bossSpawned) {
      // (boss spawns exactly at RUN_SECONDS via director)
    }
    if (!g.running) endRun();
  }

  let muted = false;
  let letterboxH = 0;
  let prevLives = LIVES; // to catch the moment you drop to your last lantern

  const ticker = (tk: { deltaMS: number }) => {
    const wallDt = Math.min(0.05, tk.deltaMS / 1000);
    stepJuice(g, wallDt);

    // consume UI input edges (keyboard pick / reroll / pause / mute)
    if (g.levelingUp && g.input.pick !== 0) {
      const n = g.input.pick;
      g.input.pick = 0;
      const card = g.pendingCards[n - 1];
      if (card) applyUpgrade(g, card.id);
    } else {
      g.input.pick = 0;
    }
    if (g.levelingUp && g.input.rerollPressed) {
      g.input.rerollPressed = false;
      reroll(g);
    } else {
      g.input.rerollPressed = false;
    }
    if (g.input.pausePressed) {
      g.input.pausePressed = false;
      if (g.running && !g.levelingUp) {
        g.paused = !g.paused;
        g.emit({ t: "banner", text: g.paused ? "paused" : "" });
      }
    }
    if (g.input.mutePressed) {
      g.input.mutePressed = false;
      muted = !muted;
      sfx.setMuted(muted);
      g.emit({ t: "banner", text: muted ? "muted" : "sound on" });
    }

    // lantern core/flame visual follows the lantern head always
    lanternHolder.position.set(g.lanternX, g.lanternY);
    const pulse = 0.85 + Math.sin(performance.now() / 300) * 0.06 + g.lightPower * 0.3;
    lantern.scale.set(pulse);
    lanternCore.scale.set((g.superReady ? 1.3 : 1) + Math.sin(performance.now() / (g.superReady ? 90 : 220)) * 0.15);

    if (g.running && !g.paused && !g.levelingUp) {
      // hit-stop freezes the sim; slow-mo scales it
      if (g.hitStop > 0) {
        // frozen — nothing simulates, but visuals (shake/camera) still update below
      } else {
        const scale = g.slowmo > 0 ? 0.3 : 1;
        sim(wallDt * scale);
      }
    }

    // gloam blink/invuln flicker
    if (g.gloamSprite) {
      g.gloamSprite.alpha = g.invuln > 0 ? 0.45 + Math.sin(performance.now() / 50) * 0.35 : 1;
    }

    stepBloom(g, wallDt);

    // ---- camera (deadzone + lerp + shake + punch) ----
    const sc = camScale();
    worldRoot.scale.set(sc);
    const halfW = VW / 2 / sc;
    const halfH = VH / 2 / sc;
    // deadzone follow
    const dzx = g.gx - g.camX;
    const dzy = g.gy - g.camY;
    const dz = CAM.deadzone / sc;
    let tx = g.camX;
    let ty = g.camY;
    if (Math.abs(dzx) > dz) tx = g.gx - Math.sign(dzx) * dz;
    if (Math.abs(dzy) > dz) ty = g.gy - Math.sign(dzy) * dz;
    const k = 1 - Math.exp(-wallDt / CAM.lerpTau);
    g.camX += (tx - g.camX) * k;
    g.camY += (ty - g.camY) * k;
    // clamp camera to arena
    g.camX = Math.max(halfW, Math.min(ARENA.w - halfW, g.camX));
    g.camY = Math.max(halfH, Math.min(ARENA.h - halfH, g.camY));
    // shake
    const shx = (Math.random() - 0.5) * g.shake + g.shakeDX;
    const shy = (Math.random() - 0.5) * g.shake + g.shakeDY;
    worldRoot.position.set(VW / 2 - (g.camX + shx) * sc, VH / 2 - (g.camY + shy) * sc);

    // ---- the last lantern: ease the danger state in on your final life, and announce it once ----
    const inDanger = g.running && !g.over && !g.won && g.lives === 1;
    g.lastStand += ((inDanger ? 1 : 0) - g.lastStand) * Math.min(1, wallDt * 3);
    if (g.running && g.lives === 1 && prevLives > 1) {
      g.emit({ t: "banner", text: "last lantern" });
      g.flash = Math.max(g.flash, 0.3);
      g.shake = Math.max(g.shake, 8);
    }
    prevLives = g.lives;

    // ---- overlay: flash, dim, vignette, letterbox ----
    gFlash.alpha = g.flash;
    // world dim + vignette drawn as a dark frame
    gVignette.clear();
    const vig = Math.max(g.dim * 0.55, g.vignette * 0.5);
    if (vig > 0.01) {
      const band = Math.min(VW, VH) * 0.22;
      gVignette.rect(0, 0, VW, band).fill({ color: 0x04060a, alpha: vig });
      gVignette.rect(0, VH - band, VW, band).fill({ color: 0x04060a, alpha: vig });
      gVignette.rect(0, 0, band, VH).fill({ color: 0x04060a, alpha: vig });
      gVignette.rect(VW - band, 0, band, VH).fill({ color: 0x04060a, alpha: vig });
    }
    // the last lantern: a red heartbeat breathing at the edges only (the middle stays clear to fight in)
    if (g.lastStand > 0.02 && !g.reduced) {
      const beat = 0.5 + 0.5 * Math.sin(performance.now() / 150);
      const a = g.lastStand * (0.12 + beat * 0.16);
      const band = Math.min(VW, VH) * 0.2;
      gVignette.rect(0, 0, VW, band).fill({ color: 0xc41028, alpha: a });
      gVignette.rect(0, VH - band, VW, band).fill({ color: 0xc41028, alpha: a });
      gVignette.rect(0, 0, band, VH).fill({ color: 0xc41028, alpha: a });
      gVignette.rect(VW - band, 0, band, VH).fill({ color: 0xc41028, alpha: a });
    }
    if (g.vignette > 0) g.vignette = Math.max(0, g.vignette - wallDt * 0.6);

    // letterbox during boss
    const lb = g.boss.active && !g.reduced ? Math.min(60, letterboxH + wallDt * 300) : Math.max(0, letterboxH - wallDt * 300);
    letterboxH = lb;
    letterTop.clear();
    letterBot.clear();
    if (lb > 0.5) {
      letterTop.rect(0, 0, VW, lb).fill({ color: 0x000000, alpha: 0.85 });
      letterBot.rect(0, VH - lb, VW, lb).fill({ color: 0x000000, alpha: 0.85 });
    }

  };
  app.ticker.add(ticker);

  return {
    start: (relic: RelicId | null) => {
      sfx.setMuted(false);
      resetRun(relic);
      g.running = true;
      g.paused = false;
    },
    pause: (p: boolean) => {
      g.paused = p;
    },
    pick: (n: 0 | 1 | 2 | 3) => {
      if (!g.levelingUp || n === 0) return;
      const card = g.pendingCards[n - 1];
      if (card) applyUpgrade(g, card.id);
    },
    reroll: () => {
      if (g.levelingUp) reroll(g);
    },
    setMuted: (m: boolean) => {
      muted = m;
      sfx.setMuted(m);
    },
    queueDash: () => {
      g.input.dashQueued = true;
    },
    queueSuper: () => {
      g.input.superQueued = true;
    },
    isTouch: () => g.input.isTouch,
    destroy: () => {
      destroyInput();
      window.removeEventListener("resize", onResize);
      app.ticker.remove(ticker);
      app.destroy(true, { children: true });
    },
  };
}
