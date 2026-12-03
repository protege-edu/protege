// Bloom + world re-lighting: the global light-power (0..1) lerps the bloom intensity up AND crossfades
// the painted valley from its dark webps to its lit ones, tier by tier — so the world you save visibly
// comes back. On low tier (budget.bloom === false) there is no AdvancedBloomFilter; the additive glow
// textures already carry the look, so we just skip it (no visible downgrade in the game's feel).

import type * as PixiNS from "pixi.js";
import type { GameState } from "./state";

type BloomFilter = PixiNS.Filter & { bloomScale: number; threshold: number; blur: number };

export function setupBloom(
  g: GameState,
  AdvancedBloomFilter: new (opts: Record<string, unknown>) => BloomFilter,
) {
  if (g.budget.bloom) {
    const f = new AdvancedBloomFilter({ threshold: 0.25, bloomScale: 1.1, blur: 8, quality: g.budget.tier === "high" ? 5 : 4 });
    g.layers.lightFx.filters = [f];
    g.layers.gloam.filtersTarget = f; // stash for lerp (see below)
  }
}

export function stepBloom(g: GameState, dt: number) {
  // light-power eases toward a target built from level progress (set by upgrades.ts on each pick)
  // here we just drive the visual from the current lightPower.
  const lp = g.lightPower;

  const f = g.layers.gloam.filtersTarget as BloomFilter | undefined;
  if (f) {
    const targetScale = 0.9 + lp * 1.6;
    f.bloomScale += (targetScale - f.bloomScale) * (1 - Math.exp(-dt / 0.4));
    f.threshold = 0.32 - lp * 0.12;
  }

  // valley crossfade: dark layers fade out, lit layers fade in, as light-power rises
  for (const s of g.bgDark) s.alpha = (1 - lp) * 0.6 + 0.12;
  for (const s of g.bgLit) s.alpha = lp * 0.55;

  // world dim (on a hit) multiplies everything briefly — applied via overlay in game.ts
}

// augment the gloam container with a stash field for the filter (typed loosely to avoid a new global)
declare module "pixi.js" {
  interface Container {
    filtersTarget?: unknown;
  }
}
