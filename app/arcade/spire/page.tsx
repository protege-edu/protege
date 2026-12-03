import type { Metadata } from "next";
import { Spire } from "@/components/arcade/spire/Spire";

export const metadata: Metadata = { title: "Spire · Protégé arcade" };

export default function SpirePage() {
  return <Spire />;
}
