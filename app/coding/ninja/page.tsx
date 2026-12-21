import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { CODING_LESSONS } from "@/lib/lesson";
import { NinjaCheckin } from "@/components/coding/NinjaCheckin";
import { currentStudent } from "@/lib/student/auth";
import { getCodingLevel } from "@/lib/student/coding";

export const metadata: Metadata = {
  title: "Ninja check-in",
  description: "Finished a level? Teach Gloam what it was about.",
  robots: { index: false, follow: false }, // coding-centre only, never public
};

/**
 * The ninja check-in (coding-centre spine — see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * A signed-in ninja's level comes from the database (follows them across laptops); an anonymous visitor
 * falls back to localStorage in the component. The student read happens INSIDE a Suspense boundary (in Who)
 * so the page still prerenders — see the /practice prerender note in CLAUDE.md.
 */
export default function NinjaCheckinPage() {
  return (
    <Suspense fallback={<NinjaCheckin lessons={CODING_LESSONS} />}>
      <Who />
    </Suspense>
  );
}

async function Who() {
  await connection();
  const me = await currentStudent();
  if (!me) return <NinjaCheckin lessons={CODING_LESSONS} />;
  const level = await getCodingLevel(me.id, CODING_LESSONS.length - 1);
  return <NinjaCheckin lessons={CODING_LESSONS} signedIn initialLevel={level} ninjaName={me.nickname} />;
}
