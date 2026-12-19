"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { styleForGrade } from "@/lib/age-styles";
import { Button, Shell, StatusPill, api, gradeLabel, json, useTeacher } from "./kit";
import { GettingStarted } from "./GettingStarted";
import { YourSchool } from "./YourSchool";

interface ClassItem {
  id: string;
  name: string;
  grade: number;
  students: number;
  /** in the order students see them; latest = the one given most recently */
  lessons: { id: string; title: string; latest: boolean }[];
}
interface LessonItem {
  id: string;
  title: string;
  grade: number;
  status: string;
  sourceName: string | null;
  builtIn?: boolean;
  unitId: string | null;
  position: number | null;
  progress?: string;
}
interface UnitItem {
  id: string;
  title: string;
  sourceName: string | null;
  grade: number;
  lessons: number;
  approved: number;
  toReview: number;
  waiting: number;
  failed: number;
}

/** The teacher's home: classes first (that's what they open during class), then lessons. */
export function TeacherHome() {
  const [classes, setClasses] = useState<ClassItem[] | null>(null);
  const [lessons, setLessons] = useState<LessonItem[] | null>(null);
  const [units, setUnits] = useState<UnitItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [grade, setGrade] = useState(9);
  const [language, setLanguage] = useState<"en" | "fr">("en");
  const teacher = useTeacher();
  const [setupDone, setSetupDone] = useState(false);

  const load = useCallback(async () => {
    const [c, l, u] = await Promise.all([api<ClassItem[]>("/api/teacher/classes"), api<LessonItem[]>("/api/teacher/lessons"), api<UnitItem[]>("/api/teacher/units")]);
    if (!c.ok) return setError(c.error);
    if (!l.ok) return setError(l.error);
    setClasses(c.data);
    setLessons(l.data);
    if (u.ok) setUnits(u.data);
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
    // keep "Gloam is reading…" lessons up to date
    const t = setInterval(load, 6000);
    return () => clearInterval(t);
  }, [load]);

  const addClass = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await api("/api/teacher/classes", json("POST", { name, grade, language }));
    if (!res.ok) return setError(res.error);
    setAdding(false);
    setName("");
    void load();
  };

  return (
    <Shell>
      {error && (
        <p role="alert" className="mt-6 rounded-md bg-[#f3d6d6] px-4 py-3 text-sm font-bold text-[#7a2330]">
          {error}
        </p>
      )}

      {teacher && !teacher.schoolId && !teacher.owner && <TrialBanner onConnected={load} />}

      {teacher && !teacher.onboardedAt && !setupDone && classes && (
        <GettingStarted classes={classes} onAddClass={() => setAdding(true)} onDone={() => setSetupDone(true)} />
      )}

      <section className="mt-8" aria-labelledby="classes-title">
        <div className="flex items-end justify-between gap-4">
          <h2 id="classes-title" className="text-lg font-bold text-ink">
            Your classes
          </h2>
          {!adding && (
            <Button variant="quiet" onClick={() => setAdding(true)}>
              Add a class
            </Button>
          )}
        </div>

        {adding && (
          <form onSubmit={addClass} className="mt-4 flex flex-wrap items-end gap-3 rounded-md border border-line bg-panel p-4">
            <label className="flex flex-col gap-1 text-sm font-bold text-ink">
              Class name
              <input value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="Science 9, period 2" className="min-h-11 w-64 rounded-md border border-line bg-bg px-3 font-normal" />
            </label>
            <label className="flex flex-col gap-1 text-sm font-bold text-ink">
              Grade
              <select value={grade} onChange={(e) => setGrade(Number(e.target.value))} className="min-h-11 rounded-md border border-line bg-bg px-3 font-normal">
                {Array.from({ length: 13 }, (_, g) => (
                  <option key={g} value={g}>
                    {gradeLabel(g)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-bold text-ink">
              Language
              <select value={language} onChange={(e) => setLanguage(e.target.value as "en" | "fr")} className="min-h-11 rounded-md border border-line bg-bg px-3 font-normal">
                <option value="en">English</option>
                <option value="fr">Français</option>
              </select>
            </label>
            <Button type="submit" disabled={!name.trim()}>
              Create class
            </Button>
            <p className="w-full text-sm text-ink-dim" aria-live="polite">
              <span className="font-bold text-ink">{styleForGrade(grade).label}:</span> {styleForGrade(grade).teacherBlurb}
            </p>
            <Button variant="quiet" className="border-0" onClick={() => setAdding(false)}>
              Cancel
            </Button>
          </form>
        )}

        <ul className="mt-4 divide-y divide-line border-y border-line">
          {classes?.length === 0 && <li className="py-6 text-sm text-ink-dim">No classes yet. Add one to see your students&apos; progress here.</li>}
          {classes?.map((c) => {
            const firstLesson = (c.lessons.find((l) => l.latest) ?? c.lessons[0])?.id;
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 py-4">
                <div className="min-w-56 flex-1">
                  <p className="text-md font-bold text-ink">{c.name}</p>
                  <p className="text-sm text-ink-dim">
                    {gradeLabel(c.grade)}, {c.students} {c.students === 1 ? "student" : "students"}
                  </p>
                  <p className="mt-1 text-sm text-ink">
                    {c.lessons.length ? (
                      <>
                        <span className="text-ink-dim">{c.lessons.length === 1 ? "Lesson: " : `${c.lessons.length} lessons: `}</span>
                        {c.lessons
                          .slice(0, 3)
                          .map((l) => l.title)
                          .join(", ")}
                        {c.lessons.length > 3 ? `, and ${c.lessons.length - 3} more` : ""}
                      </>
                    ) : (
                      <span className="text-ink-dim">No lessons yet. Open the class to give it one.</span>
                    )}
                  </p>
                </div>
                <Link
                  href={`/teacher/classes/${c.id}${firstLesson ? `?lesson=${encodeURIComponent(firstLesson)}` : ""}`}
                  className="min-h-11 content-center rounded-md bg-accent px-4 text-sm font-bold text-accent-ink hover:bg-accent-hover"
                >
                  Open class
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-12" aria-labelledby="lessons-title">
        <div className="flex items-end justify-between gap-4">
          <h2 id="lessons-title" className="text-lg font-bold text-ink">
            Lessons
          </h2>
          <Link href="/teacher/lessons/new" className="min-h-11 content-center rounded-md bg-accent px-4 text-sm font-bold text-accent-ink hover:bg-accent-hover">
            New lessons from your notes
          </Link>
        </div>
        <p className="mt-1 max-w-[66ch] text-sm text-ink-dim">A lesson can be one topic or a whole unit of your notes. Give approved lessons to a class from the class page, or from the lesson itself.</p>
        <div className="mt-4 border-t border-line">
          {units.map((u) => {
            const mine = (lessons ?? []).filter((l) => l.unitId === u.id).sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
            const drafting = mine.findIndex((l) => l.status === "drafting");
            return (
              <section key={u.id} aria-label={`Unit: ${u.title}`} className="border-b border-line py-4">
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                  <div className="min-w-56 flex-1">
                    <p className="text-md font-bold text-ink">{u.title}</p>
                    <p className="text-sm text-ink-dim">
                      {`A unit of ${u.lessons} lessons, ${gradeLabel(u.grade)}. `}
                      {[drafting >= 0 ? `Drafting lesson ${drafting + 1}` : u.waiting ? `${u.waiting} waiting to be drafted` : "", u.toReview ? `${u.toReview} to review` : "", u.approved ? `${u.approved} approved` : "", u.failed ? `${u.failed} didn't draft` : ""]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  </div>
                  <Link href={`/teacher/units/${u.id}`} className="min-h-11 content-center rounded-md border border-line px-4 text-sm font-bold text-ink hover:bg-chip">
                    Open unit
                  </Link>
                </div>
                <ol className="mt-2 ml-1 border-l-2 border-line pl-4">
                  {mine.map((l, i) => (
                    <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-1.5">
                      <span className="w-6 text-sm font-bold text-ink-dim">{i + 1}</span>
                      <Link href={`/teacher/lessons/${l.id}`} className="min-h-11 min-w-0 flex-1 content-center text-sm font-bold text-ink underline-offset-4 hover:underline">
                        {l.title}
                      </Link>
                      <StatusPill status={l.status} />
                    </li>
                  ))}
                </ol>
              </section>
            );
          })}
          <ul className="divide-y divide-line border-b border-line">
            {lessons
              ?.filter((l) => !l.unitId)
              .map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 py-4">
                  <div className="min-w-56 flex-1">
                    <p className="text-md font-bold text-ink">{l.title}</p>
                    <p className="text-sm text-ink-dim">
                      {gradeLabel(l.grade)}
                      {l.builtIn ? ", comes with Protégé" : l.sourceName ? `, from ${l.sourceName}` : ""}
                    </p>
                  </div>
                  <StatusPill status={l.status} />
                  <Link href={`/teacher/lessons/${l.id}`} className="min-h-11 content-center rounded-md border border-line px-4 text-sm font-bold text-ink hover:bg-chip">
                    {l.status === "draft" ? "Review" : "Open"}
                  </Link>
                </li>
              ))}
          </ul>
        </div>
      </section>

      {teacher && <YourSchool myId={teacher.id} />}
    </Shell>
  );
}

/** For a solo-trial teacher (no school yet): everything works, and they can connect their school with its staff code. */
function TrialBanner({ onConnected }: { onConnected: () => void }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const connect = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const res = await api("/api/teacher/school", json("POST", { action: "connect", code }));
    setBusy(false);
    if (!res.ok) return setErr(res.error);
    onConnected();
    window.location.reload(); // now part of a school — refresh the whole page so the banner clears
  };
  return (
    <section className="mt-6 rounded-lg border border-[#e7cf93] bg-[#fdf4dd] px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-[52ch] text-sm leading-relaxed text-[#5a4a1e]">
          <b>You’re started on your own.</b> Your classes and lessons work fully — try Gloam with a class whenever you like. When your school is set up on Protégé, connect it with its staff code to join your colleagues. (It’s free for you as a teacher.)
        </p>
        <Button variant="quiet" onClick={() => setOpen((o) => !o)}>
          {open ? "Not now" : "Connect my school"}
        </Button>
      </div>
      {open && (
        <form onSubmit={connect} className="mt-3 flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 text-sm text-[#5a4a1e]">
            <span className="font-bold">School staff code</span>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="ABCD-EFGH-JKLM"
              autoComplete="off"
              className="min-h-11 rounded-md border border-[#d9c48a] bg-white px-3 text-sm text-[#3a2f12] outline-none focus-visible:border-[#b58a2e] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#b58a2e]"
            />
          </label>
          <Button type="submit" disabled={busy || code.trim().length < 3}>
            {busy ? "Connecting…" : "Connect"}
          </Button>
          {err && (
            <p role="alert" className="w-full text-sm font-bold text-[#7a2330]">
              {err}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
