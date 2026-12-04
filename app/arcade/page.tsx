import type { Metadata } from "next";
import { ArcadeWorld } from "@/components/arcade/ArcadeWorld";

export const metadata: Metadata = { title: "Arcade · Protégé" };

/** The arcade home — an explorable dark-castle world; walk Gloam to a game-station and step in. */
export default function ArcadePage() {
  return <ArcadeWorld />;
}
