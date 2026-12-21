import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DirectorDashboard } from "@/components/coding/DirectorDashboard";
import { DojoOnboarding } from "@/components/coding/DojoOnboarding";
import { currentTeacher } from "@/lib/teacher/auth";
import { dojoRoster } from "@/lib/teacher/dojo";

export const metadata: Metadata = {
  title: "Your dojo",
  description: "Every ninja's belt and level, at a glance.",
  robots: { index: false, follow: false }, // coding-centre only, never public
};

/**
 * The director dashboard (coding-centre spine — points 8 + 9, see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * A director (reused teacher) signs in and sees their dojos (reused classes) and every ninja's belt + level.
 * Signed-out shows the onboarding. The teacher read is INSIDE a Suspense boundary so the page still prerenders.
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
  if (!me) return <DojoOnboarding />;
  const dojos = await dojoRoster(me.id);
  return <DirectorDashboard director={me.name} dojos={dojos} />;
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
