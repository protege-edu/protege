// Dash: a fast burst with i-frames, a cooldown ring, after-images, and the CHAIN hook —
// passing through a shadow during i-frames refunds part of the cooldown so dash becomes offensive.

import { DASH } from "./config";
import type { GameState } from "./state";
import { addShake, camPunch } from "./juice";
import * as sfx from "@/components/codex/sound";

export function dashCooldown(g: GameState): number {
  const lvl = g.upg.dash;
  const cd = DASH.cooldown * (lvl >= 1 ? 0.75 : 1);
  return cd;
}

export function tryDash(g: GameState) {
  if (!g.input.dashQueued) return;
  g.input.dashQueued = false;
  if (g.dashTime > 0 || g.dashCd > 0) return;

  // direction: move input, else aim, else facing
  let dx = g.input.moveX;
  let dy = g.input.moveY;
  if (dx === 0 && dy === 0) {
    if (g.input.aiming) {
      dx = g.input.aimX;
      dy = g.input.aimY;
    } else {
      dx = Math.cos(g.facing);
      dy = Math.sin(g.facing);
    }
  }
  const m = Math.hypot(dx, dy) || 1;
  g.dashDirX = dx / m;
  g.dashDirY = dy / m;
  g.dashTime = DASH.duration;
  g.dashCd = dashCooldown(g);
  g.dashHitThisDash.clear();
  g.invuln = Math.max(g.invuln, DASH.iFrames + (g.upg.dash >= 2 ? 0.08 : 0));

  spawnGhost(g, 0.75);
  spawnGhost(g, 0.55);
  spawnGhost(g, 0.4);
  sfx.flare();
  addShake(g, 3);
  // kick the camera against the dash so the launch has a recoil snap
  camPunch(g, -g.dashDirX * 7, -g.dashDirY * 7);
}

export function stepDash(g: GameState, dt: number) {
  if (g.dashCd > 0) g.dashCd = Math.max(0, g.dashCd - dt);

  if (g.dashTime > 0) {
    const speed = DASH.distance / DASH.duration;
    // hard ease-out: velocity tapers as the dash ends
    const t = 1 - g.dashTime / DASH.duration;
    const ease = 1 - t * t; // fast start, slow end
    g.gvx = g.dashDirX * speed * (0.5 + ease);
    g.gvy = g.dashDirY * speed * (0.5 + ease);
    g.dashTime -= dt;
    // a dense after-image trail so the dash reads as a streak of light, not a teleport
    if (!g.reduced) spawnGhost(g, 0.45);
    if (g.dashTime <= 0) {
      // coast out: keep a bit of momentum
      g.gvx *= 0.4;
      g.gvy *= 0.4;
    }
  }

  // cooldown ring under Gloam
  if (g.dashRing) {
    const cd = dashCooldown(g);
    const frac = cd > 0 ? 1 - g.dashCd / cd : 1;
    g.dashRing.clear();
    if (frac < 1) {
      g.dashRing.arc(0, 0, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac).stroke({ color: 0x7fa8d8, width: 3, alpha: 0.6 });
    } else {
      g.dashRing.circle(0, 0, 30).stroke({ color: 0xffd27a, width: 2, alpha: 0.35 });
    }
  }
}

/** called by collision when a dash passes through a shadow during i-frames */
export function dashChainRefund(g: GameState, enemyIndex: number, x: number, y: number) {
  if (g.dashTime <= 0 && g.invuln <= 0) return;
  if (g.dashHitThisDash.has(enemyIndex)) return;
  g.dashHitThisDash.add(enemyIndex);
  const cd = dashCooldown(g);
  g.dashCd = Math.max(DASH.minBetween - (cd - g.dashCd), g.dashCd - cd * DASH.refundFrac);
  g.dashCd = Math.max(0, g.dashCd);
  spawnSpark(g, x, y);
  sfx.ding(g.dashHitThisDash.size + 2);
}

function spawnGhost(g: GameState, alpha = 0.6) {
  if (g.reduced || !g.gloamBody) return;
  const s = new g.PIXI.Sprite(g.tex.gloam);
  s.anchor.set(0.5);
  s.position.set(g.gx, g.gy);
  s.scale.set(0.72);
  s.alpha = alpha;
  s.tint = 0x9fc0f0;
  s.blendMode = "add"; // glows so bloom catches the streak
  g.layers.lightFx.addChild(s);
  const start = performance.now();
  const tick = () => {
    const e = (performance.now() - start) / 160;
    if (e >= 1) {
      s.destroy();
      g.app.ticker.remove(tick);
      return;
    }
    s.alpha = alpha * (1 - e) * (1 - e); // quadratic fade: a crisp streak, not a smear
    s.scale.set(0.72 - e * 0.25);
  };
  g.app.ticker.add(tick);
}

function spawnSpark(g: GameState, x: number, y: number) {
  const s = new g.PIXI.Sprite(g.tex.spark);
  s.anchor.set(0.5);
  s.position.set(x, y);
  s.scale.set(1.2);
  g.layers.lightFx.addChild(s);
  const start = performance.now();
  const tick = () => {
    const e = (performance.now() - start) / 200;
    if (e >= 1) {
      s.destroy();
      g.app.ticker.remove(tick);
      return;
    }
    s.alpha = 1 - e;
    s.scale.set(1.2 + e * 1.5);
  };
  g.app.ticker.add(tick);
}
