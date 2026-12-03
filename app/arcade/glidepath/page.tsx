import type { Metadata } from "next";
import { Glidepath } from "@/components/arcade/glidepath/Glidepath";

export const metadata: Metadata = { title: "Glidepath · Protégé arcade" };

export default function GlidepathPage() {
  return <Glidepath />;
}
