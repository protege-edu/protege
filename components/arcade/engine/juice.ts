// Juice: hit-stop (global sim pause), screenshake, slow-mo, white flash, world-dim, camera punch.
// All the "crunch" lives here so the systems just call addShake / hitStop / flash.

import type { GameState } from "./state";

export function hitStop(g: GameState, ms: number) {
  if (g.reduced) {
    g.flash = Math.max(g.flash, 0.25); // reduced-motion: a brief hit-flash instead of a freeze
    return;
  }
  g.hitStop = Math.max(g.hitStop, ms / 1000);
}

export function addShake(g: GameState, amt: number) {
  if (g.reduced) return;
  g.shake = Math.max(g.shake, amt);
}

export function slowmo(g: GameState, seconds: number) {
  if (g.reduced) return;
  g.slowmo = Math.max(g.slowmo, seconds);
}

export function screenFlash(g: GameState, amt: number) {
  g.flash = Math.max(g.flash, amt);
}

export function camPunch(g: GameState, dx: number, dy: number) {
  if (g.reduced) return;
  g.shakeDX += dx;
  g.shakeDY += dy;
}

/** advance all transient juice timers (runs on wall-clock dt, NOT the sim dt, so shake still moves during hit-stop) */
export function stepJuice(g: GameState, wallDt: number) {
  if (g.shake > 0) g.shake = Math.max(0, g.shake - wallDt * 40);
  g.shakeDX *= Math.exp(-wallDt / 0.12);
  g.shakeDY *= Math.exp(-wallDt / 0.12);
  if (g.flash > 0) g.flash = Math.max(0, g.flash - wallDt * 4);
  if (g.dim > 0) g.dim = Math.max(0, g.dim - wallDt * 2.2);
  if (g.hitStop > 0) g.hitStop = Math.max(0, g.hitStop - wallDt);
  if (g.slowmo > 0) g.slowmo = Math.max(0, g.slowmo - wallDt);
}
