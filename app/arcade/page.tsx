import type { Metadata } from "next";
import { ArcadeHome } from "@/components/arcade/ArcadeHome";

export const metadata: Metadata = { title: "Arcade · Protégé" };

/** The arcade home — a shelf of games, all pure fun, no teaching. */
export default function ArcadePage() {
  return <ArcadeHome />;
}
