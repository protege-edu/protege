import type { Metadata } from "next";
import { CODING_LESSONS } from "@/lib/lesson";
import { NinjaCheckin } from "@/components/coding/NinjaCheckin";

export const metadata: Metadata = {
  title: "Ninja check-in",
  description: "Finished a level? Teach Gloam what it was about.",
  robots: { index: false, follow: false }, // coding-centre only, never public
};

/**
 * The ninja check-in (coding-centre spine — see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * A kid taps "I finished a level" and teaches Gloam that level's idea; their level is
 * remembered on the laptop and auto-advances. The lessons map to the built-in CODING curriculum.
 */
export default function NinjaCheckinPage() {
  return <NinjaCheckin lessons={CODING_LESSONS} />;
}
