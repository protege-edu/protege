import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DirectorDashboard } from "@/components/coding/DirectorDashboard";
import { DojoAuth } from "@/components/coding/DojoAuth";
import { Wordmark } from "@/components/ui/Logo";
import { currentTeacher } from "@/lib/teacher/auth";
import { dojoRoster } from "@/lib/teacher/dojo";
import { earnedToday, getReward } from "@/lib/teacher/rewards";
import { schoolFor } from "@/lib/teacher/schools";

export const metadata: Metadata = {
  title: "Your dojo",
  description: "Every ninja's belt and level, at a glance.",
  robots: { index: false, follow: false }, // coding-centre only, never public
};

/**
 * The director dashboard (coding-centre spine — see CLAUDE.md "CODING-CENTRE PROTÉGÉ" + CODING-CENTRE.md "BUILD 2").
 * A director (reused teacher, kind 'centre') signs in and sees their dojos (reused classes) and every ninja's belt
 * + level. Signed-out (or a school teacher who wandered here) shows the coding sign-up/sign-in — NEVER the school
 * /teacher flow. The teacher read is INSIDE a Suspense boundary so the page still prerenders.
 */
export default function DojoPage() {
  return (
    <Suspense fallback={<Shell><p className="mt-20 text-ink-dim">Loading your dojo…</p></Shell>}>
      <Dojo />
    </Suspense>
  );
}

async function Dojo() {
  await connection();
  const me = await currentTeacher();
  // signed out → the coding sign-up/sign-in; a school teacher (not a director) → their own dashboard, never dojos
  if (!me) return <DojoAuth />;
  if (me.kind !== "centre") redirect("/teacher");
  const [dojos, centre, reward, earned] = await Promise.all([
    dojoRoster(me.id),
    schoolFor(me.schoolId),
    getReward(me.schoolId),
    earnedToday(me.id, me.schoolId),
  ]);
  return <DirectorDashboard director={me.name} dojos={dojos} senseiCode={centre?.staffCode ?? null} reward={reward} earned={earned} />;
}

function Shell({ children }: { children: React.ReactNode }) {
  // the SAME light "field journal" teacher theme the director dashboard + per-dojo dashboard use (no dark flash)
  return (
    <div data-theme="teacher" className="min-h-dvh" style={{ background: "var(--t-bg)" }}>
      <div className="mx-auto max-w-[1100px] px-5 py-8 sm:px-8">
        <span className="inline-flex text-lg text-ink">
          <Wordmark tone="light" />
        </span>
        {children}
      </div>
    </div>
  );
}
