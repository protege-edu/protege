import type { Metadata } from "next";
import { Ember } from "@/components/arcade/Ember";

export const metadata: Metadata = { title: "Ember · Protégé arcade" };

/** The arcade — pure fun, no teaching. One game, Ember, done well. */
export default function ArcadePage() {
  return <Ember />;
}
