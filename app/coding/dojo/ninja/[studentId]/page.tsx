import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { NinjaChat } from "@/components/coding/NinjaChat";
import { currentTeacher } from "@/lib/teacher/auth";
import { ninjaChat } from "@/lib/teacher/dojo";

export const metadata: Metadata = {
  title: "Ninja chat",
  robots: { index: false, follow: false }, // coding-centre only, never public
};

/**
 * A sensei/director reading one ninja's chat with Gloam (coding-centre — compliance, see CODING-CENTRE.md BUILD 1).
 * Gated to a signed-in DIRECTOR (teachers.kind==='centre'); only a ninja in a dojo this director owns. The read
 * happens INSIDE a Suspense boundary so the page still prerenders. Read-only; it never touches the teach loop.
 */
export default function NinjaChatPage({ params }: { params: Promise<{ studentId: string }> }) {
  return (
    <Suspense>
      <Chat params={params} />
    </Suspense>
  );
}

async function Chat({ params }: { params: Promise<{ studentId: string }> }) {
  await connection();
  const me = await currentTeacher();
  if (!me) redirect("/coding/dojo");
  if (me.kind !== "centre") redirect("/teacher");
  const { studentId } = await params;
  const data = await ninjaChat(me.id, studentId);
  if (!data) notFound();
  return <NinjaChat nickname={data.nickname} chat={data.chat} backTo="/coding/dojo" />;
}
