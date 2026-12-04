import type { Metadata } from "next";
import { Vigil } from "@/components/arcade/vigil/Vigil";

export const metadata: Metadata = { title: "Vigil · Protégé arcade" };

export default function VigilPage() {
  return <Vigil />;
}
