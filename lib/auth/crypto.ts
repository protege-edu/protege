import "server-only";
import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { settings } from "@/lib/db/schema";

/**
 * The small crypto Protégé needs, all from Node's built-in `crypto` (free, nothing to install):
 *   hash/verify: scrypt with a random salt (passwords, recovery codes, picture keys)
 *   sign/check:  HMAC with a secret only this server knows (sign-in cookies)
 *   keyedHash:   HMAC of an outside id (a Google account) so we can recognise it without storing it
 */

// asked for once per server start (it never changes)
let known: string | null = null;

export async function secret(): Promise<string> {
  if (known) return known;
  // Prefer a server-only env var, so the key that signs cookies and hashes Google ids lives OUTSIDE the database —
  // a stolen DB alone then can't forge sessions or reverse those hashes. Set APP_SECRET to a long random string.
  const fromEnv = process.env.APP_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 32) return (known = fromEnv);
  // Loud warning: in production the key should live OUTSIDE the database (see .env.example). Falling back to the DB
  // means a stolen database holds the key next to the ciphertext it decrypts.
  if (process.env.NODE_ENV === "production") console.warn("[security] APP_SECRET is unset or under 32 chars — the signing/encryption key is falling back to the DATABASE. Set APP_SECRET on the host.");
  // Fallback for existing deployments with no APP_SECRET set: a secret kept in the DB (the old behaviour).
  const row = await db.select().from(settings).where(eq(settings.key, "cookie_secret")).get();
  if (row) return (known = row.value);
  const value = randomBytes(32).toString("hex");
  await db.insert(settings).values({ key: "cookie_secret", value }).onConflictDoNothing().run();
  return (known = (await db.select().from(settings).where(eq(settings.key, "cookie_secret")).get())!.value);
}

export function hash(plain: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(plain, salt, 32).toString("hex")}`;
}

export function verify(plain: string, stored: string | null | undefined): boolean {
  if (!stored) return false;
  const [salt, hex] = stored.split(":");
  if (!salt || !hex) return false;
  const attempt = scryptSync(plain, salt, 32);
  const want = Buffer.from(hex, "hex");
  return attempt.length === want.length && timingSafeEqual(attempt, want);
}

export async function sign(value: string): Promise<string> {
  return createHmac("sha256", await secret()).update(value).digest("hex");
}

export async function signedEquals(value: string, signature: string): Promise<boolean> {
  const good = await sign(value);
  return signature.length === good.length && timingSafeEqual(Buffer.from(signature), Buffer.from(good));
}

/** Recognise an outside account id (Google) later, without ever storing the id itself */
export async function keyedHash(value: string): Promise<string> {
  return createHmac("sha256", await secret()).update(`id:${value}`).digest("hex");
}

// ── Encryption at rest, for the few things we must be able to read back but a stolen DB must not reveal ──
// (a student's own words — what they taught Gloam). AES-256-GCM with a key derived from the server secret, so a
// database dump WITHOUT APP_SECRET is just noise. GCM also authenticates: tampering fails to decrypt instead of
// returning garbage. Format: iv:tag:ciphertext (all hex).
let atRestKey: Buffer | null = null;
async function fieldKey(): Promise<Buffer> {
  return (atRestKey ??= scryptSync(await secret(), "protege:at-rest:v1", 32));
}

export async function sealField(plain: string): Promise<string> {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", await fieldKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `${iv.toString("hex")}:${cipher.getAuthTag().toString("hex")}:${enc.toString("hex")}`;
}

/** Decrypt a sealed field. Returns null if it's missing, malformed, or has been tampered with. */
export async function openField(sealed: string | null | undefined): Promise<string | null> {
  if (!sealed) return null;
  const [ivh, tagh, ench] = sealed.split(":");
  if (!ivh || !tagh || !ench) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", await fieldKey(), Buffer.from(ivh, "hex"));
    decipher.setAuthTag(Buffer.from(tagh, "hex"));
    return Buffer.concat([decipher.update(Buffer.from(ench, "hex")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

// No look-alike characters (0/O, 1/I/L), so codes are easy to read off a projector or say out loud
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function randomCode(groups = 3, size = 4): string {
  return Array.from({ length: groups }, () => Array.from({ length: size }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")).join("-");
}
