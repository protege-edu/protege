import type { Metadata } from "next";
import { Nightsong } from "@/components/arcade/nightsong/Nightsong";

export const metadata: Metadata = { title: "Nightsong · Protégé arcade" };

export default function NightsongPage() {
  return <Nightsong />;
}
