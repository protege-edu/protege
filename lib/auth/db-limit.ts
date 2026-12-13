import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { rateLimits } from "@/lib/db/schema";

/**
 * A SHARED rate limit, in the database — so it holds across all serverless instances (the in-memory limit() in
 * request.ts is per-instance, which a flood spread over lambdas can slip past). Use this only for the few
 * brute-force-sensitive, low-frequency endpoints (sign-in); keep the in-memory one for hot paths so we don't add a
 * DB write to every request.
 *
 * One atomic statement: insert the bucket, or — on conflict — bump the count, resetting it first if the window
 * has passed. Returns true when the request is still within `max` per `windowMs`. Fails OPEN (allows) if the DB is
 * briefly unreachable, so a database blip can never lock everyone out of signing in.
 */
export async function dbLimit(key: string, max: number, windowMs: number): Promise<boolean> {
  const now = Date.now();
  const reset = now + windowMs;
  try {
    const rows = await db
      .insert(rateLimits)
      .values({ key, count: 1, reset })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          count: sql`CASE WHEN ${rateLimits.reset} < ${now} THEN 1 ELSE ${rateLimits.count} + 1 END`,
          reset: sql`CASE WHEN ${rateLimits.reset} < ${now} THEN ${reset} ELSE ${rateLimits.reset} END`,
        },
      })
      .returning({ count: rateLimits.count });
    return (rows[0]?.count ?? 1) <= max;
  } catch {
    return true;
  }
}
