import type { Metadata } from "next";
import { Dart } from "@/components/arcade/dart/Dart";

export const metadata: Metadata = { title: "Dart · Protégé arcade" };

export default function DartPage() {
  return <Dart />;
}
