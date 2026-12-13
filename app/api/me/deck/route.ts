import { keepsakesOf } from "@/lib/keepsake/store";
import { currentStudent } from "@/lib/student/auth";

/**
 * The student's DECK for the game built on the memory moat: every idea they've taught Gloam clearly, as a playable
 * piece (the idea's name + a deterministic shape seed + how it was won). This is the un-clonable part — a deck made
 * of what THIS student taught. We send only the idea NAMES and seeds, never the student's raw words (those stay
 * encrypted server-side; Gloam's in-game callbacks that quote them are generated on the server).
 */
export async function GET() {
  const me = await currentStudent();
  if (!me) return Response.json({ error: "Join your class first." }, { status: 401 });
  return Response.json({ deck: await keepsakesOf(me.id) });
}
