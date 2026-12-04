// Upgrades: the pick-1-of-3 pool. Each pick stacks to lv5 (unless noted) and visibly raises the global
// light-power, so bloom rises and the valley re-lights — the supernova is literally built by your choices.

import type { GameState, UpgradeCard, Upgrades } from "./state";
import { setLevelUpTrigger } from "./fireflies";
import { LIVES } from "./config";
import { screenFlash, addShake } from "./juice";
import { ringFx } from "./weapons";
import * as sfx from "@/components/codex/sound";

type Key = keyof Omit<Upgrades, "secondWindUsed" | "secondWindOwned">;

interface Def {
  id: string;
  name: string;
  desc: (lvl: number) => string;
  max: number;
  key: Key | "secondWind";
  weight: number;
}

const DEFS: Def[] = [
  { id: "blaze", key: "blaze", max: 5, weight: 1.2, name: "Brighter blaze", desc: () => "Your lantern throws one more light at the dark." },
  { id: "orbit", key: "orbit", max: 3, weight: 1, name: "Circling light", desc: () => "A light circles you and burns what it touches." },
  { id: "blast", key: "blast", max: 5, weight: 0.9, name: "Light blast", desc: () => "A ring of light bursts out of you now and then." },
  { id: "dash", key: "dash", max: 3, weight: 1, name: "Quickfoot", desc: (l) => (l === 1 ? "Dash recharges faster." : l === 2 ? "Dash protects you a little longer." : "Dashing leaves a burst of light.") },
  { id: "vacuum", key: "vacuum", max: 5, weight: 0.9, name: "Greedy pull", desc: () => "Fireflies rush to you from farther away." },
  { id: "splitBolt", key: "splitBolt", max: 3, weight: 1, name: "Split bolt", desc: () => "Your aimed bolts fan out into more." },
  { id: "speed", key: "speed", max: 5, weight: 0.9, name: "Lumen: speed", desc: () => "You move a little faster." },
  { id: "fireRate", key: "fireRate", max: 5, weight: 0.9, name: "Lumen: pace", desc: () => "You fire a little faster." },
  { id: "extraLife", key: "extraLife", max: 2, weight: 0.5, name: "Lumen: life", desc: () => "Gain one more lantern-life." },
  { id: "overcharge", key: "overcharge", max: 3, weight: 0.8, name: "Overcharge", desc: () => "Every few shots becomes a piercing lance." },
  { id: "greed", key: "greed", max: 3, weight: 0.8, name: "Firefly greed", desc: () => "Fireflies charge your supernova faster." },
];

const SECOND_WIND: Def = { id: "secondWind", key: "secondWind", max: 1, weight: 0.3, name: "Second wind", desc: () => "Come back once if the dark takes you." };

function lvlOf(g: GameState, key: Key | "secondWind"): number {
  if (key === "secondWind") return g.upg.secondWindOwned ? 1 : 0;
  return g.upg[key] as number;
}

/** roll 3 distinct cards, weighted, excluding maxed ones; offer Second Wind once. */
export function rollCards(g: GameState): UpgradeCard[] {
  const pool: Def[] = DEFS.filter((d) => lvlOf(g, d.key) < d.max);
  if (!g.upg.secondWindOwned && g.level >= 3 && Math.random() < 0.35) pool.push(SECOND_WIND);

  const cards: UpgradeCard[] = [];
  const used = new Set<string>();
  while (cards.length < 3 && pool.length > used.size) {
    const avail = pool.filter((d) => !used.has(d.id));
    const total = avail.reduce((s, d) => s + d.weight, 0);
    let r = g.rng() * total;
    let pick = avail[0];
    for (const d of avail) {
      r -= d.weight;
      if (r <= 0) {
        pick = d;
        break;
      }
    }
    used.add(pick.id);
    const nextLvl = lvlOf(g, pick.key) + 1;
    cards.push({ id: pick.id, name: pick.name, desc: pick.desc(nextLvl), level: nextLvl });
  }
  return cards;
}

export function applyUpgrade(g: GameState, id: string) {
  const def = [...DEFS, SECOND_WIND].find((d) => d.id === id);
  if (!def) return;
  if (def.key === "secondWind") {
    g.upg.secondWindOwned = true;
  } else if (def.key === "extraLife") {
    g.upg.extraLife += 1;
    g.lives += 1;
    g.emit({ t: "lives", lives: g.lives });
  } else {
    (g.upg[def.key] as number) += 1;
  }
  // every pick brightens the world
  g.lightPower = Math.min(1, g.lightPower + 0.08);
  sfx.lock();
  resumeFromLevelUp(g);
}

export function reroll(g: GameState) {
  if (g.rerollsLeft <= 0) return;
  g.rerollsLeft -= 1;
  g.pendingCards = rollCards(g);
  sfx.pageTurn();
  g.emit({ t: "levelup", cards: g.pendingCards, canReroll: g.rerollsLeft > 0 });
}

function resumeFromLevelUp(g: GameState) {
  g.levelingUp = false;
  g.pendingCards = [];
  g.emit({ t: "levelup-done" });
}

function doLevelUp(g: GameState) {
  g.levelingUp = true;
  g.pendingCards = rollCards(g);
  if (g.pendingCards.length === 0) {
    // nothing left to offer — just a small heal of light
    g.lightPower = Math.min(1, g.lightPower + 0.04);
    g.levelingUp = false;
    return;
  }
  // a soft gold pulse the instant you level — the world briefly brightens before the cards land
  screenFlash(g, 0.22);
  addShake(g, 2);
  ringFx(g, g.gx, g.gy, 160, 0xffe6a8);
  sfx.resolve();
  g.emit({ t: "levelup", cards: g.pendingCards, canReroll: g.rerollsLeft > 0 });
}

export function initUpgrades(): Upgrades {
  return {
    blaze: 0, orbit: 0, blast: 0, dash: 0, vacuum: 0, splitBolt: 0,
    speed: 0, extraLife: 0, fireRate: 0, overcharge: 0, greed: 0,
    secondWindUsed: false, secondWindOwned: false,
  };
}

export const MAX_LIVES_WITH_RELIC = LIVES + 1;

// wire the level-up trigger into fireflies.ts (avoids an import cycle at module load)
setLevelUpTrigger(doLevelUp);
