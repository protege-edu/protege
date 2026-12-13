import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { secret } from "./crypto";

// A token DERIVED from the signing secret (not the secret itself), so this header is never the same string that
// also signs session cookies and keys the Google-ID / at-rest encryption. Leaking it unlocks nothing else.
async function internalToken(): Promise<string> {
  return createHmac("sha256", await secret()).update("protege:internal-api:v1").digest("hex");
}

/** The value Protégé's own server attaches when calling an internal route. */
export async function internalHeader(): Promise<string> {
  return internalToken();
}

/**
 * Is this request from Protégé itself (lib/teacher/drafting.ts asking for a lesson to be drafted)?
 * It carries a derived internal token, which never leaves the server. Anyone else gets "not found".
 */
export async function fromOurselves(request: Request): Promise<boolean> {
  const sent = request.headers.get("x-protege-internal") ?? "";
  const want = await internalToken();
  return sent.length === want.length && timingSafeEqual(Buffer.from(sent), Buffer.from(want));
}
