"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { Button, api, json } from "./kit";

interface ClassItem {
  id: string;
  students: number;
  lessons: { id: string }[];
}

/**
 * A new teacher's first run: four steps, each ticked off by actually doing it (not by pressing "next").
 * It stays on teacher home until every step is done (or the teacher hides it).
 */
export function GettingStarted({ classes, onAddClass, onDone }: { classes: ClassItem[]; onAddClass: () => void; onDone: () => void }) {
  const first = classes[0];
  const withLesson = classes.find((c) => c.lessons.length);
  const steps = [
    { done: true, title: "Make your account", body: "Done. Nice." },
    {
      done: classes.length > 0,
      title: "Make a class",
      body: "Its grade picks how Gloam talks and looks, from silly and gentle for little kids to dry and deadpan for high school.",
      action: <Button onClick={onAddClass}>Add a class</Button>,
    },
    {
      done: !!withLesson,
      title: "Give it a lesson",
      body: "Upload your notes (PDF, PowerPoint, Word or pasted text) and Gloam turns them into ideas to learn. Or start with the built-in seasons lesson.",
      action: first ? (
        <Link href={`/teacher/classes/${first.id}`} className="min-h-11 content-center rounded-md bg-accent px-4 text-sm font-bold text-accent-ink hover:bg-accent-hover">
          Open your class
        </Link>
      ) : null,
    },
    {
      done: classes.some((c) => c.students > 0),
      title: "Show the code to your class",
      body: "On your class page, press Show the code. Students go to the address, type the code, pick a nickname and secret pictures. You'll see them arrive.",
      action: withLesson ? (
        <Link href={`/teacher/classes/${withLesson.id}`} className="min-h-11 content-center rounded-md bg-accent px-4 text-sm font-bold text-accent-ink hover:bg-accent-hover">
          Go to the code
        </Link>
      ) : null,
    },
  ];
  const next = steps.findIndex((s) => !s.done);
  const allDone = next === -1;

  const hide = async () => {
    await api("/api/teacher/auth", json("POST", { action: "onboarded" }));
    onDone();
  };

  // everything done: remember it, so the checklist doesn't come back
  useEffect(() => {
    if (allDone) void api("/api/teacher/auth", json("POST", { action: "onboarded" }));
  }, [allDone]);

  return (
    <Sheet seed="getting-started" tone="day" className="mt-8 p-6">
      <section aria-labelledby="start-title">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="start-title" className="text-lg font-bold text-ink">
            {allDone ? "You're all set" : "Getting started"}
          </h2>
          <Button variant="quiet" className="border-0" onClick={() => void hide()}>
            {allDone ? "Close" : "Hide this"}
          </Button>
        </div>
        {allDone ? (
          <p className="mt-2 max-w-[60ch] text-md text-ink">Your students are in. Open your class during the lesson to see what each one has taught Gloam, and where they&apos;re stuck.</p>
        ) : (
          <ol className="mt-4 space-y-4">
            {steps.map((s, i) => (
              <li key={s.title} className="flex gap-4">
                <Tick done={s.done} current={i === next} />
                <div className="flex-1">
                  <p className={`text-md font-bold ${s.done ? "text-ink-dim line-through decoration-1" : "text-ink"}`}>{s.title}</p>
                  {i === next && (
                    <>
                      <p className="mt-1 max-w-[60ch] text-sm text-ink-dim">{s.body}</p>
                      {s.action && <div className="mt-3">{s.action}</div>}
                    </>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
        <p className="mt-5 text-sm text-ink-dim">
          New here?{" "}
          <Link href="/teacher/help" className="font-bold text-ink underline underline-offset-4">
            How Protégé works
          </Link>
        </p>
      </section>
    </Sheet>
  );
}

/** A neutral checklist mark: a filled accent check when the step is done, a ring on the step you're on, a faint
 *  ring for the rest. Deliberately NOT a candle/flame — gold is reserved for a student's understanding, never for
 *  ticking off a setup step. */
function Tick({ done, current }: { done: boolean; current: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-label={done ? "done" : current ? "next" : "not yet"} role="img" className="mt-0.5 shrink-0">
      {done ? (
        <>
          <circle cx="12" cy="12" r="10" fill="var(--color-accent)" />
          <path d="M7.4 12.4 L10.5 15.4 L16.6 8.7" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : current ? (
        <circle cx="12" cy="12" r="9" fill="none" stroke="var(--color-accent)" strokeWidth="2.4" />
      ) : (
        <circle cx="12" cy="12" r="9" fill="none" stroke="var(--t-line)" strokeWidth="2" opacity="0.6" />
      )}
    </svg>
  );
}
