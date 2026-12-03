import type { Metadata } from "next";
import { Lanternfall } from "@/components/arcade/Lanternfall";

export const metadata: Metadata = { title: "Lanternfall · Protégé arcade" };

/** The arcade — pure fun, no teaching. Lanternfall: a light-vs-shadow brawler in the night valley. */
export default function ArcadePage() {
  return <Lanternfall />;
}
