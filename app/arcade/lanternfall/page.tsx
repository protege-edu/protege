import type { Metadata } from "next";
import { Lanternfall } from "@/components/arcade/Lanternfall";

export const metadata: Metadata = { title: "Lanternfall · Protégé arcade" };

export default function LanternfallPage() {
  return <Lanternfall />;
}
