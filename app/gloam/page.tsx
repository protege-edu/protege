import type { Metadata } from "next";
import { connection } from "next/server";
import { GloamRpg } from "@/components/gloam-rpg/GloamRpg";
import type { DeckIdea } from "@/lib/gloam-rpg/cards";
import { keepsakesOf } from "@/lib/keepsake/store";
import { currentStudent } from "@/lib/student/auth";

export const metadata: Metadata = { title: "The Long Dream · Protégé" };

/** The Gloam RPG: play the ideas YOU taught Gloam. Your deck is your learning (starter cards until you've taught some). */
export default async function GloamPage() {
  await connection();
  const me = await currentStudent();
  const deck: DeckIdea[] = me ? (await keepsakesOf(me.id)).map((k) => ({ concept: k.concept, seed: k.seed, won: k.won })) : [];
  return <GloamRpg deck={deck} />;
}
