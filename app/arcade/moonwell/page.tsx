import type { Metadata } from "next";
import { Moonwell } from "@/components/arcade/moonwell/Moonwell";

export const metadata: Metadata = { title: "Moonwell · Protégé arcade" };

export default function MoonwellPage() {
  return <Moonwell />;
}
