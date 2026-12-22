import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { DojoDashboard } from "@/components/coding/DojoDashboard";
import { DojoAuth } from "@/components/coding/DojoAuth";
import { currentTeacher } from "@/lib/teacher/auth";
import { getClass } from "@/lib/teacher/classes";
import { CODING_LESSONS } from "@/lib/lesson";

export const metadata: Metadata = {
  title: "Your dojo",
  description: "Every ninja's belt, level and check-ins, at a glance.",
  robots: { index: false, follow: false }, // coding-centre only, never public
};

/**
 * THE RICH PER-DOJO DASHBOARD (coding-centre — see CLAUDE.md "CODING-CENTRE PROTÉGÉ" + CODING-CENTRE.md).
 *
 * The SAME dashboard a school teacher sees for a class — the live board, per-ninja concept candles, the stuck
 * read, the class insights, the lesson picker — reused verbatim and worded for a coding centre (codingVocab). A
 * director (reused teacher, kind 'centre') reaches it from the dojo list at /coding/dojo. Gated so a school
 * teacher can NEVER land here (sent to /teacher) and a signed-out visitor sees the coding sign-in, never /teacher.
 * The ownership check is INSIDE a Suspense boundary so the page still prerenders.
 */
export default function DojoDashboardPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense>
      <Guarded params={params} />
    </Suspense>
  );
}

async function Guarded({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const me = await currentTeacher();
  if (!me) return <DojoAuth />;
  if (me.kind !== "centre") redirect("/teacher"); // a school teacher never sees the coding dashboard
  // only a dojo this director owns (getClass checks ownership); anything else is a 404, not someone else's data
  const { id } = await params;
  if (!id || !(await getClass(id, me.id))) notFound();
  // the SAME light "field journal" teacher theme the overview uses — one consistent director product. This only
  // wraps the coding route; the school /teacher side keeps its own app/teacher/layout.tsx, so it's untouched.
  return (
    <div data-theme="teacher" className="min-h-dvh">
      <DojoDashboard lessons={CODING_LESSONS} />
    </div>
  );
}
