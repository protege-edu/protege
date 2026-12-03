import type { Metadata } from "next";
import { Constellation } from "@/components/arcade/constellation/Constellation";

export const metadata: Metadata = { title: "Constellation · Protégé arcade" };

export default function ConstellationPage() {
  return <Constellation />;
}
