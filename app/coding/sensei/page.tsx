import type { Metadata } from "next";
import { CODING_LESSONS } from "@/lib/lesson";
import { SenseiHome } from "@/components/coding/SenseiHome";

export const metadata: Metadata = {
  title: "Sensei training",
  description: "Practise explaining coding ideas to Gloam before your shift.",
  robots: { index: false, follow: false }, // coding-centre only, never public
};

/**
 * Sensei training mode (coding-centre spine — point 7, see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * Teen staff practise teaching Gloam the coding ideas + learn the check-in routine. Reuses the teach loop.
 */
export default function SenseiPage() {
  return <SenseiHome lessons={CODING_LESSONS} />;
}
