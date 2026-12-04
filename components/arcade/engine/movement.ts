// Movement: drive Gloam with weight + snap, bank into turns, squash/stretch by speed, and whip the
// spring-lagged lantern head. Facing follows velocity unless aiming (then it faces the aim/cursor).

import { ARENA, MOVE, PLAYER_RADIUS } from "./config";
import type { GameState } from "./state";

export function stepMovement(g: GameState, dt: number) {
  const { input } = g;

  // dash overrides normal integration (handled in dash.ts); here we handle free movement.
  // "Lumen: speed" upgrade finally does something — +7% top speed per level (was a dead card).
  const maxSpeed = MOVE.maxSpeed * (1 + g.upg.speed * MOVE.speedPerLvl);
  if (g.dashTime <= 0) {
    const tgtVX = input.moveX * maxSpeed;
    const tgtVY = input.moveY * maxSpeed;
    const hasInput = input.moveX !== 0 || input.moveY !== 0;

    if (hasInput) {
      g.gvx = approach(g.gvx, tgtVX, MOVE.accel * dt);
      g.gvy = approach(g.gvy, tgtVY, MOVE.accel * dt);
    } else {
      const sp = Math.hypot(g.gvx, g.gvy);
      if (sp > 0) {
        const dec = Math.min(sp, MOVE.friction * dt);
        g.gvx -= (g.gvx / sp) * dec;
        g.gvy -= (g.gvy / sp) * dec;
      }
    }
  }

  g.gx += g.gvx * dt;
  g.gy += g.gvy * dt;

  // soft edge clamp with a gentle squish handled visually (just clamp pos here)
  g.gx = Math.max(PLAYER_RADIUS, Math.min(ARENA.w - PLAYER_RADIUS, g.gx));
  g.gy = Math.max(PLAYER_RADIUS, Math.min(ARENA.h - PLAYER_RADIUS, g.gy));

  const speed = Math.hypot(g.gvx, g.gvy);

  // facing: aim beats velocity so you can backpedal while firing
  let targetFacing = g.facing;
  if (input.aiming) {
    targetFacing = Math.atan2(input.aimY, input.aimX);
  } else if (speed > 12) {
    targetFacing = Math.atan2(g.gvy, g.gvx);
  }
  g.facing = lerpAngle(g.facing, targetFacing, 1 - Math.exp(-dt / 0.05));

  // bank: how hard we're turning drives the roll
  const turn = speed > 20 ? angleDiff(Math.atan2(g.gvy, g.gvx), g.facing) : 0;
  const bankTarget = clamp(turn * 1.6, -MOVE.bankDeg, MOVE.bankDeg) * (Math.PI / 180);
  g.bank += (bankTarget - g.bank) * (1 - Math.exp(-dt / 0.08));

  // lantern head: a single critically-damped spring following an anchor above Gloam.
  // anchor sits "up" relative to facing so a hard turn whips the light wide.
  const ax = g.gx - Math.cos(g.facing) * 6;
  const ay = g.gy - 34; // up and slightly back
  const k = MOVE.lanternStiff;
  const d = 2 * Math.sqrt(k); // critical damping
  const fxv = (ax - g.lanternX) * k - g.lvx * d;
  const fyv = (ay - g.lanternY) * k - g.lvy * d;
  g.lvx += fxv * dt;
  g.lvy += fyv * dt;
  g.lanternX += g.lvx * dt;
  g.lanternY += g.lvy * dt;

  // apply to sprites (visual only)
  if (g.gloamSprite) {
    g.gloamSprite.position.set(g.gx, g.gy);
    g.gloamSprite.rotation = g.bank;
    const spd01 = Math.min(1, speed / maxSpeed);
    const st = 1 + spd01 * MOVE.squash;
    const sq = 1 - spd01 * MOVE.squash;
    if (g.gloamBody) {
      // stretch along facing by scaling in facing-aligned frame is costly; approximate with x/y
      g.gloamBody.scale.set(Math.abs(Math.cos(g.facing)) > 0.5 ? st : sq, Math.abs(Math.cos(g.facing)) > 0.5 ? sq : st);
    }
  }
  if (g.lantern) {
    g.lantern.position.set(g.lanternX, g.lanternY); // lantern lives in lightFx layer (world coords) so bloom hits it
  }
}

function approach(v: number, target: number, maxDelta: number): number {
  const d = target - v;
  if (Math.abs(d) <= maxDelta) return target;
  return v + Math.sign(d) * maxDelta;
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

function angleDiff(a: number, b: number) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function lerpAngle(a: number, b: number, t: number) {
  return a + angleDiff(b, a) * t;
}
