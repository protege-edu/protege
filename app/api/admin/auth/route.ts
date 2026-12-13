import { z } from "zod";
import { adminConfigured, passwordOk, signInAdmin, signOutAdmin } from "@/lib/admin/auth";
import { clientIp, forbidden, sameOrigin, tooMany } from "@/lib/auth/request";
import { dbLimit } from "@/lib/auth/db-limit";

const Body = z.object({ password: z.string().min(1).max(200) });

/** Submit the admin password → a signed cookie for a week. Signing out: POST {} with no password. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return forbidden();
  // brute-force guard: a handful of tries per IP per 10 minutes — DB-backed, so it holds across all instances
  if (!(await dbLimit(`admin-auth:${clientIp(request)}`, 10, 10 * 60 * 1000))) return tooMany();

  const raw = await request.json().catch(() => null);
  if (raw && raw.signOut) {
    await signOutAdmin();
    return Response.json({ ok: true });
  }
  if (!adminConfigured()) return Response.json({ ok: false, error: "No admin password is set. Set ADMIN_PASSWORD on the server first." }, { status: 503 });

  const body = Body.safeParse(raw);
  if (!body.success) return Response.json({ ok: false, error: "Enter the password." }, { status: 400 });
  if (!passwordOk(body.data.password)) return Response.json({ ok: false, error: "That password is wrong." }, { status: 401 });

  await signInAdmin(request);
  return Response.json({ ok: true });
}
