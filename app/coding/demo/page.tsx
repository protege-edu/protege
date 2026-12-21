import type { Metadata } from "next";
import { CODING_LESSONS } from "@/lib/lesson";
import { CodingDemo } from "@/components/coding/CodingDemo";

export const metadata: Metadata = {
  title: "See Protégé in two minutes",
  description: "No sign-in: pick a coding idea, teach Gloam, and see the family note.",
  robots: { index: false, follow: false }, // coding-centre only, never public
};

/**
 * THE 2-MINUTE "SHOW MY MANAGER" DEMO (coding-centre — see CODING-CENTRE.md "GO-TO-MARKET PLAN").
 * No account, one obvious path: pick a lesson → teach Gloam (/practice) → the parent note shows up. Static
 * (no cookies/searchParams), so no Suspense needed. /practice itself reads ?lesson= inside its own Suspense.
 */
export default function CodingDemoPage() {
  return <CodingDemo lessons={CODING_LESSONS} />;
}
