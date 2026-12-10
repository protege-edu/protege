import type { Metadata } from "next";
import { TheTell } from "@/components/tell/TheTell";

export const metadata: Metadata = {
  title: "The Tell · Protégé",
  description: "Gloam has a stubborn opinion today. Break it in one sentence.",
};

// the public, no-login daily — anyone can play today's take
export default function TellPage() {
  return <TheTell />;
}
