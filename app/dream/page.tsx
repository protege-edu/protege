import type { Metadata } from "next";
import { connection } from "next/server";
import { DreamKeep, type Memory } from "@/components/gloam-rpg/DreamKeep";
import { keepsakesOf, softenStale } from "@/lib/keepsake/store";
import { currentStudent } from "@/lib/student/auth";

export const metadata: Metadata = { title: "The Long Dream · Protégé" };

/** The Dreamkeep: raise Gloam by teaching. Your taught ideas are the memories it dreams — crooked — and you set them
 *  straight in your own words. (Isolated at /dream while the lane game at /gloam stays live until this is play-tested.) */
export default async function DreamPage() {
  await connection();
  const me = await currentStudent();
  const memories: Memory[] = me
    ? (await keepsakesOf(me.id)).map((k) => ({ conceptId: k.concept, concept: k.concept, seed: k.seed, steadiness: softenStale(k.steadiness, k.lastTended) }))
    : [];
  return <DreamKeep memories={memories} />;
}
