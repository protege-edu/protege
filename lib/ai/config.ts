/**
 * The ONLY place that knows which model we use.
 * To switch models, change the environment (.env locally, the hosting settings online). Nothing else.
 *
 *   ANTHROPIC_API_KEY  the Claude API key (CLAUDE_API_KEY works too). Server only: never sent to a browser.
 *   AI_MODEL           model name (default: Claude Haiku 5.5: fast, and cheap enough for a whole class)
 *   AI_TIMEOUT_MS      how long one call may take before Gloam gives up on it
 *   AI_CONCURRENCY     how many AI calls one server runs at once (the rest wait in line, see queue.ts)
 *
 * RATE-LIMIT NOTE (the real ceiling is per-INSTANCE × instances): the queue in queue.ts lives in one server's
 * memory, so AI_CONCURRENCY caps one instance. If the host fans a class out across several instances, the true
 * peak is AI_CONCURRENCY × instanceCount — which can exceed the Anthropic account's rate limit. This is held safe
 * three ways already: the SDK retries 429/overloaded with backoff (client.ts maxRetries), the per-instance `busy()`
 * valve switches Gloam to hand-written lines under load, and an overloaded call falls back to a hand-written line
 * (companion.ts) instead of erroring. Recommended hosting = Vercel fluid compute (one warm instance serves a class,
 * so the per-instance queue holds). If you run multiple instances or hit limits, set AI_CONCURRENCY at or below
 * (your account's max concurrent calls ÷ expected instance count). Default 16 suits one class on one warm instance.
 */
export const aiConfig = {
  model: process.env.AI_MODEL ?? "claude-haiku-5-5",
  get apiKey() {
    return process.env.ANTHROPIC_API_KEY ?? process.env.CLAUDE_API_KEY;
  },
  timeoutMs: Number(process.env.AI_TIMEOUT_MS ?? 30_000),
  concurrency: Math.max(1, Number(process.env.AI_CONCURRENCY ?? 16)),
};
