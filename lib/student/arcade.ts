import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { gloams } from "@/lib/db/schema";
import { GAMES } from "@/components/arcade/games";
import { charm } from "@/lib/arcade/charms";

/**
 * The arcade economy, on the SAME one firefly jar a student fills by teaching Gloam (gloams.fireflies - spent).
 * Teaching is the ONLY source of light; the arcade only ever SPENDS it, so fun can never become its own fuel.
 *
 * - Games are WOKEN one at a time (never a lock on the whole arcade). NO game is free — every one is a dark
 *   corner of Gloam's valley that the student's teaching lights up. Entry games are cheap (the cheapest is
 *   reachable after a little teaching), deeper/wilder ones cost more. Permanent once woken, never re-locked,
 *   never decaying, no FOMO timer.
 * - Charms (lib/arcade/charms.ts) are anti-frustration power-ups, each tied to a concept the student taught
 *   (never pay-to-win; the arcade is single-player/co-op, so a charm never gives an edge over another kid).
 *
 * Spends use the same atomic conditional update as the stash buy, so two taps can't spend the same light twice.
 */

/** games open without spending light: none today (every game is earned). Kept as a derivation in case a free
 *  game is ever added — currently always empty, so a signed-in student must wake every game by teaching. */
export const STARTER_SLUGS = GAMES.filter((g) => g.price === 0).map((g) => g.slug);
export const gamePrice = (slug: string): number | null => {
  const g = GAMES.find((x) => x.slug === slug);
  return g ? g.price : null;
};

export interface ArcadeState {
  /** teaching-light in the jar right now (caught minus spent) — the same jar as the stash */
  jar: number;
  /** slugs this student can play: every game they've woken with teaching-light */
  games: string[];
  /** charm ids this student has bought */
  charms: string[];
  /** the last concept they taught Gloam (name only), so a charm can quietly recall a real idea they explained */
  lastConcept: string | null;
}

export async function arcadeOf(studentId: string): Promise<ArcadeState> {
  const g = await db.select().from(gloams).where(eq(gloams.studentId, studentId)).get();
  const jar = Math.max(0, (g?.fireflies ?? 0) - (g?.spent ?? 0));
  const stored = g?.games ?? [];
  return {
    jar,
    games: [...new Set([...STARTER_SLUGS, ...stored])],
    charms: g?.charms ?? [],
    lastConcept: g?.lastLitConcept ?? null,
  };
}

type BuyResult = { ok: true; arcade: ArcadeState } | { ok: false; error: string; arcade: ArcadeState };

/** Wake (unlock) a game by spending teaching-light. Already-woken games just succeed. */
export async function wakeGame(studentId: string, slug: string): Promise<BuyResult> {
  const game = GAMES.find((x) => x.slug === slug);
  const state = await arcadeOf(studentId);
  if (!game) return { ok: false, error: "That game isn't in Gloam's valley.", arcade: state };
  if (state.games.includes(slug) || game.price === 0) return { ok: true, arcade: state };
  if (state.jar < game.price) {
    return { ok: false, error: `This corner of the valley needs ${game.price - state.jar} more light. Teach Gloam to make some.`, arcade: state };
  }
  const row = await db.select({ games: gloams.games }).from(gloams).where(eq(gloams.studentId, studentId)).get();
  const current = row?.games ?? [];
  const res = await db
    .update(gloams)
    .set({ spent: sql`${gloams.spent} + ${game.price}`, games: [...current, slug], updatedAt: new Date() })
    // only if the jar still has enough AND nobody woke something else between our read and this write
    .where(and(eq(gloams.studentId, studentId), sql`${gloams.fireflies} - ${gloams.spent} >= ${game.price}`, eq(gloams.games, current)))
    .run();
  if (res.rowsAffected !== 1) return { ok: false, error: "Something changed at the same time. Try again.", arcade: await arcadeOf(studentId) };
  return { ok: true, arcade: await arcadeOf(studentId) };
}

/** Spend a spark of teaching-light to play one run. Requires the game is already woken; keeps ongoing play
 *  tied to ongoing teaching (a woken game is never infinite free play). */
export async function playGame(studentId: string, slug: string): Promise<BuyResult> {
  const game = GAMES.find((x) => x.slug === slug);
  const state = await arcadeOf(studentId);
  if (!game) return { ok: false, error: "That game isn't in Gloam's valley.", arcade: state };
  if (!state.games.includes(slug)) return { ok: false, error: "Wake this game first.", arcade: state };
  if (state.jar < game.playCost) {
    return { ok: false, error: `A run needs ${game.playCost} light. Teach Gloam a little and come back.`, arcade: state };
  }
  const res = await db
    .update(gloams)
    .set({ spent: sql`${gloams.spent} + ${game.playCost}`, updatedAt: new Date() })
    .where(and(eq(gloams.studentId, studentId), sql`${gloams.fireflies} - ${gloams.spent} >= ${game.playCost}`))
    .run();
  if (res.rowsAffected !== 1) return { ok: false, error: "Out of light for a run — teach Gloam for more.", arcade: await arcadeOf(studentId) };
  return { ok: true, arcade: await arcadeOf(studentId) };
}

/** Buy an arcade charm (power-up) with teaching-light. */
export async function buyCharm(studentId: string, id: string): Promise<BuyResult> {
  const c = charm(id);
  const state = await arcadeOf(studentId);
  if (!c) return { ok: false, error: "That charm isn't in Gloam's valley.", arcade: state };
  if (state.charms.includes(id)) return { ok: true, arcade: state };
  if (state.jar < c.cost) {
    return { ok: false, error: `That charm needs ${c.cost - state.jar} more light. Teach Gloam to make some.`, arcade: state };
  }
  const row = await db.select({ charms: gloams.charms }).from(gloams).where(eq(gloams.studentId, studentId)).get();
  const current = row?.charms ?? [];
  const res = await db
    .update(gloams)
    .set({ spent: sql`${gloams.spent} + ${c.cost}`, charms: [...current, id], updatedAt: new Date() })
    .where(and(eq(gloams.studentId, studentId), sql`${gloams.fireflies} - ${gloams.spent} >= ${c.cost}`, eq(gloams.charms, current)))
    .run();
  if (res.rowsAffected !== 1) return { ok: false, error: "Something changed at the same time. Try again.", arcade: await arcadeOf(studentId) };
  return { ok: true, arcade: await arcadeOf(studentId) };
}
