import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { gloams } from "@/lib/db/schema";
import { openField, sealField } from "@/lib/auth/crypto";
import type { WonHow } from "@/lib/keepsake/art";

/**
 * THE MEMORY MOAT — what makes Gloam feel like it genuinely knows YOU.
 *
 * The existing keepsakes/lastLitConcept store an idea's NAME. This stores the thing that makes recall feel alive:
 * the student's OWN WORDS — the actual explanation that made Gloam finally "get" each idea. The research is clear
 * that memory only lands when Gloam brings back the SPECIFIC thing this kid taught, in their phrasing, at the right
 * later moment ("you taught me tilt in September — that's the only reason this just clicked, and that was you").
 *
 * Those words are a student's own writing, so they are ENCRYPTED AT REST (lib/auth sealField, AES-256-GCM, key from
 * APP_SECRET). A stolen database without the server secret is just noise. Private — never on a shared/class surface,
 * never ranked, never sent anywhere that identifies the student.
 */

/** On disk. `wordsSealed` is the student's explanation, encrypted. */
export interface StoredMemory {
  conceptId: string; // stable id (recall + the game key on this)
  concept: string; // the idea's name (a lesson concept, never anything personal)
  wordsSealed: string; // the student's actual explanation — AES-256-GCM sealed
  at: number; // when they taught it (ms)
  lesson: string; // which lesson it came from
  how: WonHow; // how it was won — tints the recall's tone
  seed: number; // deterministic shape seed (shared with the keepsake charm + the game piece)
}

/** Decrypted, for recall + the game. */
export interface Memory {
  conceptId: string;
  concept: string;
  words: string;
  at: number;
  lesson: string;
  how: WonHow;
  seed: number;
}

export interface NewMemory {
  conceptId: string;
  concept: string;
  words: string; // the raw student explanation (sealed before it ever hits the DB)
  lesson: string;
  how: WonHow;
  seed: number;
}

/** Capture the student's own words for each idea they just taught clearly. Skips ideas already remembered. */
export async function rememberIdeas(studentId: string, fresh: NewMemory[]): Promise<void> {
  if (!fresh.length) return;
  const row = await db.select({ memories: gloams.memories }).from(gloams).where(eq(gloams.studentId, studentId)).get();
  const have: StoredMemory[] = row?.memories ?? [];
  const seen = new Set(have.map((m) => m.conceptId));
  const add: StoredMemory[] = [];
  for (const m of fresh) {
    if (seen.has(m.conceptId)) continue;
    seen.add(m.conceptId);
    add.push({
      conceptId: m.conceptId,
      concept: m.concept,
      wordsSealed: await sealField(m.words.slice(0, 2000).trim()),
      at: Date.now(),
      lesson: m.lesson,
      how: m.how,
      seed: m.seed,
    });
  }
  if (!add.length) return;
  const memories = [...have, ...add].slice(-300); // a long memory, but bounded
  const now = new Date();
  await db
    .insert(gloams)
    .values({ studentId, memories, updatedAt: now })
    .onConflictDoUpdate({ target: gloams.studentId, set: { memories, updatedAt: now } })
    .run();
}

/** Everything Gloam remembers this student teaching it, newest last, decrypted for recall + the game. */
export async function memoriesOf(studentId: string): Promise<Memory[]> {
  const row = await db.select({ memories: gloams.memories }).from(gloams).where(eq(gloams.studentId, studentId)).get();
  const stored: StoredMemory[] = row?.memories ?? [];
  const out: Memory[] = [];
  for (const m of stored) {
    out.push({
      conceptId: m.conceptId,
      concept: m.concept,
      words: (await openField(m.wordsSealed)) ?? "",
      at: m.at,
      lesson: m.lesson,
      how: m.how,
      seed: m.seed,
    });
  }
  return out;
}
