import { checkBrain } from "@/lib/ai/client";

/** Is Gloam's brain running? Also warms it up. Returns only up/down — never the model name (no reason to hand a
 *  prospective attacker our exact model + provider). */
export async function GET() {
  const { online } = await checkBrain();
  return Response.json({ online });
}
