import type { Metadata } from "next";
import { CodingPrivacy } from "@/components/coding/CodingPrivacy";

export const metadata: Metadata = {
  title: "Privacy at your centre",
  description: "What Protégé keeps, and doesn't, in plain language (PIPEDA).",
  robots: { index: false, follow: false }, // coding-centre only, never public
};

/**
 * The coding-centre PIPEDA privacy note (coding-centre spine, see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * A plain-language, printable note a centre shows or hands to families. Claims mirror docs/board/*.
 */
export default function CodingPrivacyPage() {
  return <CodingPrivacy />;
}
