import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { gloams } from "@/lib/db/schema";
import type { WonHow } from "./art";

/** One brass charm on Gloam's lantern cord — an idea this student explained CLEARLY. Private, year-long. */
export interface Keepsake {
  /** the idea's name (shown on tap); a lesson concept name only, never anything personal */
  concept: string;
  /** the charm's shape seed (deterministic from the idea) */
  seed: number;
  /** how it was won — tints the engraving and the dry memory line */
  won: WonHow;
  /** how firm this memory is in Gloam's dream, raised by re-teaching it in The Long Dream (absent = shaky) */
  steadiness?: "shaky" | "steady" | "deep" | "rooted";
  /** when the student last steadied this memory in the dream (ms); drives decay-back-to-shaky later */
  lastTended?: number;
}

/** a stable shape seed from the idea's id, so an idea is always the same charm */
export function keepsakeSeed(conceptId: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < conceptId.length; i++) {
    h ^= conceptId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 100000;
}

export async function keepsakesOf(studentId: string): Promise<Keepsake[]> {
  const g = await db.select({ keepsakes: gloams.keepsakes }).from(gloams).where(eq(gloams.studentId, studentId)).get();
  return g?.keepsakes ?? [];
}

/** Forge new keepsakes (one per idea mastered clearly), skipping any idea already on the cord. Returns the new ones. */
export async function forgeKeepsakes(studentId: string, fresh: Keepsake[]): Promise<Keepsake[]> {
  if (!fresh.length) return [];
  const have = await keepsakesOf(studentId);
  const seen = new Set(have.map((k) => k.concept.toLowerCase()));
  const add = fresh.filter((k) => !seen.has(k.concept.toLowerCase()));
  if (!add.length) return [];
  const now = new Date();
  const keepsakes = [...have, ...add];
  await db.insert(gloams).values({ studentId, keepsakes, updatedAt: now }).onConflictDoUpdate({ target: gloams.studentId, set: { keepsakes, updatedAt: now } }).run();
  return add;
}

const STEADY_LADDER = ["shaky", "steady", "deep", "rooted"] as const;

/** Gentle spaced-repetition: a memory left untended ~6+ days softens one step, so Gloam "dreams it fuzzy again"
 *  and invites a revisit (never guilt). Display-only; re-steadying it saves the firmer level back. */
export function softenStale(steadiness: Keepsake["steadiness"], lastTended: number | undefined): Keepsake["steadiness"] {
  if (!steadiness || !lastTended || Date.now() - lastTended < 6 * 86_400_000) return steadiness;
  return STEADY_LADDER[Math.max(0, STEADY_LADDER.indexOf(steadiness) - 1)];
}

/** Raise a memory's steadiness in Gloam's dream (The Long Dream). UPSERTS: a taught idea that isn't a keepsake yet
 *  gets one, so re-steadying any idea you taught persists (the dream is sourced from taught ideas, not just keepsakes). */
export async function tendKeepsake(studentId: string, concept: string, steadiness: NonNullable<Keepsake["steadiness"]>): Promise<void> {
  const have = await keepsakesOf(studentId);
  const i = have.findIndex((k) => k.concept.toLowerCase() === concept.toLowerCase());
  const tended = Date.now();
  const keepsakes =
    i >= 0
      ? have.map((k, j) => (j === i ? { ...k, steadiness, lastTended: tended } : k))
      : [...have, { concept, seed: keepsakeSeed(concept), won: "clear" as WonHow, steadiness, lastTended: tended }];
  const now = new Date();
  await db.insert(gloams).values({ studentId, keepsakes, updatedAt: now }).onConflictDoUpdate({ target: gloams.studentId, set: { keepsakes, updatedAt: now } }).run();
}
