"use client";

import { useRouter } from "next/navigation";
import { Overworld } from "@/components/world/Overworld";

/**
 * Bridges the world to the real teach flow: each shrine maps to one of the student's assigned lessons (in order);
 * stepping into it starts that lesson at /play/[id]. If a shrine has no lesson yet (or nobody's signed in), it
 * falls back to the built-in lesson so the world stays playable by anyone, like /practice. Chests, the cave, the
 * door and the shadow-doubt aren't their own content yet, so for now they open the same first lesson — loot, a
 * region and a fight land when those systems are wired.
 */
export function WorldClient({ lessons, fallback }: { lessons: { id: string; title: string }[]; fallback: string }) {
  const router = useRouter();

  // the three shrines, in world order, take the first three assigned lessons
  const shrineLesson: Record<string, string | undefined> = { p1: lessons[0]?.id, p2: lessons[1]?.id, p3: lessons[2]?.id };

  const onEnter = (placeId: string) => {
    const lessonId = shrineLesson[placeId] ?? lessons[0]?.id ?? fallback;
    router.push(`/play/${encodeURIComponent(lessonId)}`);
  };

  return <Overworld onEnter={onEnter} />;
}
