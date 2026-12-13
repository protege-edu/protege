// EMBERFALL — the game built on the memory moat. The ideas you taught Gloam orbit it as embers; the Forgetting
// (dark wisps) pours down from the night, trying to reach Gloam. Aim and fling an ember to ignite a wisp before it
// lands. Each ember is an idea YOU taught — so your "arsenal" is literally your learning, and the dark you hold back
// is Gloam forgetting. Survive the rising tide; it never stops climbing. GPU via Pixi + bloom, scaled by device.
//
// This is the un-clonable part: the deck is what THIS student taught, and every ignite names the idea back.

import type * as PixiNS from "pixi.js";
import { deviceBudget } from "@/lib/perf/device";
import { glowTexture, ringTexture } from "../engine/textures";
import * as sfx from "@/components/codex/sound";

export interface DeckIdea {
  concept: string;
  seed: number;
}

export type HudEvent =
  | { t: "hud"; score: number; light: number; combo: number }
  | { t: "ignite"; idea: string; combo: number }
  | { t: "hurt"; light: number }
  | { t: "over"; score: number; cleared: number };

export interface GameInit {
  host: HTMLElement;
  reduced: boolean;
  deck: DeckIdea[];
  best?: number;
  onEvent: (e: HudEvent) => void;
}

export interface GameApi {
  start(): Promise<void>;
  setMuted(m: boolean): void;
  destroy(): void;
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const START_LIGHT = 3;

/** a warm, idea-specific colour from the keepsake seed — so each taught idea is its own ember */
function emberColor(seed: number): { rgb: string; hex: number } {
  const hue = (seed % 360) / 360;
  // keep it warm-ish and bright (gold → rose → teal spread, never muddy)
  const h = hue * 6;
  const i = Math.floor(h) % 6;
  const f = h - Math.floor(h);
  const s = 0.62;
  const v = 1;
  const p = v * (1 - s);
  const q = v * (1 - s * f);
  const t = v * (1 - s * (1 - f));
  let r = 0, g = 0, b = 0;
  if (i === 0) [r, g, b] = [v, t, p];
  else if (i === 1) [r, g, b] = [q, v, p];
  else if (i === 2) [r, g, b] = [p, v, t];
  else if (i === 3) [r, g, b] = [p, q, v];
  else if (i === 4) [r, g, b] = [t, p, v];
  else [r, g, b] = [v, p, q];
  const R = Math.round(r * 255), G = Math.round(g * 255), B = Math.round(b * 255);
  return { rgb: `${R},${G},${B}`, hex: (R << 16) | (G << 8) | B };
}

interface Ember {
  idea: DeckIdea;
  hex: number;
  angle: number; // orbit angle
  state: "orbit" | "fly" | "cool";
  x: number;
  y: number;
  vx: number;
  vy: number;
  cd: number; // cooldown while "cool"
  sprite: PixiNS.Sprite;
}
interface Wisp {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dead: boolean;
  sprite: PixiNS.Sprite;
}
interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  life0: number;
  sprite: PixiNS.Sprite;
}

export function makeGame(init: GameInit): GameApi {
  let app: PixiNS.Application | null = null;
  let destroyed = false;
  let muted = false;
  let raf = 0;
  let onPointerMove: ((e: PointerEvent) => void) | null = null;
  let onPointerDown: ((e: PointerEvent) => void) | null = null;
  let onResize: (() => void) | null = null;

  async function start() {
    const PIXI = await import("pixi.js");
    await import("pixi.js/unsafe-eval");
    const { AdvancedBloomFilter } = await import("pixi-filters");
    if (destroyed) return;

    const budget = deviceBudget();
    app = new PIXI.Application();
    await app.init({
      resizeTo: init.host,
      background: 0x070611,
      antialias: false,
      resolution: Math.min(window.devicePixelRatio || 1, budget.resolution),
      autoDensity: true,
      preference: "webgl",
      powerPreference: "high-performance",
    });
    if (destroyed) {
      app.destroy(true, { children: true });
      return;
    }
    init.host.appendChild(app.canvas);
    app.canvas.style.position = "absolute";
    app.canvas.style.inset = "0";
    app.canvas.style.touchAction = "none";

    let W = app.screen.width;
    let H = app.screen.height;

    // ---- layers ----
    const bg = new PIXI.Container();
    const world = new PIXI.Container();
    const glow = new PIXI.Container();
    glow.filters = budget.bloom ? [new AdvancedBloomFilter({ threshold: 0.3, bloomScale: 1.1, blur: 6, quality: budget.tier === "high" ? 5 : 4 }) as unknown as PixiNS.Filter] : [];
    app.stage.addChild(bg, world, glow);

    // valley parallax backdrop
    const layers: PixiNS.Sprite[] = [];
    for (let i = 0; i < Math.min(budget.parallax, 3); i++) {
      const tex = await PIXI.Assets.load(`/art/senior/valley-${i}-dark.webp`).catch(() => null);
      if (destroyed) return;
      if (tex) {
        const s = new PIXI.Sprite(tex);
        s.anchor.set(0.5);
        s.alpha = 0.55 - i * 0.08;
        bg.addChild(s);
        layers.push(s);
      }
    }
    const fitBg = () => {
      for (const s of layers) {
        const sc = Math.max(W / s.texture.width, H / s.texture.height) * 1.05;
        s.scale.set(sc);
        s.position.set(W / 2, H * 0.62);
      }
    };
    fitBg();

    // ---- textures ----
    const emberTex = glowTexture(PIXI, 48, "255,255,255", 0.25);
    // the Forgetting reads as a cold, sickly glow with a dark heart — bright enough to see falling on the night valley
    const wispTex = glowTexture(PIXI, 60, "180,150,235", 0.55);
    const wispCoreTex = glowTexture(PIXI, 26, "20,8,34", 0.6);
    const bitTex = glowTexture(PIXI, 24, "255,255,255", 0.2);
    const ringTex = ringTexture(PIXI, 96, "255,240,200");

    // ---- Gloam (the thing you protect) ----
    const gloam = new PIXI.Container();
    const gBody = new PIXI.Sprite(emberTex);
    gBody.anchor.set(0.5);
    gBody.tint = 0xf4b740;
    gBody.scale.set(2.2);
    const gCore = new PIXI.Sprite(emberTex);
    gCore.anchor.set(0.5);
    gCore.tint = 0xfff0c2;
    gCore.scale.set(1.1);
    const aura = new PIXI.Sprite(ringTex);
    aura.anchor.set(0.5);
    aura.tint = 0xf4b740;
    aura.alpha = 0.18;
    const gFace = new PIXI.Graphics(); // eyes, drawn each frame so Gloam reads as a creature, not a disc
    gloam.addChild(aura, gBody, gCore, gFace);
    glow.addChild(gloam);
    let gx = W / 2;
    let gy = H * 0.8;

    // the guard line + aim feedback (so you can see where you'll throw — twin-stick games need this)
    const guard = new PIXI.Graphics();
    const aimLine = new PIXI.Graphics();
    const reticle = new PIXI.Graphics();
    world.addChild(guard, aimLine, reticle);

    // ---- deck → embers orbiting Gloam ----
    const deck: DeckIdea[] = init.deck.length ? init.deck : [
      { concept: "a first spark", seed: 7 },
      { concept: "the shape of eight", seed: 44 },
      { concept: "why the sky holds", seed: 131 },
    ];
    const embers: Ember[] = deck.slice(0, 10).map((idea, i) => {
      const { rgb, hex } = emberColor(idea.seed);
      void rgb;
      const sprite = new PIXI.Sprite(emberTex);
      sprite.anchor.set(0.5);
      sprite.tint = hex;
      sprite.scale.set(0.8);
      glow.addChild(sprite);
      return { idea, hex, angle: (i / Math.min(deck.length, 10)) * Math.PI * 2, state: "orbit" as const, x: gx, y: gy, vx: 0, vy: 0, cd: 0, sprite };
    });

    const wisps: Wisp[] = [];
    const bits: Bit[] = [];
    const rings: { x: number; y: number; life: number; life0: number; sprite: PixiNS.Sprite }[] = [];
    const wispPool: PixiNS.Sprite[] = [];
    const bitPool: PixiNS.Sprite[] = [];
    const ringPool: PixiNS.Sprite[] = [];
    const getWispSprite = () => {
      let s = wispPool.pop();
      if (!s) {
        s = new PIXI.Sprite(wispTex);
        s.anchor.set(0.5);
        const core = new PIXI.Sprite(wispCoreTex); // a dark heart below the bloom threshold, so it stays shadow
        core.anchor.set(0.5);
        s.addChild(core);
      }
      s.visible = true;
      glow.addChild(s);
      return s;
    };

    // ---- state ----
    let aimX = W / 2;
    let aimY = H / 2;
    let light = START_LIGHT;
    let score = 0;
    let cleared = 0;
    let combo = 0;
    let comboTimer = 0;
    let time = 0;
    let spawnTimer = 1.2;
    let surgeTimer = 6;
    let shake = 0;
    let hitStop = 0;
    let slowmo = 0;
    let flash = 0;
    let hurtFlash = 0;
    let goldFlash = 0;
    let over = false;
    let running = false;

    const flash1 = new PIXI.Graphics();
    app.stage.addChild(flash1);

    const spawnBits = (x: number, y: number, hex: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const s = bitPool.pop() ?? new PIXI.Sprite(bitTex);
        s.anchor.set(0.5);
        s.tint = hex;
        s.visible = true;
        glow.addChild(s);
        const a = Math.random() * Math.PI * 2;
        const sp = 120 + Math.random() * 260;
        bits.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5 + Math.random() * 0.4, life0: 0.9, sprite: s });
      }
    };

    const spawnRing = (x: number, y: number, hex: number) => {
      const ring = ringPool.pop() ?? new PIXI.Sprite(ringTex);
      ring.anchor.set(0.5);
      ring.tint = hex;
      ring.visible = true;
      ring.position.set(x, y);
      glow.addChild(ring);
      rings.push({ x, y, life: 0.42, life0: 0.42, sprite: ring });
    };

    // THE HOOK: igniting one idea detonates the ones around it, which detonate theirs — a cascade of light. A deep
    // chain = a huge combo + the screen blooming gold. This is what turns "fine" into "one more run". Bounded depth
    // so it can never run away, and the louder the chain the harder the shake + the higher the ding.
    const ignite = (w: Wisp, hex: number, idea: string, depth = 0) => {
      if (w.dead) return;
      w.dead = true;
      combo += 1;
      comboTimer = 1.9;
      cleared += 1;
      score += 25 + combo * 3;
      spawnBits(w.x, w.y, hex, init.reduced ? 6 : 12 + Math.min(depth, 6) * 2);
      spawnRing(w.x, w.y, hex);
      if (!init.reduced) {
        shake = Math.max(shake, 4 + Math.min(depth, 6) * 1.6);
        hitStop = Math.max(hitStop, 0.03);
        // a deep cascade becomes an EVENT: time slows and the screen blooms gold, once, as it crosses the threshold
        if (depth === 3) {
          slowmo = Math.max(slowmo, 0.33);
          goldFlash = Math.max(goldFlash, 0.55);
          sfx.flare();
        }
      }
      sfx.ding(Math.min(combo, 12));
      if (depth === 0) init.onEvent({ t: "ignite", idea, combo });
      // chain to nearby wisps (radius grows a touch with depth, so a dense cluster goes up together)
      const r2 = (86 + Math.min(depth, 6) * 7) ** 2;
      if (depth < 7) for (const o of wisps) if (!o.dead && (w.x - o.x) ** 2 + (w.y - o.y) ** 2 < r2) ignite(o, hex, idea, depth + 1);
    };

    const spawnWisp = (x: number) => {
      const fall = 70 + time * 2.4;
      const s = getWispSprite();
      s.tint = 0xb49ad8;
      s.scale.set(0.9 + Math.random() * 0.5);
      wisps.push({ x: clamp(x, 30, W - 30), y: -30 - Math.random() * 50, vx: (Math.random() - 0.5) * 40, vy: fall * (0.8 + Math.random() * 0.5), dead: false, sprite: s });
    };

    const emit = () => init.onEvent({ t: "hud", score: Math.floor(score), light, combo });
    emit();

    // launch the nearest ready ember toward the aim point
    const fling = () => {
      if (over || !running) return;
      let best: Ember | null = null;
      let bestD = Infinity;
      for (const e of embers) {
        if (e.state !== "orbit") continue;
        const d = (e.x - aimX) ** 2 + (e.y - aimY) ** 2;
        if (d < bestD) { bestD = d; best = e; }
      }
      if (!best) { sfx.miss(); return; }
      const dx = aimX - best.x;
      const dy = aimY - best.y;
      const len = Math.hypot(dx, dy) || 1;
      const speed = 760;
      best.state = "fly";
      best.vx = (dx / len) * speed;
      best.vy = (dy / len) * speed;
      sfx.strike();
    };

    const hurt = () => {
      light -= 1;
      flash = 0.5;
      hurtFlash = 1;
      shake = Math.max(shake, 10);
      sfx.miss();
      init.onEvent({ t: "hurt", light });
      if (light <= 0) end();
    };

    const end = () => {
      if (over) return;
      over = true;
      running = false;
      sfx.flare();
      if (!init.reduced) hitStop = 0.4;
      init.onEvent({ t: "over", score: Math.floor(score), cleared });
    };

    const step = (dt: number) => {
      if (running && !over) {
        time += dt;
        score += dt * 10 + combo * dt * 2;
        // difficulty ramps forever
        const rate = clamp(1.3 - time * 0.012, 0.32, 1.3);
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnTimer = rate;
          spawnWisp(40 + Math.random() * (W - 80));
        }
        // SURGES: every so often the Forgetting pours in a tight CLUSTER — dense enough to chain through in one
        // throw. The rhythm (calm → surge → calm) is the crescendo, and surges come faster + bigger as the run grows.
        surgeTimer -= dt;
        if (surgeTimer <= 0) {
          surgeTimer = clamp(11 - time * 0.06, 4.5, 11);
          const cx = 90 + Math.random() * (W - 180);
          const n = Math.min(3 + Math.floor(Math.random() * 3) + Math.floor(time / 28), 9);
          for (let i = 0; i < n; i++) spawnWisp(cx + (Math.random() - 0.5) * 140);
        }
        comboTimer -= dt;
        if (comboTimer <= 0) combo = 0;
      }

      // embers
      for (const e of embers) {
        if (e.state === "orbit") {
          e.angle += dt * 0.9;
          const r = 56;
          e.x = gx + Math.cos(e.angle) * r;
          e.y = gy + Math.sin(e.angle) * r * 0.7;
        } else if (e.state === "fly") {
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          let hit = false;
          for (const w of wisps) {
            if (w.dead) continue;
            if ((e.x - w.x) ** 2 + (e.y - w.y) ** 2 < 34 * 34) {
              ignite(w, e.hex, e.idea.concept); // detonates this wisp and cascades to its neighbours
              hit = true;
              break;
            }
          }
          // spent once it ignites a wisp or leaves the dream — then it cools and drifts home
          if (hit || e.x < -50 || e.x > W + 50 || e.y < -50 || e.y > H + 50) {
            e.state = "cool";
            e.cd = 0.45;
          }
        } else {
          e.cd -= dt;
          // fly back to orbit
          const r = 56;
          const tx = gx + Math.cos(e.angle) * r;
          const ty = gy + Math.sin(e.angle) * r * 0.7;
          e.x += (tx - e.x) * Math.min(1, dt * 8);
          e.y += (ty - e.y) * Math.min(1, dt * 8);
          if (e.cd <= 0) e.state = "orbit";
        }
        e.sprite.position.set(e.x, e.y);
        e.sprite.scale.set(e.state === "fly" ? 1.1 : 0.8);
        e.sprite.alpha = e.state === "cool" ? 0.4 + (0.5 - e.cd) : 1;
      }

      // wisps
      for (const w of wisps) {
        if (w.dead) continue;
        if (running && !over && hitStop <= 0) {
          // drift toward Gloam
          w.vx += (gx - w.x) * dt * 0.6;
          w.x += w.vx * dt;
          w.y += w.vy * dt;
        }
        w.sprite.position.set(w.x, w.y);
        const pulse = 0.9 + Math.sin((time + w.x) * 4) * 0.08;
        w.sprite.scale.set((w.sprite.scale.x || 1));
        w.sprite.alpha = 0.9 * pulse;
        if (w.y >= gy - 20) { w.dead = true; if (running && !over) hurt(); }
      }
      // retire dead wisps
      for (let i = wisps.length - 1; i >= 0; i--) {
        if (wisps[i].dead) {
          const s = wisps[i].sprite;
          s.visible = false;
          wispPool.push(s);
          wisps.splice(i, 1);
        }
      }

      // bits
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i];
        b.life -= dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vy += 220 * dt;
        b.sprite.position.set(b.x, b.y);
        b.sprite.alpha = clamp(b.life / b.life0, 0, 1);
        b.sprite.scale.set(0.3 + b.life * 0.5);
        if (b.life <= 0) {
          b.sprite.visible = false;
          bitPool.push(b.sprite);
          bits.splice(i, 1);
        }
      }

      // ignite shockwave rings
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.life -= dt;
        const tt = 1 - r.life / r.life0;
        r.sprite.scale.set(0.3 + tt * 1.7);
        r.sprite.alpha = clamp(r.life / r.life0, 0, 1) * 0.85;
        if (r.life <= 0) {
          r.sprite.visible = false;
          ringPool.push(r.sprite);
          rings.splice(i, 1);
        }
      }

      // Gloam — position it (it lives in a container), pulse it, draw its eyes, breathe its aura
      gloam.position.set(gx, gy);
      const beat = 0.95 + Math.sin(time * 3) * 0.05 + combo * 0.02;
      gBody.scale.set(2.2 * beat);
      gCore.scale.set(1.1 * (1 + Math.sin(time * 6) * 0.08));
      gBody.tint = light <= 1 ? 0xe0603a : 0xf4b740;
      hurtFlash = Math.max(0, hurtFlash - dt * 2.5);
      aura.scale.set(1.3 + Math.sin(time * 2) * 0.08 + hurtFlash * 0.7);
      aura.alpha = 0.16 + hurtFlash * 0.5;
      aura.tint = hurtFlash > 0.2 ? 0xc41028 : 0xf4b740;
      gFace.clear();
      const eh = Math.sin(time * 0.7) > 0.96 ? 1 : 6; // a slow blink
      gFace.ellipse(-11, -5, 3.5, eh).ellipse(11, -5, 3.5, eh).fill({ color: 0x1c130a });

      // guard line
      guard.clear();
      guard.rect(0, gy - 20, W, 2).fill({ color: light <= 1 ? 0xc41028 : 0x3a2f1a, alpha: 0.5 });

      // juice
      if (shake > 0) shake = Math.max(0, shake - dt * 60);
      if (flash > 0) flash = Math.max(0, flash - dt * 2.2);
      if (goldFlash > 0) goldFlash = Math.max(0, goldFlash - dt * 2.2);
      const sx = (Math.random() - 0.5) * shake;
      const sy = (Math.random() - 0.5) * shake;
      world.position.set(sx, sy);
      glow.position.set(sx, sy);
      flash1.clear();
      if (flash > 0.01) flash1.rect(0, 0, W, H).fill({ color: 0xc41028, alpha: flash * 0.4 });
      if (goldFlash > 0.01) flash1.rect(0, 0, W, H).fill({ color: 0xffe6a8, alpha: goldFlash * 0.28 });

      // aim feedback: a reticle at the pointer + a faint line from the ember that would launch
      reticle.clear();
      reticle.circle(aimX, aimY, 11).stroke({ color: 0xffe6a8, width: 2, alpha: 0.6 });
      reticle.circle(aimX, aimY, 2.5).fill({ color: 0xffe6a8, alpha: 0.9 });
      aimLine.clear();
      if (running && !over) {
        let nx = gx, ny = gy, bd = Infinity;
        for (const e of embers) {
          if (e.state !== "orbit") continue;
          const d = (e.x - aimX) ** 2 + (e.y - aimY) ** 2;
          if (d < bd) { bd = d; nx = e.x; ny = e.y; }
        }
        aimLine.moveTo(nx, ny).lineTo(aimX, aimY).stroke({ color: 0xffe6a8, width: 1.5, alpha: 0.18 });
      }

      emit();
    };

    let last = performance.now();
    const loop = () => {
      if (destroyed || !app) return;
      raf = requestAnimationFrame(loop);
      const now = performance.now();
      let dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (hitStop > 0) {
        hitStop -= dt;
        dt = 0;
      } else if (slowmo > 0) {
        slowmo = Math.max(0, slowmo - dt);
        dt *= 0.4; // bullet-time while a deep chain plays out
      }
      step(dt);
    };

    onResize = () => {
      if (!app) return;
      W = app.screen.width;
      H = app.screen.height;
      gx = W / 2;
      gy = H * 0.8;
      fitBg();
    };
    window.addEventListener("resize", onResize);
    onPointerMove = (e: PointerEvent) => {
      const r = app!.canvas.getBoundingClientRect();
      aimX = e.clientX - r.left;
      aimY = e.clientY - r.top;
    };
    onPointerDown = (e: PointerEvent) => {
      const r = app!.canvas.getBoundingClientRect();
      aimX = e.clientX - r.left;
      aimY = e.clientY - r.top;
      fling();
    };
    app.canvas.addEventListener("pointermove", onPointerMove);
    app.canvas.addEventListener("pointerdown", onPointerDown);

    running = true;
    sfx.setMuted(muted);
    raf = requestAnimationFrame(loop);
  }

  return {
    start,
    setMuted(m: boolean) {
      muted = m;
      sfx.setMuted(m);
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      if (onResize) window.removeEventListener("resize", onResize);
      if (app) {
        if (onPointerMove) app.canvas.removeEventListener("pointermove", onPointerMove);
        if (onPointerDown) app.canvas.removeEventListener("pointerdown", onPointerDown);
        app.destroy(true, { children: true });
        app = null;
      }
    },
  };
}
