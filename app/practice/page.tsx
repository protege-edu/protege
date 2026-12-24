import { connection } from "next/server";
import { Suspense } from "react";
import { GameScreen } from "@/components/game/GameScreen";
import { BUILT_IN, DEFAULT_LESSON_ID, toClientLesson } from "@/lib/lesson";
import { studentAccessParts } from "@/lib/student/access";
import { currentStudent } from "@/lib/student/auth";
import { liveAIForStudent } from "@/lib/policy/ninja-ai";
import { rewardForStudent } from "@/lib/teacher/rewards";

/** The practice lesson (anyone can try Gloam here; students in a class join at /j).
 *  `?lesson=<built-in id>` picks a specific built-in lesson (e.g. ?lesson=loops for the coding lesson).
 *  searchParams is read INSIDE the Suspense boundary (in Front), so the shell still prerenders. */
export default function Practice({ searchParams }: { searchParams: Promise<{ lesson?: string }> }) {
  return (
    // a themed full-viewport fill while the real lesson streams. It is NOT a GameScreen: the fallback must never
    // mount the teach session (that would create a stray DEFAULT-lesson session — a seasons one — bound to a
    // signed-in ninja the moment they open a coding lesson). The game fades in from black, so a plain fill is seamless.
    <Suspense fallback={<div data-age-style="senior" className="h-dvh bg-bg" />}>
      <Front searchParams={searchParams} />
    </Suspense>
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
  // scripted (no-live-AI) path — under-13 styles, and centre ninjas without recorded AI consent: the screens say
  // "a computer character", never "an AI" (the SAME decision the teach route uses to pick the engine, so they agree)
  const scripted = !(await liveAIForStudent(me ? { id: me.id, classId: me.classId } : null, lesson.ageStyle));
  // set the real lesson's age style here (a JR lesson is "little", not the senior fallback) so its bright world + UX apply
  return (
    <div data-age-style={lesson.ageStyle} lang={lesson.language ?? "en"}>
      <GameScreen lesson={lesson} account={me ? "student" : "guest"} access={me ? await studentAccessParts(me.id) : null} reward={reward} scripted={scripted} />
    </div>
  );
}
