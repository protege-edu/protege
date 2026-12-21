import type { Metadata } from "next";
import { CODING_LESSONS, JR_LESSONS } from "@/lib/lesson";
import { CodingHome } from "@/components/coding/CodingHome";

export const metadata: Metadata = {
  title: "Protégé for coding centres",
  description: "Kids teach Gloam the coding idea they just learned.",
  robots: { index: false, follow: false }, // not a public page — centres bookmark it; schools never see it
};

/**
 * The coding-centre home: ONE memorable URL (protegedu.com/coding) so staff never touch a raw link.
 * NOT linked from the public homepage, so a visiting school never sees anything coding-centre.
 * See CLAUDE.md "CODING-CENTRE PROTÉGÉ". (The visual lives in the client component so Gloam + lanterns breathe.)
 */
export default function CodingPage() {
  return <CodingHome lessons={CODING_LESSONS} jrLessons={JR_LESSONS} />;
}
