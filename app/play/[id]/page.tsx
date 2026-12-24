import { connection } from "next/server";
import { Suspense } from "react";
import { GameScreen } from "@/components/game/GameScreen";
import { LostScreen } from "@/components/lost/LostScreen";
import { lostFor } from "@/components/lost/who";
import { toClientLesson } from "@/lib/lesson";
import { studentAccessParts } from "@/lib/student/access";
import { currentStudent } from "@/lib/student/auth";
import { liveAIForStudent } from "@/lib/policy/ninja-ai";
import { getApprovedLesson, playedBy } from "@/lib/teacher/lessons";

/**
 * Play any APPROVED lesson. A signed-in student plays it as themselves (their class's lesson, their own
 * session on any Chromebook); a teacher uses this to try their own lessons. A draft, or a lesson that was
 * taken down, gets the lost page ("this lesson isn't here anymore").
 */
export default function Page({ params }: PageProps<"/play/[id]">) {
  return (
    // a themed full-viewport fill while the lesson streams, so the route never flashes the bare body through
    <Suspense fallback={<div data-age-style="senior" className="h-dvh bg-bg" />}>
      <Lesson params={params} />
    </Suspense>
  );
}

async function Lesson({ params }: { params: PageProps<"/play/[id]">["params"] }) {
  const { id } = await params;
  const approved = await getApprovedLesson(decodeURIComponent(id));
  await connection();
  if (!approved) return <LostScreen kind="gone" {...await lostFor()} />;
  const me = await currentStudent();
  const lesson = await playedBy(approved, me?.id);
  // scripted (no-live-AI) path → the screens say "a computer character", not "an AI" (matches the teach route)
  const scripted = !(await liveAIForStudent(me ? { id: me.id, classId: me.classId } : null, lesson.ageStyle));
  return (
    <div data-age-style={lesson.ageStyle} lang={lesson.language ?? "en"}>
      <GameScreen lesson={toClientLesson(lesson)} account={me ? "student" : "preview"} access={me ? await studentAccessParts(me.id) : null} scripted={scripted} />
    </div>
  );
}
