// localStorage meta: best time, lifetime firefly jar, relics owned/chosen, daily seed. No backend.

const KEY = "lanternfall.meta.v1";

export type RelicId = "dashMastery" | "orbitLantern" | "extraLife";

export interface Meta {
  bestTime: number; // seconds survived (best)
  bossKills: number;
  jar: number; // lifetime fireflies banked
  relics: RelicId[]; // owned (bought) relics
  chosenRelic: RelicId | null; // equipped for next run
}

export const RELIC_COST: Record<RelicId, number> = {
  dashMastery: 500,
  orbitLantern: 2000,
  extraLife: 8000,
};

export const RELIC_LABEL: Record<RelicId, { name: string; blurb: string }> = {
  dashMastery: { name: "Quickfoot charm", blurb: "Start with a shorter dash cooldown." },
  orbitLantern: { name: "Spare lantern", blurb: "Start with one light already circling you." },
  extraLife: { name: "Deep reserve", blurb: "Start with a fourth lantern-life." },
};

const DEFAULT: Meta = { bestTime: 0, bossKills: 0, jar: 0, relics: [], chosenRelic: null };

export function loadMeta(): Meta {
  if (typeof window === "undefined") return { ...DEFAULT };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT };
    const p = JSON.parse(raw) as Partial<Meta>;
    return {
      bestTime: Number(p.bestTime) || 0,
      bossKills: Number(p.bossKills) || 0,
      jar: Number(p.jar) || 0,
      relics: Array.isArray(p.relics) ? (p.relics.filter((r) => r in RELIC_COST) as RelicId[]) : [],
      chosenRelic: p.chosenRelic && p.chosenRelic in RELIC_COST ? p.chosenRelic : null,
    };
  } catch {
    return { ...DEFAULT };
  }
}

export function saveMeta(m: Meta) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify(m));
  } catch {
    /* no storage */
  }
}

export function buyRelic(m: Meta, id: RelicId): Meta {
  if (m.relics.includes(id) || m.jar < RELIC_COST[id]) return m;
  const next: Meta = { ...m, jar: m.jar - RELIC_COST[id], relics: [...m.relics, id], chosenRelic: id };
  saveMeta(next);
  return next;
}

export function chooseRelic(m: Meta, id: RelicId | null): Meta {
  if (id && !m.relics.includes(id)) return m;
  const next = { ...m, chosenRelic: id };
  saveMeta(next);
  return next;
}

/** Record the end of a run; returns the updated meta and whether a new best was set. */
export function recordRun(m: Meta, timeSurvived: number, fireflies: number, beatBoss: boolean): { meta: Meta; newBest: boolean } {
  const newBest = timeSurvived > m.bestTime;
  const next: Meta = {
    ...m,
    bestTime: Math.max(m.bestTime, timeSurvived),
    bossKills: m.bossKills + (beatBoss ? 1 : 0),
    jar: m.jar + fireflies,
  };
  saveMeta(next);
  return { meta: next, newBest };
}

/** three-tier rank by best time */
export function rankFor(bestTime: number): string {
  if (bestTime >= RUN_WIN) return "Dawnbringer";
  if (bestTime >= 150) return "Beacon";
  if (bestTime > 0) return "Spark";
  return "—";
}
const RUN_WIN = 300;

/** A date-seeded RNG (mulberry32) so everyone gets the same spawn pattern each day. */
export function dailySeed(date = new Date()): number {
  const s = `${date.getUTCFullYear()}-${date.getUTCMonth()}-${date.getUTCDate()}`;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
