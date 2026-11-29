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
