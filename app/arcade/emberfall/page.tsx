import type { Metadata } from "next";
import { Emberfall } from "@/components/arcade/emberfall/Emberfall";

export const metadata: Metadata = { title: "Emberfall · Protégé arcade" };

export default function EmberfallPage() {
  return <Emberfall />;
}
