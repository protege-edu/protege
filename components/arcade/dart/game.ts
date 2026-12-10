// Dart engine: a one-more-go reflex runner. Gloam is a bolt of light pinned to the left; a collapsing dark
// gauntlet rushes past it. ONE input — flip — snaps the bolt between the top and bottom rail. Each spike blocks
// ONE rail; be on the other when it passes. Flip at the last hair and it's a CLUTCH: flare, shake, combo spikes.
// Speed never stops climbing, death is instant, retry is instant. GPU via Pixi + bloom, scaled by deviceBudget.

import type * as PixiNS from "pixi.js";
import { deviceBudget } from "@/lib/perf/device";
import { glowTexture } from "../engine/textures";
import * as sfx from "@/components/codex/sound";

export type HudEvent =
  | { t: "hud"; distance: number; combo: number; score: number; speed: number }
  | { t: "pass"; combo: number; clutch: boolean }
  | { t: "over"; distance: number; score: number };

export interface GameInit {
  host: HTMLElement;
  reduced: boolean;
  onEvent: (e: HudEvent) => void;
}

export interface GameApi {
  start(): Promise<void>;
  flip(): void;
  setMuted(m: boolean): void;
  destroy(): void;
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const ACCENT = 0x8ef0ff;

interface Spike {
  x: number;
  w: number;
  rail: 0 | 1; // which rail it blocks (0 top, 1 bottom)
  resolved: boolean;
  g: PixiNS.Graphics;
}
interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  life0: number;
  s: PixiNS.Sprite;
}
interface Streak {
  x: number;
  y: number;
  life: number;
  life0: number;
  s: PixiNS.Sprite;
}

export async function makeGame(init: GameInit): Promise<GameApi> {
  const { host, reduced, onEvent } = init;
  const budget = deviceBudget();

  const PIXI = (await import("pixi.js")) as typeof PixiNS;
  await import("pixi.js/unsafe-eval");
  const filters = (await import("pixi-filters")) as unknown as { AdvancedBloomFilter: new (o: Record<string, unknown>) => PixiNS.Filter };

  const app = new PIXI.Application();
  await app.init({ resizeTo: host, background: 0x05060e, antialias: false, resolution: Math.min(window.devicePixelRatio || 1, budget.resolution), autoDensity: true, preference: "webgl" });
  host.appendChild(app.canvas);

  const boltTex = glowTexture(PIXI, 90, "142,240,255", 0.5);
  const sparkTex = glowTexture(PIXI, 24, "190,246,255", 0.5);
  const streakTex = glowTexture(PIXI, 22, "150,220,255", 0.2);

  // layers
  const world = new PIXI.Container(); // shaken
  const rails = new PIXI.Graphics();
  const streakLayer = new PIXI.Container();
  const spikeLayer = new PIXI.Container();
  const lightFx = new PIXI.Container(); // bloom
  world.addChild(rails, streakLayer, spikeLayer, lightFx);
  app.stage.addChild(world);
  if (budget.bloom) lightFx.filters = [new filters.AdvancedBloomFilter({ threshold: 0.2, bloomScale: 1.4, blur: 9, quality: budget.tier === "high" ? 5 : 4 })];

  const flash = new PIXI.Graphics();
  flash.alpha = 0;
  app.stage.addChild(flash);

  // the bolt + a soft aura
  const aura = new PIXI.Sprite(boltTex);
  aura.anchor.set(0.5);
  aura.scale.set(1.6);
  const bolt = new PIXI.Sprite(boltTex);
  bolt.anchor.set(0.5);
  bolt.scale.set(0.7);
  // a vertical motion-streak drawn when flipping
  const flipStreak = new PIXI.Graphics();
  lightFx.addChild(aura, flipStreak, bolt);

  // ---- geometry ----
  let VW = 800;
  let VH = 450;
  let TOP = 150;
  let BOT = 300;
  let BOLT_X = 200;
  const railY = () => [TOP, BOT];
  function layout() {
    VW = app.renderer.width / (app.renderer.resolution || 1);
    VH = app.renderer.height / (app.renderer.resolution || 1);
    TOP = VH * 0.3;
    BOT = VH * 0.7;
    BOLT_X = Math.max(90, VW * 0.22);
    drawRails();
  }
  function drawRails() {
    rails.clear();
    // two faint guide rails the bolt rides
    for (const y of [TOP, BOT]) rails.moveTo(0, y).lineTo(VW, y).stroke({ width: 1.5, color: 0x1b2740, alpha: 0.9 });
  }
  app.renderer.on("resize", layout);

  // ---- state ----
  let running = false;
  let over = false;
  let rail: 0 | 1 = 1; // start on bottom
  let boltY = BOT;
  let flipFrom = BOT;
  let flipT = 1; // 0..1 progress of the current flip (1 = settled)
  let sinceFlip = 99; // seconds since last flip (for clutch)
  let speed = 360; // px/s the world rushes
  let distance = 0;
  let score = 0;
  let combo = 0;
  let spawnAcc = 0;
  let lastRail: 0 | 1 = 1;
  let shake = 0;
  let flashA = 0;
  let hitStop = 0;
  let streakAcc = 0;
  let hudAcc = 0;
  let dingCd = 0;

  const spikes: Spike[] = [];
  const spikePool: Spike[] = [];
  const sparks: Spark[] = [];
  const streaks: Streak[] = [];
  const streakPool: Streak[] = [];

  function spawnSpike() {
    // mostly alternate so you must flip; sometimes repeat the same rail so you must hold or double-back
    const r: 0 | 1 = Math.random() < 0.62 ? ((1 - lastRail) as 0 | 1) : lastRail;
    lastRail = r;
    const s = spikePool.pop() ?? { x: 0, w: 0, rail: 0, resolved: false, g: new PIXI.Graphics() };
    s.x = VW + 40;
    s.w = 34 + Math.random() * 20;
    s.rail = r;
    s.resolved = false;
    if (!s.g.parent) spikeLayer.addChild(s.g);
    s.g.visible = true;
    const y = railY()[r];
    const reach = (BOT - TOP) * 0.5; // juts halfway across the corridor
    const dir = r === 0 ? 1 : -1; // top spikes point down, bottom spikes point up
    s.g.clear();
    s.g.moveTo(-s.w / 2, y).lineTo(s.w / 2, y).lineTo(0, y + dir * reach).closePath().fill({ color: 0x0c1022, alpha: 1 });
    s.g.moveTo(-s.w / 2, y).lineTo(0, y + dir * reach).lineTo(s.w / 2, y).stroke({ width: 2, color: 0x273250, alpha: 0.9 });
    s.g.position.x = s.x;
    spikes.push(s);
  }

  function addSpark(x: number, y: number, n: number, spread = 240) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp: Spark = { x, y, vx: Math.cos(a) * spread * (0.4 + Math.random()), vy: Math.sin(a) * spread * (0.4 + Math.random()) - 40, life: 0.35 + Math.random() * 0.3, life0: 0.6, s: new PIXI.Sprite(sparkTex) };
      sp.s.anchor.set(0.5);
      sp.s.scale.set(0.5 + Math.random() * 0.4);
      lightFx.addChild(sp.s);
      sparks.push(sp);
    }
  }
  function spawnStreak() {
    const st = streakPool.pop() ?? { x: 0, y: 0, life: 0, life0: 0, s: new PIXI.Sprite(streakTex) };
    st.s.anchor.set(0.5);
    st.x = VW + 20;
    st.y = TOP + Math.random() * (BOT - TOP);
    st.life = st.life0 = 0.5;
    if (!st.s.parent) streakLayer.addChild(st.s);
    st.s.visible = true;
    streaks.push(st);
  }

  function flip() {
    if (!running || over || flipT < 0.35) return; // can't flip mid-snap (keeps it readable)
    rail = (1 - rail) as 0 | 1;
    flipFrom = boltY;
    flipT = 0;
    sinceFlip = 0;
    addSpark(BOLT_X, boltY, reduced ? 3 : 7, 180);
    if (dingCd <= 0) {
      sfx.ding(Math.min(10, combo));
      dingCd = 0.04;
    }
  }

  function endRun() {
    if (over) return;
    over = true;
    running = false;
    app.ticker.stop();
    onEvent({ t: "over", distance: Math.round(distance), score: Math.round(score) });
  }

  function step(dt: number) {
    if (!running) return;
    if (hitStop > 0) {
      hitStop -= dt;
      // keep the flash easing while frozen
      flashA *= Math.exp(-dt / 0.14);
      flash.clear().rect(0, 0, VW, VH).fill({ color: 0xff5a6a, alpha: reduced ? 0 : flashA });
      return;
    }

    dingCd -= dt;
    sinceFlip += dt;
    distance += (speed * dt) / 40;
    speed += 7 * dt; // relentless ramp
    const target = railY()[rail];

    // snap the bolt to its rail with a fast ease
    if (flipT < 1) {
      flipT = clamp(flipT + dt / 0.09, 0, 1);
      const e = 1 - Math.pow(1 - flipT, 3);
      boltY = flipFrom + (target - flipFrom) * e;
    } else {
      boltY = target;
    }

    // spawn: interval shrinks as speed climbs, but never below a reaction floor
    spawnAcc += dt;
    const interval = clamp(520 / speed, 0.34, 0.9);
    if (spawnAcc >= interval) {
      spawnAcc = 0;
      spawnSpike();
    }

    // speed-lines rushing left
    if (!reduced && budget.particles > 0) {
      streakAcc += dt;
      const rate = (10 + speed * 0.05) * budget.particles;
      const iv = 1 / rate;
      let guard = 0;
      while (streakAcc >= iv && streaks.length < 60 * budget.particles && guard++ < 6) {
        streakAcc -= iv;
        spawnStreak();
      }
      if (streakAcc > 0.25) streakAcc = 0;
    }

    // move + resolve spikes
    const R = 16;
    for (let i = spikes.length - 1; i >= 0; i--) {
      const s = spikes[i];
      s.x -= speed * dt;
      s.g.position.x = s.x;
      const overlap = s.x - s.w / 2 < BOLT_X + R && s.x + s.w / 2 > BOLT_X - R;
      if (!s.resolved && overlap && rail === s.rail && flipT > 0.5) {
        // hit — instant death
        shake = 26;
        flashA = 0.7;
        hitStop = reduced ? 0 : 0.09;
        addSpark(BOLT_X, boltY, reduced ? 6 : 16, 420);
        sfx.strike();
        endRun();
        return;
      }
      if (!s.resolved && s.x + s.w / 2 < BOLT_X - R) {
        // survived this one
        s.resolved = true;
        combo++;
        const clutch = sinceFlip < 0.17; // flipped at the last hair
        score += 10 + combo * 2 + (clutch ? 20 : 0);
        if (clutch) {
          shake = Math.max(shake, reduced ? 0 : 7);
          flashA = Math.max(flashA, 0.18);
          addSpark(BOLT_X, railY()[s.rail], reduced ? 3 : 8, 300);
          if (dingCd <= 0) {
            sfx.flare();
            dingCd = 0.06;
          }
        }
        onEvent({ t: "pass", combo, clutch });
      }
      if (s.x + s.w / 2 < -40) {
        s.g.visible = false;
        spikes.splice(i, 1);
        spikePool.push(s);
      }
    }

    // sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.life -= dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 420 * dt;
      sp.s.position.set(sp.x, sp.y);
      sp.s.alpha = clamp(sp.life / sp.life0, 0, 1);
      if (sp.life <= 0) {
        lightFx.removeChild(sp.s);
        sp.s.destroy();
        sparks.splice(i, 1);
      }
    }
    // streaks
    for (let i = streaks.length - 1; i >= 0; i--) {
      const st = streaks[i];
      st.life -= dt;
      st.x -= speed * (1.4 + 0.4) * dt;
      st.s.position.set(st.x, st.y);
      st.s.scale.set(1.6 + speed * 0.004, 0.4);
      st.s.alpha = clamp(st.life / st.life0, 0, 1) * 0.5;
      if (st.life <= 0 || st.x < -40) {
        st.s.visible = false;
        streaks.splice(i, 1);
        streakPool.push(st);
      }
    }

    // ---- draw the bolt ----
    const pulse = 1 + Math.sin(distance * 0.5) * 0.05 + Math.min(0.5, combo * 0.01);
    bolt.position.set(BOLT_X, boltY);
    aura.position.set(BOLT_X, boltY);
    bolt.scale.set(0.7 * pulse);
    aura.scale.set((1.5 + Math.min(0.8, combo * 0.015)) * pulse);
    // flip motion-streak: a vertical smear while snapping
    flipStreak.clear();
    if (flipT < 1) {
      flipStreak.moveTo(BOLT_X, flipFrom).lineTo(BOLT_X, boltY).stroke({ width: 10 * (1 - flipT) + 3, color: ACCENT, alpha: 0.5 * (1 - flipT), cap: "round" });
    }

    // crash flash eases
    flashA *= Math.exp(-dt / 0.16);
    flash.clear().rect(0, 0, VW, VH).fill({ color: 0xff5a6a, alpha: reduced ? 0 : flashA });

    // shake
    if (shake > 0.1) {
      shake *= Math.exp(-dt / 0.1);
      world.position.set((Math.random() - 0.5) * shake * (reduced ? 0 : 1), (Math.random() - 0.5) * shake * (reduced ? 0 : 1));
    } else {
      world.position.set(0, 0);
    }

    hudAcc += dt;
    if (hudAcc >= 0.08) {
      hudAcc = 0;
      onEvent({ t: "hud", distance: Math.round(distance), combo, score: Math.round(score), speed: Math.round(speed) });
    }
  }

  app.ticker.add((tk: PixiNS.Ticker) => step(Math.min(0.05, tk.deltaMS / 1000)));
  app.ticker.stop();

  const api: GameApi = {
    async start() {
      if (running) return;
      layout();
      over = false;
      for (const s of spikes) {
        s.g.visible = false;
        spikePool.push(s);
      }
      spikes.length = 0;
      for (const sp of sparks) sp.s.destroy();
      sparks.length = 0;
      for (const st of streaks) st.s.visible = false;
      streaks.length = 0;
      rail = 1;
      lastRail = 1;
      boltY = flipFrom = BOT;
      flipT = 1;
      sinceFlip = 99;
      speed = 360;
      distance = 0;
      score = 0;
      combo = 0;
      spawnAcc = 0;
      shake = 0;
      flashA = 0;
      hitStop = 0;
      streakAcc = 0;
      flash.alpha = 0;
      world.position.set(0, 0);
      running = true;
      app.ticker.start();
    },
    flip,
    setMuted(m: boolean) {
      sfx.setMuted(m);
    },
    destroy() {
      running = false;
      app.renderer.off("resize", layout);
      app.destroy(true, { children: true });
    },
  };
  return api;
}
