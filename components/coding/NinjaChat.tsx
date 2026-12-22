"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ChatLine } from "@/lib/teacher/dojo";
import { Sheet } from "@/components/ui/Sheet";

/**
 * A sensei/director reading one ninja's chat with Gloam (coding-centre — compliance: staff can read any chat).
 * Read-only, nicknames only. Uses the SAME light "field journal" product theme as the director dashboard
 * (data-theme="teacher"), so every management surface is consistent. The ninja's lines sit on the right, Gloam's
 * on the left, like a conversation.
 */
export function NinjaChat({ nickname, chat, backTo }: { nickname: string; chat: ChatLine[]; backTo: string }) {
  const router = useRouter();
  return (
    <div data-theme="teacher" className="min-h-dvh bg-[var(--t-bg)]">
      <div className="mx-auto w-full max-w-[760px] px-5 pb-20 sm:px-8">
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line py-4">
          <Link href="/coding/dojo" className="inline-flex min-h-11 items-center" aria-label="Protégé, home" data-brand>
            <span className="font-[family-name:var(--font-fraunces)] text-lg font-semibold tracking-tight text-ink">Protégé</span>
          </Link>
          <button type="button" onClick={() => router.push(backTo)} className="min-h-11 rounded-md px-3 text-sm font-bold text-ink-dim hover:text-ink">
            Back to the dojo
          </button>
        </header>

        <section className="mt-8">
          <h1 className="font-[family-name:var(--font-fraunces)] text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {nickname}&apos;s chat with Gloam
          </h1>
          <p className="mt-2 text-md text-ink-dim">Everything {nickname} and Gloam have said, oldest first. Read-only.</p>
        </section>

        <div className="mt-8">
          <Sheet tone="day" radius={18} className="w-full" bodyClassName="p-4 sm:p-6">
            {chat.length === 0 ? (
              <p className="py-6 text-center text-md text-ink-dim">{nickname} hasn&apos;t taught Gloam anything yet.</p>
            ) : (
              <ul className="space-y-3">
                {chat.map((m, i) => {
                  const mine = m.from === "student";
                  return (
                    <li key={i} className={mine ? "flex justify-end" : "flex justify-start"}>
                      <div className={`max-w-[80%] rounded-2xl border px-4 py-2.5 text-[15px] leading-relaxed text-ink ${mine ? "border-[var(--t-accent)]/30 bg-[var(--t-accent)]/10" : "border-line bg-chip"}`}>
                        <span className={`mb-0.5 block text-[11px] font-bold tracking-wide uppercase ${mine ? "text-[var(--t-accent)]" : "text-ink-dim"}`}>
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
    </div>
  );
}
