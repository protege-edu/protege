import { connection } from "next/server";
import { Suspense } from "react";
import { GameScreen } from "@/components/game/GameScreen";
import { BUILT_IN, DEFAULT_LESSON_ID, toClientLesson } from "@/lib/lesson";
import { studentAccessParts } from "@/lib/student/access";
import { currentStudent } from "@/lib/student/auth";
import { rewardForStudent } from "@/lib/teacher/rewards";

/** The practice lesson (anyone can try Gloam here; students in a class join at /j).
 *  `?lesson=<built-in id>` picks a specific built-in lesson (e.g. ?lesson=loops for the coding lesson).
 *  searchParams is read INSIDE the Suspense boundary (in Front), so the shell still prerenders. */
export default function Practice({ searchParams }: { searchParams: Promise<{ lesson?: string }> }) {
  const fallback = toClientLesson(BUILT_IN[DEFAULT_LESSON_ID]);
  return (
    // the age style is on the page from the first paint (all built-ins share the senior style), so no theme flash
    <div data-age-style={fallback.ageStyle} lang={fallback.language ?? "en"}>
      <Suspense fallback={<GameScreen lesson={fallback} account="guest" />}>
        <Front searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Front({ searchParams }: { searchParams: Promise<{ lesson?: string }> }) {
  await connection();
  const { lesson: id } = await searchParams;
  const lesson = toClientLesson(id && BUILT_IN[id] ? BUILT_IN[id] : BUILT_IN[DEFAULT_LESSON_ID]);
  const me = await currentStudent();
  // coding-centre rewards: only a SIGNED-IN ninja on a CODING lesson, whose class belongs to a centre with rewards
  // ON, gets the "you earned it" screen. Null for guests, school students, non-coding lessons, or rewards-off — so
  // the school experience is completely unchanged. Presentational only; it never touches the teach-loop state.
  const reward = me && lesson.subject?.startsWith("Coding") ? await rewardForStudent(me.classId) : null;
  // set the real lesson's age style here (a JR lesson is "little", not the senior fallback) so its bright world + UX apply
  return (
    <div data-age-style={lesson.ageStyle} lang={lesson.language ?? "en"}>
      <GameScreen lesson={lesson} account={me ? "student" : "guest"} access={me ? await studentAccessParts(me.id) : null} reward={reward} />
    </div>
  );
}
