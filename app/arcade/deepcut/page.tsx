import type { Metadata } from "next";
import { DeepCut } from "@/components/arcade/deepcut/DeepCut";

export const metadata: Metadata = { title: "Deep Cut · Protégé arcade" };

export default function DeepCutPage() {
  return <DeepCut />;
}
