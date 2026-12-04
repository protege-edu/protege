import type { Metadata } from "next";
import { Plunge } from "@/components/arcade/plunge/Plunge";

export const metadata: Metadata = { title: "Plunge · Protégé arcade" };

export default function PlungePage() {
  return <Plunge />;
}
