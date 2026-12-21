import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { DirectorDashboard } from "@/components/coding/DirectorDashboard";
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
  if (!me) return <SignedOut />;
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

/** Not signed in: the director onboarding — how a centre sets up and how ninjas join. */
function SignedOut() {
  return (
    <Shell>
      <h1 className="mt-14 max-w-[20ch] font-[family-name:var(--font-fraunces)] text-4xl leading-[1.08] font-semibold tracking-tight text-[#e8ede3] sm:text-[3rem]">
        Set up your <span className="text-[#f4b740]">dojo.</span>
      </h1>
      <p className="mt-5 max-w-[56ch] text-lg leading-relaxed text-[#9fb2a8]">
        A director signs in once and creates a dojo. Each dojo gets a code you put on the laptops. Ninjas join with that code, a nickname, and a secret picture key — no emails, nicknames only.
      </p>

      <ol className="mt-10 space-y-3.5">
        {[
          { n: "1", t: "Director signs in", d: "Create a centre account (or add senseis to yours) in the centre tools." },
          { n: "2", t: "Make a dojo, get its code", d: "A dojo is a group of ninjas. Its join code is what goes on the laptops." },
          { n: "3", t: "Ninjas join and check in", d: "They join at protegedu.com/join with the code + a nickname + picture key, then teach Gloam after each level." },
        ].map((s) => (
          <li key={s.n} className="flex gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <span className="font-[family-name:var(--font-fraunces)] text-2xl font-semibold text-[#f4b740] tabular-nums">{s.n}</span>
            <span>
              <span className="block font-[family-name:var(--font-fraunces)] text-lg font-semibold text-[#e8ede3]">{s.t}</span>
              <span className="mt-1 block text-[15px] leading-relaxed text-[#9fb2a8]">{s.d}</span>
            </span>
          </li>
        ))}
      </ol>

      <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link href="/teacher" className="rounded-xl bg-[#f4b740] px-6 py-3.5 text-base font-bold text-[#2a1e08] transition-transform hover:scale-[1.02]">
          Director sign-in →
        </Link>
        <Link href="/coding" className="text-sm font-bold text-[#7e8f86] underline-offset-4 transition-colors hover:text-[#cfe0d6] hover:underline">
          see the lessons
        </Link>
      </div>
    </Shell>
  );
}
