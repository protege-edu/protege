"use client";

import { useEffect, useRef } from "react";
import { motion } from "motion/react";
import { getAgeStyle, type AgeStyleId } from "@/lib/age-styles";
import type { StudentHome } from "@/lib/student/home";
import { titleFor } from "@/lib/companion/titles";
import { useCalmMotion } from "@/lib/useCalmMotion";
import { Sheet } from "@/components/ui/Sheet";
import { InkButton } from "@/components/ui/InkButton";
import { KeepsakeCord } from "./KeepsakeCord";

/**
 * "Your mark on Gloam": the pride hub. The title Gloam calls you now, every title it's called you on the way up
 * (your status history), your stats, the keepsakes you've earned, and the door to your shareable card. This is
 * where "I made that" lives — proof, in one place, that you grew this creature.
 */
export function MarkDetail({ home, taught, onClose, onOpenCard }: { home: StudentHome; taught: number; onClose: () => void; onOpenCard: () => void }) {
  const style = getAgeStyle(home.ageStyle as AgeStyleId, home.language);
  const t = style.copy.home;
  const m = t.mark;
  const lower = style.voice.lowercase;
  const calm = useCalmMotion();
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    close.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus?.({ preventScroll: true });
    };
  }, [onClose]);

  const title = titleFor(taught);
  const earned = title.index >= 0 ? t.titles.slice(0, title.index + 1) : [];
  const nowTitle = title.index >= 0 ? t.titles[title.index] : null;
  const lessonsDone = home.lessons.filter((l) => l.finished).length;
  const stats = [
    { n: taught, label: m.ideas },
    { n: lessonsDone, label: m.lessons },
    { n: home.keepsakes.length, label: m.keepsakes },
  ];

  return (
    <motion.div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-labelledby="mark-title">
      <motion.div className="absolute inset-0 bg-black/45" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
      <motion.section
        className="absolute inset-y-0 right-0 flex w-full flex-col p-3 min-[56rem]:w-[min(540px,46vw)]"
        initial={calm ? false : { x: 60, opacity: 0, rotate: 1.5 }}
        animate={{ x: 0, opacity: 1, rotate: 0 }}
        exit={calm ? undefined : { x: 40, opacity: 0, transition: { duration: 0.2 } }}
        transition={{ type: "spring", stiffness: 140, damping: 20 }}
      >
        <Sheet seed="home-mark" tone="slate" radius={22} className="flex min-h-0 flex-1 flex-col">
          <div className="flex h-[calc(100dvh-24px)] flex-col">
            <div className="flex items-start justify-between px-6 pt-6 md:px-8">
              <h2 id="mark-title" className="voice text-xl text-ink" style={{ ["--casual" as string]: 1, ["--voice-weight" as string]: 800, ["--slant" as string]: -4 }}>
                {lower ? m.title.toLowerCase() : m.title}
              </h2>
              <button ref={close} onClick={onClose} aria-label="close" className="-mr-1 min-h-11 rounded-full px-3 text-sm font-bold text-ink-dim transition hover:text-ink">
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 pt-5 pb-5 md:px-8">
              {/* the title Gloam calls you now */}
              {nowTitle && (
                <>
                  <p className="text-xs font-bold tracking-wide text-ink-dim">{t.titleIntro}</p>
                  <p className="voice mt-0.5 max-w-[32ch] text-2xl leading-tight font-bold text-ink" style={{ ["--casual" as string]: 0.4, ["--slant" as string]: -4 }}>
                    {nowTitle}
                  </p>
                  {title.toNext > 0 && <p className="mt-2 max-w-[40ch] text-sm text-ink-dim">{m.next(title.toNext)}</p>}
                </>
              )}

              {/* stats */}
              <div className="mt-6 grid grid-cols-3 gap-3">
                {stats.map((s) => (
                  <div key={s.label} className="rounded-lg border border-dashed border-line px-3 py-3 text-center">
                    <div className="text-2xl font-bold tabular-nums text-ink">{s.n}</div>
                    <div className="mt-0.5 text-xs leading-tight text-ink-dim">{s.label}</div>
                  </div>
                ))}
              </div>

              {/* the title history — the climb */}
              {earned.length > 1 && (
                <div className="mt-7">
                  <h3 className="text-sm font-bold text-ink-dim">{m.called}</h3>
                  <ol className="mt-3 space-y-1.5">
                    {earned.map((name, i) => {
                      const isNow = i === earned.length - 1;
                      return (
                        <li key={i} className="flex items-center gap-2.5 text-sm">
                          <span className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: isNow ? "var(--color-lantern)" : "var(--t-line)" }} />
                          <span className={isNow ? "font-bold text-ink" : "text-ink-dim"}>{name}</span>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}

              {/* keepsakes */}
              {home.keepsakes.length > 0 && (
                <div className="mt-7">
                  <KeepsakeCord keepsakes={home.keepsakes} lowercase={lower} />
                </div>
              )}

              {/* the shareable card */}
              <div className="mt-8">
                <InkButton onClick={onOpenCard}>{t.cardButton}</InkButton>
              </div>
            </div>
          </div>
        </Sheet>
      </motion.section>
    </motion.div>
  );
}
