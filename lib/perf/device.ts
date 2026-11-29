/**
 * Device tiers, so the GPU world is INSANE on a good machine and still smooth on a cheap Chromebook — and so every
 * animated piece (the valley, candles, fireflies, moths, the coming world) scales the SAME way from one place
 * instead of each guessing. Pure core (`budgetFor`) is unit-tested; the client wrapper reads the real device.
 *
 * It never turns the world OFF on a weak device — it thins the particles, drops the heavy post-fx, caps the pixel
 * ratio, and animates fewer things at once. No WebGL at all → tier "none", and the UI uses its painted/DOM fallback
 * (so nothing breaks and it's still accessible). prefers-reduced-motion gets a calm, near-still world.
 */

export type Tier = "none" | "low" | "mid" | "high";

export interface Budget {
  tier: Tier;
  /** cap on devicePixelRatio for the GPU canvas (sharpness vs. fill cost) */
  resolution: number;
  /** heavy post-fx (bloom) on */
  bloom: boolean;
  /** 0..1 multiplier for particle counts (fireflies, embers, mist) */
  particles: number;
  /** how many things (e.g. moths) flutter at once before the rest go static */
  animated: number;
  /** parallax depth layers to draw */
  parallax: number;
}

export interface Caps {
  webgl: boolean;
  /** navigator.hardwareConcurrency */
  cores: number;
  /** navigator.deviceMemory in GB (0 = unknown → treated as plenty) */
  memory: number;
  reducedMotion: boolean;
}

const BY_TIER: Record<Exclude<Tier, "none">, Budget> = {
  high: { tier: "high", resolution: 1.5, bloom: true, particles: 1, animated: 8, parallax: 4 },
  mid: { tier: "mid", resolution: 1.25, bloom: true, particles: 0.6, animated: 5, parallax: 3 },
  low: { tier: "low", resolution: 1, bloom: false, particles: 0.3, animated: 3, parallax: 2 },
};

/** Pure, deterministic: a quality budget from device capabilities. Same (caps) → same budget, so it's testable. */
export function budgetFor(caps: Caps): Budget {
  if (!caps.webgl) return { tier: "none", resolution: 1, bloom: false, particles: 0, animated: 0, parallax: 1 };
  const mem = caps.memory > 0 ? caps.memory : 8; // unknown → assume capable
  const tier: Exclude<Tier, "none"> = caps.cores >= 8 && mem >= 8 ? "high" : caps.cores >= 4 && mem >= 4 ? "mid" : "low";
  const b = BY_TIER[tier];
  // reduced motion: keep the painted world, but near-still — barely any particles, nothing swarming, no bloom shimmer
  return caps.reducedMotion ? { ...b, particles: Math.min(b.particles, 0.15), animated: 0, bloom: false } : b;
}

function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Read the real device (client only; on the server assumes a capable device so SSR markup is the rich one). */
export function detectCaps(): Caps {
  if (typeof navigator === "undefined") return { webgl: true, cores: 8, memory: 8, reducedMotion: false };
  const nav = navigator as Navigator & { deviceMemory?: number };
  const reducedMotion = typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  return { webgl: hasWebGL(), cores: nav.hardwareConcurrency ?? 8, memory: nav.deviceMemory ?? 0, reducedMotion };
}

/** The quality budget for THIS device — what every GPU piece reads to scale itself. */
export const deviceBudget = (): Budget => budgetFor(detectCaps());
