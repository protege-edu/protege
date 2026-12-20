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
 * - Games are WOKEN one at a time (never a lock on the whole arcade). Waking a game with teaching-light grants a
 *   small PACK of plays (PLAYS_PER_WAKE); each run spends one. When the pack runs out the game goes DARK again
 *   and must be re-woken by teaching more — so a kid can't camp one game forever, and ongoing play stays tied to
 *   ongoing teaching. This is the honest, earned loop (never a FOMO timer; the only thing that decays is a pack
 *   you already got full value from, and teaching always refills it).
 * - Charms (lib/arcade/charms.ts) are anti-frustration power-ups, each tied to a concept the student taught
 *   (never pay-to-win; the arcade is single-player/co-op, so a charm never gives an edge over another kid).
 *
 * The wake spend uses an atomic conditional update on the jar, so two taps can't spend the same light twice.
 */

/** How many plays one wake grants. A pack, re-earned by teaching when it runs out. */
export const PLAYS_PER_WAKE = 3;

/** Read plays-remaining per slug, tolerating legacy rows that stored a plain string[] of woken slugs. */
function playsOf(raw: Record<string, number> | string[] | null | undefined): Record<string, number> {
  if (!raw) return {};
  if (Array.isArray(raw)) return Object.fromEntries(raw.map((s) => [s, PLAYS_PER_WAKE])); // legacy woken games → a fresh pack
  return raw;
}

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
  /** slugs this student can play right now: starters + any woken game with plays left */
  games: string[];
  /** plays remaining per woken game ({ "dart": 2 }); when a game hits 0 it drops out of `games` (re-locked) */
  plays: Record<string, number>;
  /** charm ids this student has bought */
  charms: string[];
  /** the last concept they taught Gloam (name only), so a charm can quietly recall a real idea they explained */
  lastConcept: string | null;
}

export async function arcadeOf(studentId: string): Promise<ArcadeState> {
  const g = await db.select().from(gloams).where(eq(gloams.studentId, studentId)).get();
  const jar = Math.max(0, (g?.fireflies ?? 0) - (g?.spent ?? 0));
  const plays = playsOf(g?.games);
  const woken = Object.keys(plays).filter((s) => plays[s] > 0);
  return {
    jar,
    games: [...new Set([...STARTER_SLUGS, ...woken])],
    plays,
    charms: g?.charms ?? [],
    lastConcept: g?.lastLitConcept ?? null,
  };
}

type BuyResult = { ok: true; arcade: ArcadeState } | { ok: false; error: string; arcade: ArcadeState };

/** Wake a game: spend teaching-light to light it up with a fresh PACK of plays (PLAYS_PER_WAKE). */
export async function wakeGame(studentId: string, slug: string): Promise<BuyResult> {
  const game = GAMES.find((x) => x.slug === slug);
  const state = await arcadeOf(studentId);
  if (!game) return { ok: false, error: "That game isn't in Gloam's valley.", arcade: state };
  if (game.price === 0) return { ok: true, arcade: state }; // a free starter: always playable
  if (state.jar < game.price) {
    return { ok: false, error: `This corner of the valley needs ${game.price - state.jar} more light. Teach Gloam to make some.`, arcade: state };
  }
  const row = await db.select({ games: gloams.games }).from(gloams).where(eq(gloams.studentId, studentId)).get();
  const next = { ...playsOf(row?.games), [slug]: PLAYS_PER_WAKE }; // a fresh pack (waking only ever happens while it's dark)
  const res = await db
    .update(gloams)
    .set({ spent: sql`${gloams.spent} + ${game.price}`, games: next, updatedAt: new Date() })
    // only if the jar still has enough (so two taps can't spend the same light twice)
    .where(and(eq(gloams.studentId, studentId), sql`${gloams.fireflies} - ${gloams.spent} >= ${game.price}`))
    .run();
  if (res.rowsAffected !== 1) return { ok: false, error: "Something changed at the same time. Try again.", arcade: await arcadeOf(studentId) };
  return { ok: true, arcade: await arcadeOf(studentId) };
}

/** Spend one play of the game's current pack. When the pack hits zero the game goes dark again (re-woken by teaching). */
export async function playGame(studentId: string, slug: string): Promise<BuyResult> {
  const game = GAMES.find((x) => x.slug === slug);
  const state = await arcadeOf(studentId);
  if (!game) return { ok: false, error: "That game isn't in Gloam's valley.", arcade: state };
  if (game.price === 0 || STARTER_SLUGS.includes(slug)) return { ok: true, arcade: state }; // free starters don't use a pack
  const row = await db.select({ games: gloams.games }).from(gloams).where(eq(gloams.studentId, studentId)).get();
  const current = playsOf(row?.games);
  const left = (current[slug] ?? 0) - 1;
  if (left < 0) return { ok: false, error: "This game's gone dark. Wake it again with teaching-light.", arcade: state };
  const next = { ...current };
  if (left > 0) next[slug] = left;
  else delete next[slug]; // last play used: the game re-locks
  const res = await db.update(gloams).set({ games: next, updatedAt: new Date() }).where(eq(gloams.studentId, studentId)).run();
  if (res.rowsAffected !== 1) return { ok: false, error: "Something went wrong. Try again.", arcade: await arcadeOf(studentId) };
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
