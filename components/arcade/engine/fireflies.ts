// Fireflies: dropped on a kill, they arc out then vacuum to Gloam as XP + super-charge. Collecting
// enough triggers a level-up (time-freeze + 3 upgrade cards, handled by the shell via an emit event).

import { XP, SUPER } from "./config";
import type { GameState } from "./state";
import { addSuperCharge } from "./weapons";
import * as sfx from "@/components/codex/sound";

export function spawnFireflies(g: GameState, x: number, y: number, n: number) {
  const p = g.pools;
  const count = Math.max(1, Math.round(n * g.budget.particles));
  for (let k = 0; k < count; k++) {
    let slot = -1;
    for (let i = 0; i < p.fcount; i++) {
      if (!p.factive[i]) {
        slot = i;
        break;
      }
    }
    if (slot === -1) return;
    const a = Math.random() * Math.PI * 2;
    const sp = 120 + Math.random() * 180;
    p.factive[slot] = 1;
    p.fvac[slot] = 0;
    p.fx[slot] = x;
    p.fy[slot] = y;
    p.fvx[slot] = Math.cos(a) * sp;
    p.fvy[slot] = Math.sin(a) * sp;
    let s = p.fsprite[slot];
    if (!s) {
      s = new g.PIXI.Sprite(g.tex.firefly);
      s.anchor.set(0.5);
      s.scale.set(0.6);
      p.fsprite[slot] = s;
      g.layers.motes.addChild(s);
    }
    s.visible = true;
    s.alpha = 1;
    s.position.set(x, y);
  }
}

export function stepFireflies(g: GameState, dt: number) {
  const p = g.pools;
  const range = XP.vacuumRange + g.upg.vacuum * 40;
  let pickedThisFrame = 0;
  for (let i = 0; i < p.fcount; i++) {
    if (!p.factive[i]) continue;
    const dx = g.gx - p.fx[i];
    const dy = g.gy - p.fy[i];
    const d = Math.hypot(dx, dy) || 1;

    if (p.fvac[i] || d < range) {
      p.fvac[i] = 1;
      const pull = XP.moteSpeed * (1 + g.upg.vacuum * 0.25);
      p.fvx[i] += (dx / d) * pull * dt * 6;
      p.fvy[i] += (dy / d) * pull * dt * 6;
      p.fvx[i] *= 0.86;
      p.fvy[i] *= 0.86;
    } else {
      // free drift, slowing
      p.fvx[i] *= 0.9;
      p.fvy[i] *= 0.9;
    }
    p.fx[i] += p.fvx[i] * dt;
    p.fy[i] += p.fvy[i] * dt;
    const s = p.fsprite[i];
    if (s) {
      s.position.set(p.fx[i], p.fy[i]);
      s.alpha = 0.7 + Math.sin(performance.now() / 160 + i) * 0.25;
    }

    if (p.fvac[i] && d < 26) {
      p.factive[i] = 0;
      if (s) s.visible = false;
      collect(g, pickedThisFrame++);
    }
  }
}

function collect(g: GameState, burstStep: number) {
  g.fireflies += 1;
  g.xp += 1;
  addSuperCharge(g, SUPER.chargePerMote * (1 + g.upg.greed * 0.5));
  sfx.ding(Math.min(14, burstStep + Math.min(10, g.combo)));
  g.emit({ t: "fireflies", count: g.fireflies });

  if (g.xp >= g.xpNeed) {
    g.xp -= g.xpNeed;
    g.level += 1;
    g.xpNeed = Math.round(XP.base * Math.pow(XP.growth, g.level - 1));
    triggerLevelUp(g);
  }
  g.emit({ t: "timer", seconds: g.time, frac: g.xp / g.xpNeed });
}

// level-up is defined in upgrades.ts but called here; wired at runtime to avoid a cycle.
export let triggerLevelUp: (g: GameState) => void = () => {};
export function setLevelUpTrigger(fn: (g: GameState) => void) {
  triggerLevelUp = fn;
}
