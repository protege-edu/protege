"use client";

import { useRouter } from "next/navigation";
import { Overworld } from "@/components/world/Overworld";

/**
 * W3 prototype: the walkable valley, open to anyone (like /practice) so it can be played and tested. Entering a
 * shrine drops into the lesson for now; the home folds into this world once the mechanic is proven.
 */
export default function WorldPage() {
  const router = useRouter();
  return (
    <div data-age-style="senior" lang="en" className="h-dvh bg-bg text-ink">
      <Overworld onEnter={() => router.push("/practice")} />
    </div>
  );
}
