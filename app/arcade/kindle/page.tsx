import type { Metadata } from "next";
import { Kindle } from "@/components/arcade/kindle/Kindle";

export const metadata: Metadata = { title: "Kindle · Protégé arcade" };

export default function KindlePage() {
  return <Kindle />;
}
