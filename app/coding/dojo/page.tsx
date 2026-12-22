import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DirectorDashboard } from "@/components/coding/DirectorDashboard";
import { DojoAuth } from "@/components/coding/DojoAuth";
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
    <Suspense fallback={<Shell><p className="mt-20 text-[#9fb2a8]">Loading your dojo…</p></Shell>}>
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
  return (
    <main className="relative min-h-dvh overflow-hidden text-[#e8ede3]" style={{ background: "radial-gradient(90% 60% at 50% -10%, #16261f 0%, #0d1613 55%)", fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}>
      <div className="relative mx-auto max-w-[920px] px-6 py-14 sm:px-10 sm:py-20">
        <p className="font-[family-name:var(--font-fraunces)] text-lg font-semibold tracking-tight text-[#e8ede3]">Protégé</p>
        {children}
      </div>
    </main>
  );
}
