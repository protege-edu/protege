import type { Metadata } from "next";
import { Tether } from "@/components/arcade/tether/Tether";

export const metadata: Metadata = { title: "Tether · Protégé arcade" };

export default function TetherPage() {
  return <Tether />;
}
