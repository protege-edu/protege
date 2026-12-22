"use client";

import { useRouter } from "next/navigation";
import type { ChatLine } from "@/lib/teacher/dojo";
import { CodingSky } from "./CodingSky";
import { Wordmark } from "@/components/ui/Logo";
import { Sheet } from "@/components/ui/Sheet";

/**
 * A sensei/director reading one ninja's chat with Gloam (coding-centre — compliance: staff can read any chat).
 * Read-only, nicknames only. Warm storybook idiom (CodingSky, Wordmark, Sheet, coral). The ninja's lines sit on
 * the right, Gloam's on the left, so it reads like a conversation.
 */
const INK = "#d3ddd6";
const DIM = "#8a9b91";
const CORAL = "#e07a62";

export function NinjaChat({ nickname, chat, backTo }: { nickname: string; chat: ChatLine[]; backTo: string }) {
  const router = useRouter();
  return (
    <main className="relative min-h-dvh overflow-hidden" style={{ color: INK, fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}>
      <CodingSky slashes={false} />
      <div className="relative z-10 mx-auto w-full max-w-[760px] px-6 py-9 sm:px-10 sm:py-12">
        <header className="flex items-center justify-between gap-4">
          <Wordmark tone="dark" className="text-[1.5rem]" />
          <button type="button" onClick={() => router.push(backTo)} className="text-[13px] font-semibold underline-offset-4 transition-colors hover:underline" style={{ color: DIM }}>
            back to the dojo
          </button>
        </header>

        <h1 className="mt-12 font-[family-name:var(--font-fraunces)] text-3xl font-semibold tracking-tight" style={{ color: INK }}>
          {nickname}&apos;s chat with Gloam
        </h1>
        <p className="mt-2 text-[14px]" style={{ color: DIM }}>
          Everything {nickname} and Gloam have said, oldest first. Read-only.
        </p>

        <div className="mt-8">
          <Sheet tone="night" radius={22} className="w-full" bodyClassName="p-4 sm:p-6">
            {chat.length === 0 ? (
              <p className="py-6 text-center text-[15px]" style={{ color: DIM }}>
                {nickname} hasn&apos;t taught Gloam anything yet.
              </p>
            ) : (
              <ul className="space-y-3">
                {chat.map((m, i) => {
                  const mine = m.from === "student";
                  return (
                    <li key={i} className={mine ? "flex justify-end" : "flex justify-start"}>
                      <div
                        className="max-w-[80%] rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed"
                        style={
                          mine
                            ? { background: "rgba(224,122,98,0.14)", border: "1px solid rgba(224,122,98,0.3)", color: INK }
                            : { background: "rgba(211,221,214,0.06)", border: "1px solid rgba(211,221,214,0.12)", color: INK }
                        }
                      >
                        <span className="mb-0.5 block text-[11px] font-bold tracking-wide uppercase" style={{ color: mine ? CORAL : DIM }}>
                          {mine ? nickname : m.from === "gloam" ? "Gloam" : m.from}
                        </span>
                        {m.text}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Sheet>
        </div>
      </div>
    </main>
  );
}
