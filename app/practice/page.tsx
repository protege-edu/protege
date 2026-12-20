import { connection } from "next/server";
import { Suspense } from "react";
import { GameScreen } from "@/components/game/GameScreen";
import { BUILT_IN, DEFAULT_LESSON_ID, toClientLesson } from "@/lib/lesson";
import { studentAccessParts } from "@/lib/student/access";
import { currentStudent } from "@/lib/student/auth";

/** The practice lesson (anyone can try Gloam here; students in a class join at /j).
 *  `?lesson=<built-in id>` picks a specific built-in lesson (e.g. ?lesson=loops for the coding lesson). */
export default async function Practice({ searchParams }: { searchParams: Promise<{ lesson?: string }> }) {
  const { lesson: id } = await searchParams;
  const lesson = toClientLesson(id && BUILT_IN[id] ? BUILT_IN[id] : BUILT_IN[DEFAULT_LESSON_ID]);
  return (
    // The age style is on the page from the very first paint, so there's no flash of the wrong theme
    <div data-age-style={lesson.ageStyle} lang={lesson.language ?? "en"}>
      <Suspense fallback={<GameScreen lesson={lesson} account="guest" />}>
        <Front lesson={lesson} />
      </Suspense>
    </div>
  );
}

async function Front({ lesson }: { lesson: ReturnType<typeof toClientLesson> }) {
  await connection();
  const me = await currentStudent();
  return <GameScreen lesson={lesson} account={me ? "student" : "guest"} access={me ? await studentAccessParts(me.id) : null} />;
}
