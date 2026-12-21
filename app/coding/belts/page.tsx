import type { Metadata } from "next";
import { CODING_LESSONS } from "@/lib/lesson";
import { BeltPath } from "@/components/coding/BeltPath";

export const metadata: Metadata = {
  title: "The belt path",
  description: "How Protégé's coding lessons map onto a centre's belts.",
  robots: { index: false, follow: false }, // coding-centre only, never public
};

/**
 * The belt path (coding-centre spine — point 3 "belt-ups", see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * Maps the built-in coding lessons onto belts; each belt is a "belt-up" ceremony. Reuses the teach loop.
 */
export default function BeltsPage() {
  return <BeltPath lessons={CODING_LESSONS} />;
}
