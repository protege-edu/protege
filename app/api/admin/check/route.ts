import { adminConfigured, isAdmin } from "@/lib/admin/auth";

/** Is an admin password set, and is this browser already signed in? (Drives the gate.) */
export async function GET() {
  return Response.json({ configured: adminConfigured(), authed: await isAdmin() });
}
