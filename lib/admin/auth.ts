import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { clear, readSigned, setSigned } from "@/lib/auth/cookies";
import { forbidden, sameOrigin } from "@/lib/auth/request";

/**
 * The admin dashboard's own lock — a single hard password, separate from any teacher account, so only whoever runs
 * this Protégé can open /admin. The password lives ONLY in the ADMIN_PASSWORD env var (set it on Vercel; never
 * committed, never sent to a browser). A correct password sets a signed, httpOnly cookie for a week.
 */

const COOKIE = "protege_admin";

/** Is an admin password configured at all? (If not, the gate stays shut and says so.) */
export function adminConfigured(): boolean {
  return !!process.env.ADMIN_PASSWORD;
}

/** Constant-time check of a submitted password against ADMIN_PASSWORD (hashed first, so length never leaks). */
export function passwordOk(attempt: string): boolean {
  const real = process.env.ADMIN_PASSWORD;
  if (!real) return false;
  const h = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(h(attempt), h(real));
}

export async function signInAdmin(request?: Request): Promise<void> {
  await setSigned(COOKIE, "ok", 7, request);
}
export async function signOutAdmin(): Promise<void> {
  await clear(COOKIE);
}
export async function isAdmin(): Promise<boolean> {
  return (await readSigned(COOKIE)) === "ok";
}

/** Gate an admin API route: same-origin + a valid admin cookie, or a Response to return. */
export async function requireAdmin(request: Request): Promise<Response | null> {
  if (!sameOrigin(request)) return forbidden();
  if (!(await isAdmin())) return Response.json({ error: "Admin only. Open /admin and sign in." }, { status: 401 });
  return null;
}
