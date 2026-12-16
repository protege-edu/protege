import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Vesper, type Idea } from "@/components/gloam-rpg/Vesper";
import { softenStale } from "@/lib/keepsake/store";
import { dreamMemoriesOf } from "@/lib/student/home";
import { currentStudent } from "@/lib/student/auth";

export const metadata: Metadata = { title: "Vesper · Protégé" };

/** Vesper: when Gloam sleeps the dark comes, built from what it half-understands; you break each nightmare by
 *  WIELDING the ideas you taught it (pick which fit, say how they connect). The deck is your taught ideas. */
export default function DreamPage() {
  return (
    <Suspense fallback={<div className="h-dvh bg-[#05040c]" />}>
      <Dream />
    </Suspense>
  );
}

async function Dream() {
  // always per student, never built ahead of time
  await connection();
  const me = await currentStudent();
  if (!me) redirect("/join");
  const deck: Idea[] = (await dreamMemoriesOf(me.id)).map((k) => ({
    conceptId: k.conceptId,
    concept: k.concept,
    seed: k.seed,
    steadiness: softenStale(k.steadiness, k.lastTended),
  }));
  return <Vesper deck={deck} />;
}
