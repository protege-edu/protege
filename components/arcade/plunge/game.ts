// Plunge engine: a push-your-luck dive. You fall into the dark; every mote of light you grab is worth your
// current MULTIPLIER, which only climbs the longer you go without banking. Your unbanked HAUL glows bigger and
// more dangerous beside you. BANK it to lock it into your score (and reset the multiplier to safe) — or push
// deeper for a fatter multiplier. One hit from the dark wipes everything unbanked and costs a life. Three lives,
// then the dark takes you. The whole game is the "cash out or go greedy" decision. Pixi + bloom; it gets more
// electric the greedier you are.

import type * as PixiNS from "pixi.js";
import { deviceBudget } from "@/lib/perf/device";
import { glowTexture, ringTexture } from "../engine/textures";
import * as sfx from "@/components/codex/sound";

export type HudEvent =
  | { t: "hud"; depth: number; haul: number; mult: number; score: number; lives: number; intensity: number }
  | { t: "bank"; amount: number }
  | { t: "hit"; lives: number }
  | { t: "over"; score: number; depth: number };

export interface GameInit {
  host: HTMLElement;
  reduced: boolean;
  onEvent: (e: HudEvent) => void;
}
export interface GameApi {
  start(): Promise<void>;
  setSteer(dir: number): void;
  bank(): void;
  destroy(): void;
}

const PPM = 30;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

interface Mote {
  x: number;
  wy: number;
  taken: boolean;
  s: PixiNS.Sprite;
}
interface Hazard {
  x: number;
  wy: number;
  r: number;
  hit: boolean;
  s: PixiNS.Sprite;
  rim: PixiNS.Sprite;
}
interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  s: PixiNS.Sprite;
}
interface Ring {
  x: number;
  y: number;
  life: number;
  max: number;
  s: PixiNS.Sprite;
}

export async function makeGame(init: GameInit): Promise<GameApi> {
  const { host, reduced, onEvent } = init;
  const budget = deviceBudget();

  const PIXI = (await import("pixi.js")) as typeof PixiNS;
  await import("pixi.js/unsafe-eval");
  const filters = (await import("pixi-filters")) as unknown as { AdvancedBloomFilter: new (o: Record<string, unknown>) => PixiNS.Filter & { bloomScale: number } };

  const app = new PIXI.Application();
  await app.init({
    resizeTo: host,
    background: 0x05060e,
    antialias: false,
    resolution: Math.min(window.devicePixelRatio || 1, budget.resolution),
    autoDensity: true,
    preference: "webgl",
  });
  host.appendChild(app.canvas);

  const gloamTex = glowTexture(PIXI, 100, "127,168,216", 0.44);
  const lanternTex = glowTexture(PIXI, 110, "255,210,122", 0.3);
  const moteTex = glowTexture(PIXI, 44, "244,219,160", 0.34);
  const rimTex = glowTexture(PIXI, 150, "120,70,150", 0.6);
  const sparkTex = glowTexture(PIXI, 26, "255,246,216", 0.5);
  const ringTex = ringTexture(PIXI, 256, "255,232,176"); // expanding shock-ring for the bank cash-in
  // painted shadow creature for the hazards (hand-painted, cut out) with the glow rim kept as a bloom underlay
  await PIXI.Assets.load("/art/arcade/shadow-lurker.webp").catch(() => {});
  const hazPaintTex = PIXI.Texture.from("/art/arcade/shadow-lurker.webp");

  const back = new PIXI.Graphics(); // depth gradient / dark walls
  const world = new PIXI.Container();
  const hazardLayer = new PIXI.Container();
  const lightFx = new PIXI.Container();
  world.addChild(hazardLayer, lightFx);
  const flash = new PIXI.Graphics(); // full-screen tint pulse for bank (gold) / hit (red), above the world
  flash.alpha = 0;
  app.stage.addChild(back, world, flash);
  let flashA = 0; // 0..1 flash strength
  let flashCol = 0xffe6a8; // bank gold by default
  let bloomF: (PixiNS.Filter & { bloomScale: number }) | null = null;
  if (budget.bloom) {
    bloomF = new filters.AdvancedBloomFilter({ threshold: 0.25, bloomScale: 1.1, blur: 8, quality: budget.tier === "high" ? 5 : 4 });
    lightFx.filters = [bloomF];
  }

  const trail = new PIXI.Graphics();
  lightFx.addChild(trail);

  const gloamC = new PIXI.Container();
  const gGlow = new PIXI.Sprite(gloamTex);
  gGlow.anchor.set(0.5);
  const gLant = new PIXI.Sprite(lanternTex);
  gLant.anchor.set(0.5);
  gLant.position.set(0, -6);
  const gBody = new PIXI.Graphics();
  gBody.circle(0, 0, 16).fill({ color: 0x1b1630 }).circle(0, 0, 16).stroke({ color: 0x6f8fd8, width: 1.8, alpha: 0.7 });
  const gEyes = new PIXI.Graphics();
  gEyes.ellipse(-5.5, -1.5, 2, 2.4).fill({ color: 0xeaf2ff }).ellipse(5.5, -1.5, 2, 2.4).fill({ color: 0xeaf2ff });
  gloamC.addChild(gLant, gGlow, gBody, gEyes);
  lightFx.addChild(gloamC);

  let VW = app.screen.width;
  let VH = app.screen.height;
  let GLOAM_Y = 0;
  let MARGIN = 0;
  function layout() {
    VW = app.screen.width;
    VH = app.screen.height;
    GLOAM_Y = Math.round(VH * 0.34);
    MARGIN = Math.max(26, VW * 0.07);
  }
  layout();
  app.renderer.on("resize", layout);

  const motes: Mote[] = [];
  const hazards: Hazard[] = [];
  const sparks: Spark[] = [];
  const rings: Ring[] = [];
  const trailPts: { x: number; y: number }[] = [];
  const motePool: Mote[] = [];
  const hazPool: Hazard[] = [];

  let gx = 0;
  let steer = 0;
  let depth = 0; // world Y of Gloam (grows as you fall)
  let fallSpeed = 320;
  let haul = 0;
  let mult = 1;
  let score = 0;
  let lives = 3;
  let invuln = 0;
  let shake = 0;
  let intensity = 0;
  let grabPulse = 0; // brief lantern pop when a mote is grabbed (decays each frame)
  let bankPulse = 0; // brief lantern over-bright on bank
  let pulsePhase = 0; // drives the risk heartbeat
  let running = false;
  let over = false;
  let spawnY = 0; // next world Y to spawn content at
  let hudAcc = 0;
  const rng = (() => {
    let a = 99173 >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();

  const screenYOf = (wy: number) => GLOAM_Y - depth + wy;

  function spawnMoteAt(x: number, wy: number) {
    let m = motePool.pop();
    if (!m) {
      const s = new PIXI.Sprite(moteTex);
      s.anchor.set(0.5);
      s.scale.set(0.5);
      lightFx.addChild(s);
      m = { x, wy, taken: false, s };
    } else m.s.visible = true;
    m.x = x;
    m.wy = wy;
    m.taken = false;
    motes.push(m);
  }
  function spawnHazardAt(x: number, wy: number, r: number) {
    let h = hazPool.pop();
    if (!h) {
      const s = new PIXI.Sprite(hazPaintTex);
      s.anchor.set(0.5);
      const rim = new PIXI.Sprite(rimTex);
      rim.anchor.set(0.5);
      hazardLayer.addChild(rim, s);
      h = { x, wy, r, hit: false, s, rim };
    } else {
      h.s.visible = h.rim.visible = true;
    }
    h.x = x;
    h.wy = wy;
    h.r = r;
    h.hit = false;
    h.s.scale.set((r * 2 * 1.6) / (hazPaintTex.width || 640));
    h.rim.scale.set((r * 2) / 150 * 1.5);
    hazards.push(h);
  }

  function populate() {
    // fill content down to depth + 2 screens
    const target = depth + VH * 2;
    while (spawnY < target) {
      const band = 90 + rng() * 60;
      spawnY += band;
      // a line/cluster of motes, often tucked near a hazard (risk = reward)
      const mx = MARGIN + rng() * (VW - 2 * MARGIN);
      const cluster = 1 + Math.floor(rng() * 3);
      for (let i = 0; i < cluster; i++) spawnMoteAt(clamp(mx + (i - cluster / 2) * 34, MARGIN, VW - MARGIN), spawnY + i * 22);
      // hazards, denser AND bigger with depth. Near-zero up top (a safe warm-up so you build a haul worth
      // risking), ramping to crowded at depth so the greed decision is real: push for the deep motes or bank.
      const hazChance = clamp(0.14 + depth / 7000, 0.14, 0.82);
      if (rng() < hazChance) {
        const r = 26 + rng() * (34 + clamp(depth / 9000, 0, 1) * 18);
        // half the time, stalk the mote cluster so the richest light sits right beside the dark (true risk = reward)
        const near = rng() < 0.5;
        const hx = near
          ? clamp(mx + (rng() - 0.5) * 120, MARGIN + r, VW - MARGIN - r)
          : MARGIN + r + rng() * (VW - 2 * MARGIN - 2 * r);
        spawnHazardAt(hx, spawnY + 40, r);
      }
    }
  }

  function addSparks(x: number, y: number, tint: number, n: number) {
    for (let i = 0; i < Math.round(n * budget.particles); i++) {
      const s = new PIXI.Sprite(sparkTex);
      s.anchor.set(0.5);
      s.tint = tint;
      lightFx.addChild(s);
      const a = rng() * Math.PI * 2;
      const sp = 70 + rng() * 170;
      sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5, s });
    }
  }

  function addRing(x: number, y: number, max: number) {
    if (reduced) return;
    const s = new PIXI.Sprite(ringTex);
    s.anchor.set(0.5);
    s.position.set(x, y);
    s.scale.set(0.1);
    s.alpha = 0.9;
    lightFx.addChild(s);
    rings.push({ x, y, life: 0.55, max, s });
  }

  function doBank() {
    if (!running || over || haul < 1) return;
    const amount = Math.round(haul);
    score += amount;
    // the bigger the haul you just cashed in, the bigger the release
    const bigness = clamp(amount / 400, 0, 1);
    haul = 0;
    mult = 1;
    intensity = 0; // the tension snaps back to calm — you're safe again
    if (!reduced) shake = Math.max(shake, 6 + bigness * 4);
    grabPulse = 0;
    bankPulse = 1;
    flashCol = 0xffe6a8;
    flashA = Math.max(flashA, 0.28 + bigness * 0.22);
    addSparks(gx, GLOAM_Y, 0xffe6a8, 18 + Math.round(bigness * 22));
    addRing(gx, GLOAM_Y, 1.6 + bigness * 1.8);
    sfx.resolve();
    sfx.lock();
    onEvent({ t: "bank", amount });
  }

  function hitDark() {
    if (invuln > 0) return;
    const lost = Math.round(haul); // what the dark just took from you
    haul = 0;
    mult = 1;
    intensity = 0;
    lives--;
    invuln = 1.1;
    if (!reduced) shake = 22 + clamp(lost / 300, 0, 1) * 10; // a harder lurch when a fat haul is ripped away
    grabPulse = 0;
    bankPulse = 0;
    flashCol = 0xd13a52;
    flashA = 1; // a hard red gut-punch
    addSparks(gx, GLOAM_Y, 0x9a6bd0, 18);
    if (lost >= 1 && !reduced) addSparks(gx, GLOAM_Y, 0xd13a52, 10 + Math.round(clamp(lost / 60, 0, 18))); // the haul visibly bleeding out
    sfx.strike();
    sfx.miss();
    if (lives <= 0) {
      over = true;
      running = false;
      onEvent({ t: "over", score: Math.round(score), depth: Math.round(depth / PPM) });
    } else {
      onEvent({ t: "hit", lives });
    }
  }

  function step(dt: number) {
    if (!running || over) return;

    // fall + steer — a gentler, longer ramp so early dives are readable and the game doesn't outrun you
    fallSpeed = Math.min(700, 300 + depth / 16);
    depth += fallSpeed * dt;
    const targetVX = steer * 540;
    gx += (targetVX) * dt;
    gx = clamp(gx, MARGIN, VW - MARGIN);

    if (invuln > 0) invuln -= dt;
    populate();

    // motes
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i];
      const sy = screenYOf(m.wy);
      m.s.position.set(m.x, sy);
      m.s.alpha = 0.7 + Math.sin((m.wy + m.x) * 0.03) * 0.3;
      if (!m.taken && Math.hypot(m.x - gx, sy - GLOAM_Y) < 32) {
        m.taken = true;
        haul += mult;
        mult = Math.min(9.9, mult + 0.1);
        grabPulse = 1; // snappy lantern pop on grab
        // more sparks (and warmer, redder) the greedier you are — the grab feels hotter as risk climbs
        addSparks(m.x, sy, intensity > 0.5 ? 0xffc27a : 0xf4dba0, 4 + Math.round(intensity * 4));
        // pitch rises with the multiplier so a long un-banked streak audibly climbs toward danger
        sfx.ding(Math.min(14, Math.round((mult - 1) * 1.6)));
      }
      if (m.taken || sy < -40) {
        m.s.visible = false;
        motes.splice(i, 1);
        motePool.push(m);
      }
    }

    // hazards
    for (let i = hazards.length - 1; i >= 0; i--) {
      const h = hazards[i];
      const sy = screenYOf(h.wy);
      h.s.position.set(h.x, sy);
      h.rim.position.set(h.x, sy);
      h.s.alpha = 0.95;
      h.rim.alpha = 0.3;
      if (!h.hit && Math.hypot(h.x - gx, sy - GLOAM_Y) < h.r + 16) {
        h.hit = true;
        hitDark();
        if (over) return;
      }
      if (sy < -60) {
        h.s.visible = h.rim.visible = false;
        hazards.splice(i, 1);
        hazPool.push(h);
      }
    }

    // sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.life -= dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 160 * dt;
      sp.s.position.set(sp.x, sp.y);
      sp.s.alpha = clamp(sp.life / 0.5, 0, 1);
      if (sp.life <= 0) {
        lightFx.removeChild(sp.s);
        sp.s.destroy();
        sparks.splice(i, 1);
      }
    }

    // shock-rings (bank cash-in): expand outward and fade
    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i];
      rg.life -= dt;
      const t = 1 - rg.life / 0.55;
      rg.s.scale.set(0.1 + t * rg.max);
      rg.s.alpha = clamp(rg.life / 0.55, 0, 1) * 0.9;
      if (rg.life <= 0) {
        lightFx.removeChild(rg.s);
        rg.s.destroy();
        rings.splice(i, 1);
      }
    }

    // intensity from the greed (mult + haul) — the screen gets electric the more you're risking
    const target = clamp((mult - 1) / 7 * 0.7 + clamp(haul / 400, 0, 1) * 0.3, 0, 1);
    intensity += (target - intensity) * (1 - Math.exp(-dt / 0.3));
    // a slow heartbeat that quickens and deepens as the greed climbs — the world feels alive and nervous
    const pulse = reduced ? 0 : Math.sin(pulsePhase) * intensity;
    pulsePhase += dt * (3.2 + intensity * 5.5);
    grabPulse *= Math.exp(-dt / 0.09);
    bankPulse *= Math.exp(-dt / 0.22);

    // ---- draw ----
    // background: a deep gradient that warms/reddens with intensity (danger), breathing with the heartbeat
    back.clear();
    const heat = clamp(intensity + pulse * 0.18, 0, 1); // the pulse makes the red surge and ebb
    const topc = 0x05060e;
    const botR = Math.round(10 + heat * 78);
    const botc = (botR << 16) | (6 << 8) | (20 + Math.round(heat * 20));
    back.rect(0, 0, VW, VH * 0.5).fill({ color: topc });
    back.rect(0, VH * 0.5, VW, VH * 0.5).fill({ color: botc });
    // dark walls closing in (and pulsing) with intensity
    const wall = MARGIN * 0.6 + heat * 44;
    back.rect(0, 0, wall, VH).fill({ color: 0x07040e, alpha: 0.8 });
    back.rect(VW - wall, 0, wall, VH).fill({ color: 0x07040e, alpha: 0.8 });

    gloamC.position.set(gx, GLOAM_Y);
    gloamC.alpha = invuln > 0 ? 0.5 + Math.sin(invuln * 40) * 0.35 : 1;
    // lantern: swells with risk + heartbeat, pops on a grab, flares bright on a bank
    gLant.scale.set(1 + intensity * 0.5 + pulse * 0.12 + grabPulse * 0.28 + bankPulse * 0.6);
    gGlow.scale.set(1 + grabPulse * 0.18 + bankPulse * 0.3);
    if (bloomF) bloomF.bloomScale = 1.0 + intensity * 1.2 + bankPulse * 1.4 + grabPulse * 0.4;

    // full-screen flash pulse (bank = gold release, hit = red gut-punch); gated behind reduced-motion
    flashA *= Math.exp(-dt / 0.14);
    if (reduced) flashA = 0;
    if (flashA > 0.01) {
      flash.clear();
      flash.rect(0, 0, VW, VH).fill({ color: flashCol, alpha: flashA });
      flash.alpha = 1;
    } else if (flash.alpha !== 0) {
      flash.clear();
      flash.alpha = 0;
    }

    // trail — streams UP behind Gloam as it falls (the world scrolls up past a fixed Gloam)
    trail.clear();
    if (!reduced) {
      for (const pt of trailPts) pt.y -= fallSpeed * dt;
      trailPts.unshift({ x: gx, y: GLOAM_Y });
      while (trailPts.length && trailPts[trailPts.length - 1].y < -40) trailPts.pop();
      if (trailPts.length > 48) trailPts.length = 48;
      const col = (255 << 16) | ((230 - Math.round(intensity * 80)) << 8) | (168 - Math.round(intensity * 120));
      for (let i = 0; i < trailPts.length - 1; i++) {
        const a = trailPts[i], b = trailPts[i + 1];
        const f = 1 - i / trailPts.length;
        trail.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: 12 * f + 1, color: col, alpha: f * 0.5, cap: "round" });
      }
    }

    if (shake > 0.1 && !reduced) {
      shake *= Math.exp(-dt / 0.12);
      world.position.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    } else world.position.set(0, 0);

    hudAcc += dt;
    if (hudAcc >= 0.07) {
      hudAcc = 0;
      onEvent({ t: "hud", depth: Math.round(depth / PPM), haul: Math.round(haul), mult, score: Math.round(score), lives, intensity });
    }
  }

  app.ticker.add((tk: PixiNS.Ticker) => step(Math.min(0.05, tk.deltaMS / 1000)));
  app.ticker.stop();

  function onKey(e: KeyboardEvent) {
    const k = e.key.toLowerCase();
    if (k === "a" || k === "arrowleft") { steer = -1; e.preventDefault(); }
    else if (k === "d" || k === "arrowright") { steer = 1; e.preventDefault(); }
    else if (k === " " || k === "enter" || k === "arrowup") { doBank(); e.preventDefault(); }
  }
  function onKeyUp(e: KeyboardEvent) {
    const k = e.key.toLowerCase();
    if ((k === "a" || k === "arrowleft") && steer < 0) steer = 0;
    if ((k === "d" || k === "arrowright") && steer > 0) steer = 0;
  }
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKeyUp);

  const api: GameApi = {
    async start() {
      if (running) return;
      over = false;
      for (const m of motes) { m.s.visible = false; motePool.push(m); }
      motes.length = 0;
      for (const h of hazards) { h.s.visible = h.rim.visible = false; hazPool.push(h); }
      hazards.length = 0;
      for (const s of sparks) { lightFx.removeChild(s.s); s.s.destroy(); }
      sparks.length = 0;
      for (const rg of rings) { lightFx.removeChild(rg.s); rg.s.destroy(); }
      rings.length = 0;
      trailPts.length = 0;
      flash.clear();
      flash.alpha = 0;
      flashA = 0;
      gx = VW / 2;
      steer = 0;
      depth = 0;
      fallSpeed = 300;
      haul = 0;
      mult = 1;
      score = 0;
      lives = 3;
      invuln = 0;
      intensity = 0;
      grabPulse = 0;
      bankPulse = 0;
      pulsePhase = 0;
      spawnY = VH * 0.8;
      populate();
      running = true;
      app.ticker.start();
    },
    setSteer(dir: number) {
      steer = clamp(dir, -1, 1);
    },
    bank() {
      doBank();
    },
    destroy() {
      running = false;
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
      app.renderer.off("resize", layout);
      app.destroy(true, { children: true });
    },
  };
  return api;
}
