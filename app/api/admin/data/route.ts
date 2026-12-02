import { requireAdmin } from "@/lib/admin/auth";
import { adminStats } from "@/lib/admin/stats";

// the dashboard runs several aggregate queries over all the history — give it room on Vercel
export const maxDuration = 60;

export async function GET(request: Request) {
  const gate = await requireAdmin(request);
  if (gate) return gate;
  return Response.json(await adminStats());
}
