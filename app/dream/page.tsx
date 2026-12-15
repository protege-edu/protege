import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DreamKeep, type Memory } from "@/components/gloam-rpg/DreamKeep";
import { softenStale } from "@/lib/keepsake/store";
import { dreamMemoriesOf } from "@/lib/student/home";
import { currentStudent } from "@/lib/student/auth";

export const metadata: Metadata = { title: "The Long Dream · Protégé" };

/** The Dreamkeep: raise Gloam by teaching. Your taught ideas are the memories it dreams — crooked — and you set them
 *  straight in your own words. (Isolated at /dream while the lane game at /gloam stays live until this is play-tested.) */
export default function DreamPage() {
  return (
    <Suspense fallback={<div className="h-dvh bg-[#070611]" />}>
      <Dream />
    </Suspense>
  );
}

async function Dream() {
  // always per student, never built ahead of time
  await connection();
  const me = await currentStudent();
  if (!me) redirect("/join");
  const memories: Memory[] = (await dreamMemoriesOf(me.id)).map((k) => ({
    conceptId: k.conceptId,
    concept: k.concept,
    seed: k.seed,
    steadiness: softenStale(k.steadiness, k.lastTended),
  }));
  return <DreamKeep memories={memories} />;
}
