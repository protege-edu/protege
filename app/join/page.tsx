import { connection } from "next/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { readSigned } from "@/lib/auth/cookies";
import { JoinScreen } from "@/components/join/JoinScreen";
import { classPreview, currentStudent } from "@/lib/student/auth";
import { signedInGoesToMyGloam } from "@/lib/student/join";
import { classByCode } from "@/lib/teacher/classes";

/**
 * Students join their class here. The teacher's QR code opens /join?code=GLOW-42 (straight in).
 * Coming back from "Continue with Google" as a new student: /join?class=<id>&google=1 (pick a nickname).
 */
export default function Page({ searchParams }: PageProps<"/join">) {
  return (
    <Suspense fallback={<div className="h-dvh bg-[#0d1613]" />}>
      <Join searchParams={searchParams} />
    </Suspense>
  );
}

async function Join({ searchParams }: { searchParams: PageProps<"/join">["searchParams"] }) {
  await connection();
  const q = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  // already signed in on this device: straight to their Gloam (?switch lets someone else sign in),
  // unless the link is for ANOTHER class (a student in two classes, or a shared Chromebook): then join that one.
  // a code that was given but matches no class must NOT send them to /me — it has to show "that code isn't a
  // class", or a random/typo'd code would silently drop a signed-in student into whatever class they're in.
  const me = await currentStudent();
  const code = one(q.code);
  const linked = code ? await classByCode(code) : null;
  if (signedInGoesToMyGloam({ myClassId: me?.classId ?? null, codeGiven: !!code, linkedClassId: linked?.id ?? null, switching: one(q.switch) !== undefined })) redirect("/me");
  let googleFor = undefined;
  if (one(q.google) === "1") {
    const pending = await readSigned("protege_google_pending");
    const classId = pending?.split("~")[0];
    if (classId && classId === one(q.class)) googleFor = await classPreview(classId) ?? undefined;
  }
  // before a class is found: the browser's language, if it's one Gloam speaks
  const guess = (await headers()).get("accept-language")?.toLowerCase().startsWith("fr") ? "fr" : "en";
  // CODING-CENTRE: a ninja arriving from a dojo (?dojo=1) sees dojo/ninja/sensei words from the first screen,
  // before the code resolves. A school join (no flag) is unchanged.
  const coding = one(q.dojo) === "1";
  return <JoinScreen initialCode={one(q.code)} googleFor={googleFor} guess={guess} coding={coding} />;
}
