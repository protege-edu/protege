import { connection } from "next/server";
import { DEFAULT_LESSON_ID } from "@/lib/lesson";
import { currentStudent } from "@/lib/student/auth";
import { studentHome } from "@/lib/student/home";
import { WorldClient } from "./WorldClient";

/**
 * The walkable valley, open to anyone (like /practice) so it can be played and tested. A signed-in student's
 * assigned lessons become the shrines; stepping into one teaches that lesson. The home folds into this world once
 * the mechanic is proven.
 */
export default async function WorldPage() {
  await connection();
  const me = await currentStudent();
  const home = me ? await studentHome(me.id) : null;
  const lessons = (home?.lessons ?? []).map((l) => ({ id: l.id, title: l.title }));

  return (
    <div data-age-style="senior" lang="en" className="h-dvh bg-bg text-ink">
      <WorldClient lessons={lessons} fallback={DEFAULT_LESSON_ID} />
    </div>
  );
}
