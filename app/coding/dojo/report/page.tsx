import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { ResultsReport } from "@/components/coding/ResultsReport";
import { Wordmark } from "@/components/ui/Logo";
import { currentTeacher } from "@/lib/teacher/auth";
import { centreReport } from "@/lib/coding/report";

export const metadata: Metadata = {
  title: "Centre results report",
  description: "A one-page summary of how your dojo is using Protégé.",
  robots: { index: false, follow: false }, // coding-centre only, never public
};

/**
 * THE CENTRE RESULTS REPORT (coding-centre — the HQ evidence, see CODING-CENTRE.md "GO-TO-MARKET PLAN").
 * A printable one-pager a director attaches to the HQ email. The teacher read + aggregation run INSIDE a
 * Suspense boundary so the page still prerenders (searchParams/cookies/connection must be inside Suspense).
 */
export default function ReportPage() {
  return (
    <Suspense fallback={<Shell>Loading your report…</Shell>}>
      <Report />
    </Suspense>
  );
}

async function Report() {
  await connection();
  const me = await currentTeacher();
  if (!me) return <SignedOut />;
  const report = await centreReport(me.id, me.name);
  const date = new Date().toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric" });
  return <ResultsReport report={report} date={date} />;
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative min-h-dvh overflow-hidden text-[#e8ede3]" style={{ background: "radial-gradient(90% 60% at 50% -10%, #16261f 0%, #0d1613 55%)", fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}>
      <div className="relative mx-auto max-w-[860px] px-6 py-14 sm:px-10 sm:py-20">
        <span className="inline-flex text-lg text-[#e8ede3]">
          <Wordmark tone="dark" />
        </span>
        <p className="mt-16 text-[#9fb2a8]">{children}</p>
      </div>
    </main>
  );
}

function SignedOut() {
  return (
    <Shell>
      You need to sign in as a director to see your centre&rsquo;s report.{" "}
      <Link href="/coding/dojo" className="font-semibold text-[#e07a62] underline-offset-4 hover:underline">
        Go to your dojo
      </Link>
      .
    </Shell>
  );
}
