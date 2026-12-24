"use client";

import { ClassJar, type ProjectorBoss } from "./ClassJar";
import { gameUi } from "@/lib/age-styles/game-ui";
import { AnimatePresence } from "motion/react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Access } from "@/lib/access/settings";
import type { ConceptTimeline, ClassMisconception } from "@/lib/teacher/classes";
import { styleForGrade } from "@/lib/age-styles";
import { keySize } from "@/lib/student/pictures";
import { Sheet } from "@/components/ui/Sheet";
import { ClassPulse } from "./ClassPulse";
import { ClassTrail } from "./ClassTrail";
import { Button, CandleMark, Shell, api, gradeLabel, json } from "./kit";
import { ClassData } from "./ClassData";
import { ShowCode } from "./ShowCode";
import { VocabProvider, schoolVocab, useVocab, type Vocab } from "./vocab";

/**
 * Config that makes ClassDashboard reusable for BOTH the school teacher and the coding-centre director with the
 * SAME UI and SAME data. Everything defaults to the school values, so a school render (no config) is unchanged.
 */
export interface DashboardConfig {
  /** user-facing words (student/class/teacher → ninja/dojo/sensei). Default: the school words, byte-for-byte. */
  vocab?: Vocab;
  /** where a class/dojo page lives: `${basePath}/<id>?lesson=<id>`. Default "/teacher/classes". */
  basePath?: string;
  /** the "all classes / all dojos" page (the Shell back link and the home link). Default "/teacher". */
  homeHref?: string;
  /** the back-link label. Default "All classes". */
  homeLabel?: string;
  /** a fixed lesson library for the picker (the built-in CODING lessons for a director, who has no custom lessons).
   *  When set, the picker shows exactly these and skips the teacher lesson/unit library. */
  lessonLibrary?: { id: string; title: string }[];
  /** show the "New lessons from your notes" link (school only — a director doesn't draft lessons). Default true. */
  showNewLessons?: boolean;
  /** show the GRADE selector (school only — a dojo is fixed senior, a director doesn't pick a grade). Default true. */
  showGrade?: boolean;
  /** show the LANGUAGE selector (school only — dojos are English for now). Default true. */
  showLanguage?: boolean;
  /** show the "let students use Google" SSO toggle (school only — not for dojos). Default true. */
  showGoogle?: boolean;
  /** show the school-year RETENTION / auto-delete date control (school only — board-specific framing). Default true. */
  showRetention?: boolean;
  /** the lesson list is FIXED and read-only (a coding-centre dojo's built-in belt curriculum — no add/remove/move).
   *  Default false (a school teacher curates their class's lessons). */
  lessonsReadOnly?: boolean;
}

/** The class itself (no lesson): settings, its lessons, who's in it, and where students go */
interface Info {
  class: { id: string; name: string; grade: number; code: string; googleSignIn: boolean; game: boolean; pausedAt: string | null; language: "en" | "fr"; deleteOn: string | null };
  /** in the order students see them; latest = the one given most recently (what the class is probably on) */
  lessons: { id: string; title: string; latest: boolean; dueAt: number | null }[];
  /** how many students are past each lesson's deadline without finishing (keyed by lesson id) */
  overdue: Record<string, number>;
  roster: { id: string; nickname: string; google: boolean; hasKey: boolean }[];
  google: boolean;
  /** where Protégé lives: students type the class code at its /j (lib/hosting/app.ts) */
  join: { app: string };
  /** the school board's rule for how long classes are kept (lib/privacy/retention.ts) */
  retention: "after-a-year" | "end-of-school-year" | "never";
  /** students who may be in danger and need the teacher now (safety check) */
  alerts: SafetyAlert[];
}

interface SafetyAlert {
  id: number;
  kind: "concern" | "unkind";
  nickname: string;
  message: string;
  at: string;
}

interface Data {
  class: { id: string; name: string; grade: number };
  lesson: { id: string; title: string; concepts: { id: string; name: string; misconception: string }[] };
  students: {
    id: string;
    nickname: string;
    understanding: Record<string, number>;
    stuck: string[];
    messages: number;
    finished: boolean;
    lastActive: string | null;
    online: boolean;
    /** the game layer: each idea's challenge, and the boss fight */
    challenges?: Record<string, "won" | "skipped">;
    beatBoss?: boolean;
  }[];
  /** Gloam's line right now: answering, and waiting */
  line: { active: number; waiting: number; live: number };
  insights: { conceptId: string; count: number; total: number; text: string }[];
  /** the named-misconception roll-up: "N students confuse X", with their own words */
  misconceptions: ClassMisconception[];
  litCount: Record<string, number>;
  /** fireflies the whole class has caught (one number: no names, no ranking) */
  fireflies?: number;
  /** the class's latest challenge wins, without names (for the class jar) */
  moments?: { id: number; kind: string; at: number }[];
  /** the whole-class boss on the projector (null: none going) */
  classBoss?: ProjectorBoss | null;
}

/** A student's challenges in words (never a score): "Won 3 challenges, skipped 1" */
/** A student may be in danger: the loudest thing on the dashboard, with their nickname and exact words. */
/** Low-priority: a student was unkind about a classmate. Quiet, not the red safety banner. */
export function KindnessFlags({ flags, onAck }: { flags: { id: number; nickname: string; message: string; at: string }[]; onAck: (id: number) => void }) {
  const vocab = useVocab();
  return (
    <section aria-label="Kindness heads-up" className="mt-6 rounded-lg border border-line bg-chip/60 px-4 py-3">
      <p className="text-sm font-bold text-ink-dim">Heads up (not urgent): a {vocab.student} was unkind about someone.</p>
      <ul className="mt-2 space-y-2">
        {flags.map((f) => (
          <li key={f.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span className="text-ink">
              <span className="font-bold">{f.nickname}</span> wrote: &ldquo;{f.message}&rdquo;
            </span>
            <button type="button" onClick={() => onAck(f.id)} className="min-h-9 cursor-pointer rounded-md border border-line px-3 text-xs font-bold text-ink-dim hover:bg-chip">
              Dismiss
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A lesson's local date as the <input type="date"> value, and back to an end-of-that-day instant. */
function dateInputValue(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function endOfDayMs(value: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59).getTime() : null;
}

/** Set, change or clear a lesson's deadline for this class, with a quiet "N behind" once it's passed. */
function LessonDeadline({ due, overdue, disabled, onSet }: { due: number | null; overdue: number; disabled: boolean; onSet: (ms: number | null) => void }) {
  const vocab = useVocab();
  return (
    <span className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-1.5 text-xs font-bold text-ink-dim">
        Deadline
        <input
          type="date"
          value={due != null ? dateInputValue(due) : ""}
          disabled={disabled}
          onChange={(e) => onSet(e.target.value ? endOfDayMs(e.target.value) : null)}
          aria-label="Lesson deadline (leave empty for none)"
          className="min-h-9 rounded-md border border-line bg-bg px-2 py-1 text-xs text-ink disabled:opacity-50"
        />
      </label>
      {due != null && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onSet(null)}
          className="cursor-pointer text-xs font-bold text-ink-dim underline-offset-2 hover:text-ink hover:underline disabled:opacity-40"
        >
          No deadline
        </button>
      )}
      {overdue > 0 && (
        <span className="rounded-full bg-[var(--t-warn)]/15 px-2 py-0.5 text-xs font-bold text-[var(--t-warn)]">
          {overdue} {overdue === 1 ? vocab.student : vocab.students} behind
        </span>
      )}
    </span>
  );
}

export function SafetyBanner({ alerts, onAck }: { alerts: { id: number; nickname: string; message: string; at: string }[]; onAck: (id: number) => void }) {
  const vocab = useVocab();
  return (
    <section aria-label={`${vocab.students} who may need help`} className="mt-6 overflow-hidden rounded-lg border-2 border-[#b4472e] bg-[#2a1512]">
      <div className="flex items-center gap-2 bg-[#b4472e] px-4 py-2 text-sm font-bold text-[#fff4e2]">
        <span aria-hidden="true">●</span> A {vocab.student} may need help right now
      </div>
      <ul className="divide-y divide-[#5a2a22]">
        {alerts.map((a) => (
          <li key={a.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-bold text-[#ffd9cc]">
                {a.nickname} wrote something that may mean they&apos;re in danger, being hurt, or thinking of hurting themselves.
              </p>
              <p className="mt-1 break-words text-sm text-[#f1d4cc]">They wrote: &ldquo;{a.message}&rdquo;</p>
              <p className="mt-1 text-sm text-[#e6b8ad]">Check on {a.nickname} now, or pass this to a counsellor. In danger: call 911. Kids Help Phone: 1-800-668-6868 or text 686868.</p>
            </div>
            <button
              type="button"
              onClick={() => onAck(a.id)}
              className="min-h-11 shrink-0 cursor-pointer rounded-md bg-[#fff4e2] px-4 text-sm font-bold text-[#7a2330] hover:bg-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#fff4e2]"
            >
              I&apos;ve got it
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function challengeLine(s: Data["students"][number]): string | null {
  const all = Object.values(s.challenges ?? {});
  const won = all.filter((o) => o === "won").length;
  const skipped = all.length - won;
  if (!all.length && !s.beatBoss) return null;
  const parts = [won ? `won ${won} challenge${won === 1 ? "" : "s"}` : "", skipped ? `skipped ${skipped}` : "", s.beatBoss ? "beat the Muddle" : ""].filter(Boolean);
  const text = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
  return text[0].toUpperCase() + text.slice(1);
}

/**
 * The live dashboard: candles per student per idea, who's stuck, and what the class thinks.
 * No grades, no percentages. Refreshes every few seconds during class.
 */
export function ClassDashboard(config: DashboardConfig = {}) {
  const vocab = config.vocab ?? schoolVocab;
  const basePath = config.basePath ?? "/teacher/classes";
  const homeHref = config.homeHref ?? "/teacher";
  const homeLabel = config.homeLabel ?? "All classes";
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const lessonId = useSearchParams().get("lesson") ?? "";
  const [info, setInfo] = useState<Info | null>(null);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  // last-good snapshots: a transient REFRESH failure keeps the live view instead of flashing a red banner over it
  const infoRef = useRef<Info | null>(null);
  const dataRef = useRef<Data | null>(null);
  const [updated, setUpdated] = useState<Date | null>(null);
  const [open, setOpen] = useState<Data["students"][number] | null>(null);
  const [showCode, setShowCode] = useState(false);
  const [showJar, setShowJar] = useState(false);
  // a teacher projecting the dashboard can tuck the class-read away (and bring it back)
  const [showClassRead, setShowClassRead] = useState(true);
  // which misconceptions have their "how to fix it" clear-up open (keyed conceptId/misconceptionId)
  const [openFix, setOpenFix] = useState<Set<string>>(new Set());
  const toggleFix = (key: string) => setOpenFix((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n; });

  const loadInfo = useCallback(async () => {
    const res = await api<Info>(`/api/teacher/classes/${id}`);
    if (!res.ok) {
      if (!infoRef.current) setError(res.error); // a refresh blip keeps the last-good roster + settings
      return;
    }
    infoRef.current = res.data;
    setInfo(res.data);
    // no lesson picked yet (or it was taken away): open the one this class was given most recently
    const pickNew = !lessonId || !res.data.lessons.some((l) => l.id === lessonId);
    const latest = res.data.lessons.find((l) => l.latest) ?? res.data.lessons[0];
    if (pickNew && latest) router.replace(`${basePath}/${id}?lesson=${encodeURIComponent(latest.id)}`);
    else if (pickNew && lessonId) router.replace(`${basePath}/${id}`);
  }, [id, lessonId, router, basePath]);

  const load = useCallback(async () => {
    if (!lessonId) return;
    const res = await api<Data>(`/api/teacher/classes/${id}?lesson=${encodeURIComponent(lessonId)}`);
    if (!res.ok) {
      if (!dataRef.current) setError(res.error); // a refresh blip keeps the last-good board instead of a red banner
      return;
    }
    dataRef.current = res.data;
    setError(null);
    setData(res.data);
    setUpdated(new Date());
  }, [id, lessonId]);

  // a new lesson starts fresh: a failed FIRST load of it should surface, not keep the previous lesson's board
  useEffect(() => {
    dataRef.current = null;
  }, [lessonId]);

  useEffect(() => {
    void Promise.resolve().then(load);
    // (quicker while a class boss fight is on the projector, so every hit shows up fast)
    const t = setInterval(load, showJar && data?.classBoss?.on ? 2000 : 5000);
    return () => clearInterval(t);
  }, [load, showJar, data?.classBoss?.on]);

  // the class's settings and roster: quickly while the code is up (students arriving), slowly otherwise
  useEffect(() => {
    void Promise.resolve().then(loadInfo);
    const t = setInterval(loadInfo, showCode ? 2500 : 5000);
    return () => clearInterval(t);
  }, [loadInfo, showCode]);

  const change = async (body: object) => {
    const res = await api(`/api/teacher/classes/${id}`, json("POST", body));
    if (!res.ok) return setError(res.error);
    void loadInfo();
    void load();
  };
  const paused = !!info?.class.pausedAt;

  const name = (cid: string) => data?.lesson.concepts.find((c) => c.id === cid)?.name ?? cid;
  const started = data?.students.filter((s) => s.messages > 0).length ?? 0;

  const ackAlert = (id: number) => void change({ ackAlert: id });

  return (
    <VocabProvider vocab={vocab}>
    <Shell
      back={{ href: homeHref, label: homeLabel }}
      homeHref={homeHref}
      signOutHref={homeHref}
      help={config.basePath ? null : undefined}
      navLabel={vocab.teacher}
    >
      {info && info.alerts.some((a) => a.kind === "concern") && <SafetyBanner alerts={info.alerts.filter((a) => a.kind === "concern")} onAck={ackAlert} />}
      {info && info.alerts.some((a) => a.kind === "unkind") && <KindnessFlags flags={info.alerts.filter((a) => a.kind === "unkind")} onAck={ackAlert} />}
      {error && (
        <p role="alert" className="mt-6 rounded-md bg-[#f3d6d6] px-4 py-3 text-sm font-bold text-[#7a2330]">
          {error}
        </p>
      )}
      {info && (
        <ClassHeader
          info={info}
          paused={paused}
          showGrade={config.showGrade ?? true}
          showLanguage={config.showLanguage ?? true}
          showGoogle={config.showGoogle ?? true}
          showRetention={config.showRetention ?? true}
          onShowCode={() => setShowCode(true)}
          onPause={() => void change({ paused: !paused })}
          onGoogle={(on) => void change({ googleSignIn: on })}
          onGame={(on) => void change({ game: on })}
          onLanguage={(language) => void change({ language })}
          onGrade={(grade) => void change({ grade })}
          onDeleteOn={(deleteOn) => void change({ deleteOn })}
        />
      )}
      {info && (
        <ClassLessons
          info={info}
          lessonId={lessonId}
          library={config.lessonLibrary}
          showNewLessons={config.showNewLessons ?? true}
          readOnly={config.lessonsReadOnly ?? false}
          onShow={(lid) => router.replace(`${basePath}/${id}?lesson=${encodeURIComponent(lid)}`)}
          onChange={async (body) => {
            const res = await api(`/api/teacher/classes/${id}`, json("POST", body));
            if (!res.ok) return setError(res.error);
            setError(null);
            await loadInfo();
          }}
        />
      )}
      {data && (
        <>
          <ClassPulse
            online={data.students.filter((s) => s.online).length}
            started={started}
            total={data.students.length}
            active={data.line.active}
            waiting={data.line.live}
            fireflies={data.fireflies ?? 0}
            bossOn={!!data.classBoss?.on}
            showJar={!!data.fireflies || !!info?.class.game}
            updatedLabel={updated ? updated.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" }) : ""}
            onShowJar={() => setShowJar(true)}
          />

          {/* The named-misconception roll-up: the whole teacher pitch on one screen — which specific wrong idea
              each student held, how many of them, in their own words. Zero grading. */}
          {data.misconceptions.length > 0 && (
            <Sheet seed="stuck" tone="day" className="mt-8 p-5">
              <section aria-labelledby="stuck-title">
                <div className="flex items-center justify-between gap-3">
                  <h2 id="stuck-title" className="font-[family-name:var(--font-fraunces)] text-lg font-semibold text-ink">
                    What the {vocab.class} gets stuck on
                  </h2>
                  <button type="button" onClick={() => setShowClassRead((v) => !v)} aria-expanded={showClassRead} className="shrink-0 rounded-md px-2 py-1 text-xs font-bold text-ink-dim transition hover:bg-[rgb(var(--t-line)/0.4)] hover:text-ink">
                    {showClassRead ? "hide" : "show"}
                  </button>
                </div>
                {showClassRead && (
                  <>
                <p className="mt-0.5 text-sm text-ink-dim">The specific wrong idea each {vocab.student} held — with their own words. No grading.</p>
                <ul className="mt-4 space-y-5">
                  {data.misconceptions.map((c) => (
                    <li key={c.conceptId}>
                      <span className="mb-2 block text-xs font-bold tracking-wide text-ink-dim">{c.name}</span>
                      <ul className="space-y-2">
                        {c.held.map((h) => {
                          const total = data.students.length;
                          const lots = h.students / Math.max(1, total) >= 0.4;
                          const fixKey = `${c.conceptId}/${h.id}`;
                          const fixOpen = openFix.has(fixKey);
                          const canFix = !!(c.truth || c.ask);
                          return (
                            <li key={h.id} className="rounded-md border border-dashed border-[#e0a08f]/55 bg-[#e0a08f]/[0.08] px-3 py-2.5">
                              <span className="text-sm text-ink">
                                <span className="font-bold text-[#d98b78]">{h.students}</span> {h.students === 1 ? vocab.student : vocab.students} confuse <span className="font-bold">{h.label}</span>
                              </span>
                              {h.samples.length > 0 && (
                                <ul className="mt-1.5 space-y-0.5">
                                  {h.samples.slice(0, 3).map((s, i) => (
                                    <li key={i} className="text-xs text-ink-dim">
                                      “{s}”
                                    </li>
                                  ))}
                                </ul>
                              )}
                              <div className="mt-2 flex flex-wrap items-center gap-2.5">
                                {lots && <span className="text-xs font-bold text-ink-dim">A lot of the {vocab.class}.</span>}
                                {canFix && (
                                  <button type="button" onClick={() => toggleFix(fixKey)} aria-expanded={fixOpen} className="rounded-md border border-[#d98b78]/60 px-2.5 py-1 text-xs font-bold text-[#c27862] transition hover:bg-[#e0a08f]/15">
                                    {fixOpen ? "hide the clear-up" : "how to clear it up"}
                                  </button>
                                )}
                              </div>
                              {/* the actionable clear-up: a 90-second whole-class fix, built from the teacher-approved
                                  blueprint (never AI-written here) — the mix-up, the truth to say, and a question to pose */}
                              {canFix && fixOpen && (
                                <dl className="mt-2.5 space-y-2.5 rounded-md border border-line bg-bg p-3">
                                  <div>
                                    <dt className="text-xs font-bold text-ink-dim">The mix-up</dt>
                                    <dd className="mt-0.5 text-sm text-ink">{h.belief}</dd>
                                  </div>
                                  {c.truth && (
                                    <div>
                                      <dt className="text-xs font-bold text-ink-dim">What&apos;s actually true</dt>
                                      <dd className="mt-0.5 text-sm text-ink">{c.truth}</dd>
                                    </div>
                                  )}
                                  {c.ask && (
                                    <div>
                                      <dt className="text-xs font-bold text-ink-dim">A question to pose</dt>
                                      <dd className="mt-0.5 text-sm text-ink">“{c.ask}”</dd>
                                    </div>
                                  )}
                                </dl>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </li>
                  ))}
                </ul>
                  </>
                )}
              </section>
            </Sheet>
          )}

          {/* older lessons without named misconceptions: the coarse "what the class thinks" read */}
          {data.insights.length > 0 && data.misconceptions.length === 0 && (
            <Sheet seed="thinks" tone="day" className="mt-8 p-5">
            <section aria-labelledby="thinks">
              <div className="flex items-center justify-between gap-3">
                <h2 id="thinks" className="font-[family-name:var(--font-fraunces)] text-lg font-semibold text-ink">
                  What the {vocab.class} thinks
                </h2>
                <button type="button" onClick={() => setShowClassRead((v) => !v)} aria-expanded={showClassRead} className="shrink-0 rounded-md px-2 py-1 text-xs font-bold text-ink-dim transition hover:bg-[rgb(var(--t-line)/0.4)] hover:text-ink">
                  {showClassRead ? "hide" : "show"}
                </button>
              </div>
              {showClassRead && (
              <ul className="mt-3 space-y-3">
                {data.insights.map((i) => (
                  <li key={i.conceptId} className="text-md text-ink">
                    <span className="mb-1 block text-xs font-bold text-ink-dim">{name(i.conceptId)}</span>
                    <span className="font-bold">
                      {i.count} of {i.total} {vocab.students}
                    </span>{" "}
                    said: &ldquo;{i.text}&rdquo;
                    {i.count / Math.max(1, i.total) >= 0.4 && <span className="mt-1 block text-sm text-ink-dim">That&apos;s a lot of the {vocab.class}. Worth a quick whole-{vocab.class} discussion.</span>}
                  </li>
                ))}
              </ul>
              )}
            </section>
            </Sheet>
          )}

          <ClassTrail concepts={data.lesson.concepts} students={data.students} student={vocab.student} />

          <Sheet seed="roster" tone="day" className="mt-8 p-5">
            <section aria-labelledby="roster-title">
              <h2 id="roster-title" className="font-[family-name:var(--font-fraunces)] text-lg font-semibold text-ink">
                Every {vocab.student}
              </h2>
              <div tabIndex={0} role="region" aria-label={`Every ${vocab.student}'s candles`} className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left">
                  <caption className="sr-only">Each {vocab.student}&apos;s progress, one candle per idea</caption>
                  <thead>
                    <tr className="border-b-2 border-line">
                      <th scope="col" className="py-3 pr-4 text-sm font-bold text-ink-dim">
                        {vocab.Student}
                      </th>
                      {data.lesson.concepts.map((c) => (
                        <th key={c.id} scope="col" className="px-2 py-3 text-center text-sm font-bold text-ink">
                          <span className="block">{c.name}</span>
                          <span className="block text-xs font-normal text-ink-dim">
                            {data.litCount[c.id]} lit
                          </span>
                        </th>
                      ))}
                      <th scope="col" className="py-3 pl-4 text-sm font-bold text-ink-dim">
                        Right now
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.students.map((s) => (
                      <tr key={s.id} className="border-b border-line/70 transition-colors hover:bg-chip/50">
                        <th scope="row" className="py-2 pr-4">
                          <button type="button" onClick={() => setOpen(s)} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-sm text-left text-md font-bold text-ink underline-offset-4 hover:underline">
                            {s.nickname}
                            {s.online && <span className="inline-block h-2 w-2 rounded-full bg-[#3f8f5a]" role="img" aria-label="here now" title="Here now" />}
                          </button>
                        </th>
                        {data.lesson.concepts.map((c) => (
                          <td key={c.id} className="px-2 py-2 text-center">
                            <span className="inline-flex justify-center">
                              <CandleMark level={s.understanding[c.id] ?? 0} stuck={s.stuck.includes(c.id)} size={40} />
                            </span>
                          </td>
                        ))}
                        <td className="py-2 pl-4 text-sm">
                          {s.finished ? (
                            <span className="font-bold text-[#2c4a24]">Taught Gloam everything</span>
                          ) : s.stuck.length ? (
                            <span className="font-bold text-[#8a4313]">Stuck on: {s.stuck.map(name).join(", ")}</span>
                          ) : s.messages === 0 ? (
                            <span className="text-ink-dim">Hasn&apos;t started</span>
                          ) : (
                            <span className="text-ink-dim">Teaching</span>
                          )}
                          {challengeLine(s) && <span className="block text-xs text-ink-dim">{challengeLine(s)}</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-dim">
                <span className="inline-flex items-center gap-1.5">
                  <CandleMark level={0} size={20} /> not yet
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CandleMark level={2} size={20} /> almost
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CandleMark level={3} size={20} /> taught it
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CandleMark level={0} stuck size={20} /> stuck (tried twice, no progress)
                </span>
              </p>
            </section>
          </Sheet>
        </>
      )}

      {open && data && (
        <Transcript
          classId={id}
          lessonId={lessonId}
          student={open}
          concepts={data?.lesson.concepts ?? []}
          understanding={data?.students.find((x) => x.id === open.id)?.understanding ?? {}}
          onCorrected={() => void load()}
          account={info?.roster.find((r) => r.id === open.id)}
          onClose={() => setOpen(null)}
          onRemoved={() => {
            setOpen(null);
            void load();
            void loadInfo();
          }}
        />
      )}
      {info && <ClassData classId={id} className={info.class.name} lessonId={lessonId} homeHref={homeHref} />}
      <AnimatePresence>
        {showJar && data && info && (
          <ClassJar
            key="jar"
            total={data.fireflies ?? 0}
            moments={data.moments ?? []}
            className={info.class.name}
            onClose={() => setShowJar(false)}
            boss={data.classBoss ?? null}
            bossName={gameUi(styleForGrade(info.class.grade).id, "en").classBoss}
            onBoss={
              info.class.game
                ? async (action) => {
                    const res = await api<{ classBoss: ProjectorBoss | null }>(`/api/teacher/classes/${id}`, json("POST", { classBoss: action }));
                    if (res.ok) setData((d) => (d ? { ...d, classBoss: res.data.classBoss } : d));
                    else setError(res.error);
                  }
                : undefined
            }
          />
        )}
        {showCode && info && (
          <ShowCode
            key="code"
            code={info.class.code}
            app={info.join.app}
            french={info.class.language === "fr"}
            roster={info.roster}
            onClose={() => setShowCode(false)}
          />
        )}
      </AnimatePresence>
    </Shell>
    </VocabProvider>
  );
}

function Transcript({
  classId,
  lessonId,
  student,
  concepts,
  understanding,
  onCorrected,
  account,
  onClose,
  onRemoved,
}: {
  classId: string;
  lessonId: string;
  student: { id: string; nickname: string };
  concepts: { id: string; name: string }[];
  understanding: Record<string, number>;
  onCorrected: () => void;
  account?: { google: boolean; hasKey: boolean };
  onClose: () => void;
  onRemoved: () => void;
}) {
  const vocab = useVocab();
  const [msgs, setMsgs] = useState<{ from: string; text: string }[] | null>(null);
  const [timeline, setTimeline] = useState<ConceptTimeline[]>([]);
  const [access, setAccessState] = useState<Access | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState(student.nickname);
  const base = `/api/teacher/classes/${classId}/students/${student.id}`;
  const rename = async () => {
    const res = await api<{ nickname: string }>(base, json("POST", { nickname: newName }));
    if (res.ok) {
      setRenaming(false);
      setNote(`Done. They're ${res.data.nickname} now (they'll see it next time a page loads).`);
    } else setNote(res.error);
  };
  const resetKey = async () => {
    const res = await api(base, json("POST", { resetKey: true }));
    setNote(res.ok ? `Done. Next time ${student.nickname} signs in, they pick new pictures. Best done while they're with you.` : res.error);
  };
  const changeAccess = async (patch: Partial<Access>) => {
    setAccessState((a) => (a ? { ...a, ...patch } : a));
    const res = await api(base, json("POST", { access: patch }));
    setNote(res.ok ? `Saved. ${student.nickname} sees it the next time a page loads.` : res.error);
  };
  const remove = async () => {
    const res = await api(base, { method: "DELETE" });
    if (res.ok) onRemoved();
    else setNote(res.error);
  };
  const close = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLElement>(null);
  useEffect(() => {
    close.current?.focus();
    // a real modal: the page behind is frozen (no second scrollbar, and the background can't scroll) while it's open
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Escape closes, and Tab is trapped inside the panel so focus can't wander onto the page behind it
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      if (e.key !== "Tab") return;
      const root = dialog.current;
      if (!root) return;
      const items = Array.from(root.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])')).filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (active && !root.contains(active)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    void api<{ messages: { from: string; text: string }[]; access: Access; timeline: ConceptTimeline[] }>(`/api/teacher/classes/${classId}/students/${student.id}?lesson=${encodeURIComponent(lessonId)}`).then((r) => {
      setMsgs(r.ok ? r.data.messages : []);
      if (r.ok) {
        setAccessState(r.data.access);
        setTimeline(r.data.timeline ?? []);
      }
    });
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [classId, lessonId, student.id, onClose]);

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-[rgb(29_52_39/0.35)]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section ref={dialog} role="dialog" aria-modal="true" aria-labelledby="t-title" className="flex h-full w-full max-w-[480px] flex-col border-l border-line bg-panel">
        <header className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 id="t-title" className="font-[family-name:var(--font-fraunces)] text-lg font-semibold text-ink">
            {student.nickname} and Gloam
          </h2>
          <button ref={close} type="button" onClick={onClose} className="min-h-11 cursor-pointer rounded-md px-3 text-sm font-bold text-ink-dim hover:text-ink">
            Close
          </button>
        </header>
        {/* ONE scroll area for everything below the title, so the actions, timeline, candles and conversation are
            all reachable on a short screen — they used to sit above the only scrollable region and get cut off */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3">
          {account && !account.google && (
            <Button variant="quiet" onClick={() => void resetKey()}>
              {account.hasKey ? "Reset their pictures" : "Waiting for new pictures"}
            </Button>
          )}
          <Button variant="quiet" onClick={() => setRenaming((r) => !r)}>
            Change nickname
          </Button>
          {/* everything stored about them, for a student's or family's request to see it */}
          <a href={`${base}/export`} download className="min-h-11 content-center rounded-md border border-line px-4 text-sm font-bold text-ink hover:bg-chip">
            Download their data
          </a>
          {renaming && (
            <form
              className="flex w-full flex-wrap items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void rename();
              }}
            >
              <label className="flex flex-col gap-1 text-xs font-bold text-ink">
                New nickname
                <input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={24} className="min-h-11 rounded-md border border-line bg-bg px-3 text-sm font-normal" />
              </label>
              <Button type="submit">Save nickname</Button>
            </form>
          )}
          {confirmRemove ? (
            <>
              <Button variant="danger" onClick={() => void remove()}>
                Yes, remove {student.nickname}
              </Button>
              <Button variant="quiet" className="border-0" onClick={() => setConfirmRemove(false)}>
                Keep them
              </Button>
            </>
          ) : (
            <Button variant="danger" onClick={() => setConfirmRemove(true)}>
              Remove from {vocab.class}
            </Button>
          )}
          {confirmRemove && <p className="w-full text-sm text-ink-dim">This deletes everything {student.nickname} taught Gloam in this {vocab.class}. It can&apos;t be undone.</p>}
          {note && (
            <p role="status" className="w-full text-sm text-ink">
              {note}
            </p>
          )}
        </div>
        <GrowthTimeline timeline={timeline} />
        {concepts.length > 0 && (
          <Candles
            nickname={student.nickname}
            concepts={concepts}
            understanding={understanding}
            onSet={async (conceptId, level) => {
              const res = await api(base, json("POST", { lessonId, conceptId, level }));
              setNote(res.ok ? "Corrected. The candle and the dashboard follow your call." : res.error);
              if (res.ok) onCorrected();
            }}
          />
        )}
        {access && <AccessSettings nickname={student.nickname} access={access} onChange={(p) => void changeAccess(p)} />}
        <ol tabIndex={0} aria-label={`${student.nickname}'s conversation with Gloam`} className="space-y-3 px-5 py-5">
          {msgs === null && <li className="text-sm text-ink-dim">Loading…</li>}
          {msgs?.length === 0 && <li className="text-sm text-ink-dim">No conversation yet.</li>}
          {msgs?.map((m, i) => (
            <li key={i} className={m.from === "student" ? "ml-8 rounded-md bg-chip px-3 py-2" : ""}>
              <span className="block text-xs font-bold text-ink-dim">{m.from === "student" ? student.nickname : m.from === "gloam" ? "Gloam" : m.from === "rival" ? "The rival" : "The Muddle"}</span>
              <p className={`text-sm text-ink ${m.from === "gloam" ? "voice" : ""}`}>{m.text}</p>
            </li>
          ))}
        </ol>
        </div>
      </section>
    </div>
  );
}

const LEVEL_WORDS = ["not yet", "a spark", "flickering", "lit"] as const;
// the timeline is painted FLAMES (not bars): one flame per explanation, taller = more understood. The warm painted
// flame is tinted by how clear the explanation was — a dim ember for vague, a shift to red for a wrong idea, full
// gold for a clear one. Filters only, so it stays the one GPU-painted flame asset (the layer trick).
const QUALITY_FILTER: Record<string, string> = {
  wrong: "hue-rotate(-22deg) saturate(1.4) brightness(0.9)",
  vague: "grayscale(0.55) brightness(0.72)",
  partial: "saturate(0.92) brightness(0.98)",
  clear: "none",
};

/**
 * The competence timeline: how each concept's understanding grew, explanation by explanation. Each FLAME is one
 * thing the student explained — taller means Gloam understood more, its warmth means how good the explanation was.
 * Rising flames are the proof a teacher can see at a glance: this kid understood more after teaching than before.
 */
function GrowthTimeline({ timeline }: { timeline: ConceptTimeline[] }) {
  if (!timeline.length) return null;
  const taught = timeline.filter((t) => t.level >= 3).length;
  return (
    <section className="border-b border-line px-5 py-4">
      <h3 className="text-sm font-bold text-ink">How their understanding grew</h3>
      <p className="mt-0.5 text-xs text-ink-dim">
        Each flame is one explanation — taller is more understood, colour is how clear it was.
        {taught > 0 ? ` They taught Gloam ${taught} idea${taught > 1 ? "s" : ""} all the way.` : ""}
      </p>
      <ul className="mt-3 space-y-3">
        {timeline.map((t) => (
          <li key={t.conceptId}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate text-sm font-bold text-ink">{t.name}</span>
              <span className="shrink-0 text-right text-xs font-bold" style={{ color: t.level >= 3 ? "var(--color-lantern)" : "var(--t-ink-dim)" }}>
                {LEVEL_WORDS[t.level] ?? "not yet"}
                {/* lit but never explained WHY — the "got there without reasoning" the teacher may want to probe */}
                {t.level >= 3 && !t.reasoned && <span className="ml-1 font-bold text-[#d98b78]">· no why yet</span>}
              </span>
            </div>
            <div className="mt-1.5 flex h-9 items-end gap-1.5" aria-hidden="true">
              {t.steps.map((s, i) => {
                const h = 13 + s.to * 7; // taller flame = more understood (13..34px)
                return (
                  <span
                    key={i}
                    title={`${s.quality} → ${LEVEL_WORDS[s.to]}`}
                    className="candle-flame block shrink-0"
                    style={{ height: h, width: Math.round(h * 0.52), transformOrigin: "bottom center", filter: QUALITY_FILTER[s.quality] ?? "none", animationDelay: `${-(i % 6) * 0.11}s` }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- painted flame asset, animated via the layer trick */}
                    <img src="/art/fx/flame.webp" alt="" draggable={false} className="h-full w-full select-none object-contain" />
                  </span>
                );
              })}
            </div>
            {/* the diagnostic: WHICH named misconception they held, in their own words — the checkable proof */}
            {t.held.length > 0 && (
              <ul className="mt-2 space-y-1.5">
                {t.held.map((h) => (
                  <li key={h.id} className="rounded-md border border-dashed border-[#e0a08f]/55 bg-[#e0a08f]/[0.08] px-2.5 py-1.5">
                    <span className="text-xs font-bold text-[#d98b78]">confused: {h.label}</span>
                    {h.message && <p className="mt-0.5 text-xs text-ink-dim">“{h.message}”</p>}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The class at a glance: its name, its code, the buttons a teacher needs during class */
function ClassHeader({
  info,
  paused,
  showGrade = true,
  showLanguage = true,
  showGoogle = true,
  showRetention = true,
  onShowCode,
  onPause,
  onGoogle,
  onGame,
  onLanguage,
  onGrade,
  onDeleteOn,
}: {
  info: Info;
  paused: boolean;
  /** school only — a dojo is fixed senior, so a director never picks a grade */
  showGrade?: boolean;
  /** school only — dojos are English for now */
  showLanguage?: boolean;
  /** school only — the Google SSO toggle isn't for dojos */
  showGoogle?: boolean;
  /** school only — the board-specific school-year auto-delete framing */
  showRetention?: boolean;
  onShowCode: () => void;
  onPause: () => void;
  onGoogle: (on: boolean) => void;
  onGame: (on: boolean) => void;
  onLanguage: (language: "en" | "fr") => void;
  onGrade: (grade: number) => void;
  onDeleteOn: (when: number | null) => void;
}) {
  const vocab = useVocab();
  // a grade that changes the size of the secret key waits for the teacher to say yes
  const [grade, setGrade] = useState<number | null>(null);
  const withKeys = info.roster.filter((r) => r.hasKey).length;
  const pickGrade = (g: number) => {
    if (keySize(g) !== keySize(info.class.grade) && withKeys > 0) return setGrade(g);
    setGrade(null);
    onGrade(g);
  };
  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-[family-name:var(--font-fraunces)] text-2xl font-semibold tracking-tight text-ink">{info.class.name}</h1>
          <p className="mt-1 text-md text-ink-dim">
            {showGrade ? `${gradeLabel(info.class.grade)}, ${vocab.code} ` : `${vocab.code} `}
            <span className="font-bold tracking-wider text-ink">{info.class.code}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={onShowCode}>Show the code</Button>
          <Button variant="quiet" onClick={onPause}>
            {paused ? `Wake the ${vocab.class} up` : `Pause the ${vocab.class}`}
          </Button>
        </div>
      </div>

      {paused && (
        <p role="status" className="mt-4 rounded-md border border-dashed border-line bg-panel px-4 py-3 text-sm text-ink">
          <span className="font-bold">The {vocab.class} is paused.</span> Gloam is asleep for everyone, and {vocab.students} can&apos;t teach until you wake the {vocab.class} up.
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 border-y border-line py-3 text-sm">
        {showGoogle && info.google && (
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-ink">
            <input type="checkbox" checked={info.class.googleSignIn} onChange={(e) => onGoogle(e.target.checked)} className="h-5 w-5 accent-[var(--t-accent)]" />
            <span>
              <span className="font-bold">Let {vocab.students} use Google</span>
              <span className="block text-xs text-ink-dim">{vocab.theTeacher === "the teacher" ? "Only if your school allows it." : "Only if your centre allows it."} Protégé only learns it&apos;s the same account, never a name or email.</span>
            </span>
          </label>
        )}
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-ink">
          <input type="checkbox" checked={info.class.game} onChange={(e) => onGame(e.target.checked)} className="h-5 w-5 accent-[var(--t-accent)]" />
          <span>
            <span className="font-bold">Challenges and the boss fight</span>
            <span className="block text-xs text-ink-dim">Gloam&apos;s notebook, the rival, the boss and fireflies. Switch off for plain teaching only.</span>
          </span>
        </label>
        {showGrade && (
          <label className="flex items-center gap-2 font-bold text-ink">
            Grade
            <select value={grade ?? info.class.grade} onChange={(e) => pickGrade(Number(e.target.value))} className="min-h-11 rounded-md border border-line bg-panel px-3 font-normal">
              {Array.from({ length: 13 }, (_, g) => (
                <option key={g} value={g}>
                  {gradeLabel(g)}
                </option>
              ))}
            </select>
          </label>
        )}
        {showLanguage && (
          <label className="flex items-center gap-2 font-bold text-ink">
            Language
            <select value={info.class.language} onChange={(e) => onLanguage(e.target.value as "en" | "fr")} className="min-h-11 rounded-md border border-line bg-panel px-3 font-normal">
              <option value="en">English</option>
              <option value="fr">Français</option>
            </select>
          </label>
        )}
        <span className="text-ink-dim">
          {info.roster.length} {info.roster.length === 1 ? vocab.student : vocab.students}
        </span>
      </div>

      {showGrade && grade !== null && (
        <div role="alertdialog" aria-labelledby="grade-change" className="mt-4 rounded-md border border-dashed border-line bg-panel px-4 py-3 text-sm text-ink">
          <p id="grade-change">
            <span className="font-bold">
              {gradeLabel(grade)} uses a {keySize(grade)}-picture secret key, not {keySize(info.class.grade)}.
            </span>{" "}
            {withKeys === 1 ? `Your ${vocab.student}` : `Your ${withKeys} ${vocab.students}`} will pick a new key the next time they join. What they taught Gloam stays.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              onClick={() => {
                onGrade(grade);
                setGrade(null);
              }}
            >
              Change to {gradeLabel(grade)}
            </Button>
            <Button variant="quiet" onClick={() => setGrade(null)}>
              Keep {gradeLabel(info.class.grade)}
            </Button>
          </div>
        </div>
      )}
      {showGrade && (
        <p className="mt-2 text-xs text-ink-dim">
          <span className="font-bold text-ink">{styleForGrade(info.class.grade).label}:</span> {styleForGrade(info.class.grade).teacherBlurb}
        </p>
      )}
      {showRetention && <DeleteDate when={info.class.deleteOn} rule={info.retention} onChange={onDeleteOn} />}
    </div>
  );
}

interface LibraryLesson {
  id: string;
  title: string;
  status: string;
  unitId: string | null;
  position: number | null;
}

/**
 * The class's lessons, in the order its students see them: show any one's progress below, move them,
 * take one away (what students taught Gloam stays), and add more (one lesson, or a whole unit's approved ones).
 */
function ClassLessons({
  info,
  lessonId,
  onShow,
  onChange,
  library: fixedLibrary,
  showNewLessons = true,
  readOnly = false,
}: {
  info: Info;
  lessonId: string;
  onShow: (lessonId: string) => void;
  onChange: (body: object) => Promise<void>;
  /** a fixed lesson list for the picker (the built-in CODING lessons for a director). When set, no library fetch. */
  library?: { id: string; title: string }[];
  showNewLessons?: boolean;
  /** the list is a FIXED, read-only curriculum (a dojo's built-in belt lessons): no move/remove/deadline/add. */
  readOnly?: boolean;
}) {
  const vocab = useVocab();
  // a director's library is fixed (the built-in CODING lessons, no units); a teacher's comes from their account
  const injected = fixedLibrary
    ? fixedLibrary.map((l) => ({ id: l.id, title: l.title, status: "approved", unitId: null, position: null }))
    : null;
  const [library, setLibrary] = useState<LibraryLesson[] | null>(injected);
  const [units, setUnits] = useState<{ id: string; title: string }[]>([]);
  const [pick, setPick] = useState("");
  const [working, setWorking] = useState(false);
  useEffect(() => {
    if (fixedLibrary) return; // directors use the fixed library — no teacher lesson/unit fetch
    void Promise.all([api<LibraryLesson[]>("/api/teacher/lessons"), api<{ id: string; title: string }[]>("/api/teacher/units")]).then(([l, u]) => {
      if (l.ok) setLibrary(l.data);
      if (u.ok) setUnits(u.data);
    });
  }, [info.lessons.length, fixedLibrary]);

  const here = new Set(info.lessons.map((l) => l.id));
  const free = (library ?? []).filter((l) => l.status === "approved" && !here.has(l.id));
  // what can be added, by unit (a unit with 2+ lessons to add can be added whole), then lessons on their own
  const groups = units
    .map((u) => ({ unit: u, lessons: free.filter((l) => l.unitId === u.id).sort((a, b) => (a.position ?? 0) - (b.position ?? 0)) }))
    .filter((g) => g.lessons.length);
  const loose = free.filter((l) => !l.unitId);
  const first = groups[0] ? (groups[0].lessons.length > 1 ? `unit:${groups[0].unit.id}` : groups[0].lessons[0].id) : (loose[0]?.id ?? "");
  const chosen = free.some((l) => l.id === pick) || groups.some((g) => `unit:${g.unit.id}` === pick) ? pick : first;

  const act = async (body: object) => {
    setWorking(true);
    await onChange(body);
    setWorking(false);
  };
  const add = () => void act(chosen.startsWith("unit:") ? { unitId: chosen.slice(5) } : { lessonId: chosen });

  return (
    <section aria-labelledby="class-lessons" className="mt-8">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="class-lessons" className="font-[family-name:var(--font-fraunces)] text-xl font-semibold text-ink">
          Lessons
        </h2>
        <p className="text-sm text-ink-dim">
          {readOnly ? `Built in — nothing to add or set up. ${vocab.Students} can play any of them, in belt order.` : `${vocab.Students} see these in this order and can play any of them.`}
        </p>
      </div>
      {info.lessons.length === 0 ? (
        <p className="mt-3 rounded-md border border-dashed border-line px-4 py-4 text-sm text-ink">
          <span className="font-bold">No lessons yet.</span> Add one below, and {vocab.students} see it as soon as they join.
        </p>
      ) : (
        <ol className="mt-3 divide-y divide-line rounded-md border border-line bg-panel">
          {info.lessons.map((l, i) => {
            const showing = l.id === lessonId;
            return (
              <li key={l.id} className={`flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 ${showing ? "bg-chip" : ""}`}>
                <span className="w-6 text-center text-sm font-bold text-ink-dim">{i + 1}</span>
                <span className="min-w-40 flex-1 text-sm font-bold text-ink">{l.title}</span>
                {showing ? (
                  <span className="px-3 text-xs font-bold text-ink-dim">Progress below</span>
                ) : (
                  <Button variant="quiet" className="border-0" onClick={() => onShow(l.id)}>
                    Show progress
                  </Button>
                )}
                {!readOnly && (
                  <>
                    <span className="flex">
                      <button
                        type="button"
                        disabled={working || i === 0}
                        onClick={() => void act({ moveLessonId: l.id, by: -1 })}
                        aria-label={`Move ${l.title} earlier`}
                        className="grid h-11 w-11 cursor-pointer place-items-center rounded-md text-ink-dim hover:bg-bg hover:text-ink disabled:cursor-default disabled:opacity-30"
                      >
                        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                          <path d="M3 10l5-5 5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        disabled={working || i === info.lessons.length - 1}
                        onClick={() => void act({ moveLessonId: l.id, by: 1 })}
                        aria-label={`Move ${l.title} later`}
                        className="grid h-11 w-11 cursor-pointer place-items-center rounded-md text-ink-dim hover:bg-bg hover:text-ink disabled:cursor-default disabled:opacity-30"
                      >
                        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                          <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </button>
                    </span>
                    <LessonDeadline
                      due={l.dueAt}
                      overdue={info.overdue[l.id] ?? 0}
                      disabled={working}
                      onSet={(ms) => void act({ deadlineLessonId: l.id, dueAt: ms })}
                    />
                    <Button variant="quiet" className="border-0" disabled={working} onClick={() => void act({ removeLessonId: l.id })}>
                      Take away
                    </Button>
                  </>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {info.lessons.some((l) => l.dueAt != null) && (
        <p className="mt-2 text-xs text-ink-dim">
          A deadline is a gentle nudge, never a lock — {vocab.students} can always still finish. If one slips by, Gloam quietly lets them know it was waiting.
        </p>
      )}
      {!readOnly && (
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {library === null ? null : free.length ? (
          <>
            <label htmlFor="add-lesson" className="text-sm font-bold text-ink">
              Add a lesson
            </label>
            <select id="add-lesson" value={chosen} onChange={(e) => setPick(e.target.value)} className="min-h-11 max-w-full rounded-md border border-line bg-panel px-3 text-sm">
              {groups.map((g) => (
                <optgroup key={g.unit.id} label={g.unit.title}>
                  {g.lessons.length > 1 && <option value={`unit:${g.unit.id}`}>{`All ${g.lessons.length} approved lessons in this unit`}</option>}
                  {g.lessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title}
                    </option>
                  ))}
                </optgroup>
              ))}
              {loose.length > 0 && (
                <optgroup label={groups.length ? "Lessons on their own" : "Your lessons"}>
                  {loose.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            <Button onClick={add} disabled={working || !chosen}>
              Add to {vocab.class}
            </Button>
          </>
        ) : (
          <p className="text-sm text-ink-dim">{info.lessons.length ? "Every approved lesson is already here." : "You don't have an approved lesson yet."}</p>
        )}
        {showNewLessons && (
          <Link href="/teacher/lessons/new" className="min-h-11 content-center px-1 text-sm font-bold text-ink-dim underline underline-offset-4 hover:text-ink">
            New lessons from your notes
          </Link>
        )}
      </div>
      )}
    </section>
  );
}

/**
 * A student's Ways to play, for an accommodation (from their plan, or because they asked). They can still
 * change these themselves. Only this teacher sees them here: never in summaries, the spreadsheet or exports.
 */
function AccessSettings({ nickname, access, onChange }: { nickname: string; access: Access; onChange: (patch: Partial<Access>) => void }) {
  const vocab = useVocab();
  const box = "h-6 w-6 accent-[var(--t-accent)]";
  const select = "min-h-11 rounded-md border border-line bg-bg px-2 font-normal";
  return (
    <details className="border-b border-line px-5 py-3 text-sm">
      <summary className="min-h-11 cursor-pointer content-center font-bold text-ink">Ways to play for {nickname}</summary>
      <p className="mt-1 text-xs text-ink-dim">
        Switch on what helps (for example from a {vocab.student}&apos;s learning plan). {nickname} can still change them. This shows only what you switch on here, never what {nickname} picks for
        themselves, and nobody else sees it.
      </p>
      <div className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
        <label className="flex min-h-11 items-center gap-2 text-ink">
          <input type="checkbox" className={box} checked={access.voice} onChange={(e) => onChange({ voice: e.target.checked })} />
          Talk instead of typing
        </label>
        <label className="flex min-h-11 items-center gap-2 text-ink">
          <input type="checkbox" className={box} checked={access.contrast} onChange={(e) => onChange({ contrast: e.target.checked })} />
          Stronger contrast
        </label>
        <label className="flex min-h-11 items-center gap-2 text-ink">
          <input type="checkbox" className={box} checked={access.calm} onChange={(e) => onChange({ calm: e.target.checked })} />
          Less motion
        </label>
        <label className="flex min-h-11 items-center gap-2 text-ink">
          <input type="checkbox" className={box} checked={access.sound} onChange={(e) => onChange({ sound: e.target.checked })} />
          Sound effects
        </label>
        <label className="flex items-center justify-between gap-2 font-bold text-ink">
          Read aloud
          <select className={select} value={access.readAloud} onChange={(e) => onChange({ readAloud: e.target.value as Access["readAloud"] })}>
            <option value="off">Off</option>
            <option value="button">With a button</option>
            <option value="auto">Every line</option>
          </select>
        </label>
        <label className="flex items-center justify-between gap-2 font-bold text-ink">
          Text size
          <select className={select} value={access.text} onChange={(e) => onChange({ text: Number(e.target.value) as Access["text"] })}>
            <option value={0}>Normal</option>
            <option value={1}>Bigger</option>
            <option value={2}>Biggest</option>
          </select>
        </label>
        <label className="flex items-center justify-between gap-2 font-bold text-ink sm:col-span-2">
          Easier reading
          <select className={select} value={access.reading} onChange={(e) => onChange({ reading: e.target.value as Access["reading"] })}>
            <option value="normal">Normal</option>
            <option value="spaced">More space</option>
            <option value="dyslexic">Dyslexia-friendly font</option>
          </select>
        </label>
      </div>
    </details>
  );
}

/**
 * When the class clears itself out (privacy by default: the end of the school year). Students' work
 * shouldn't be kept longer than it's useful, so the teacher always sees the date and can change it.
 */
function DeleteDate({ when, rule, onChange }: { when: string | null; rule: Info["retention"]; onChange: (when: number | null) => void }) {
  const vocab = useVocab();
  const school = vocab.theTeacher === "the teacher"; // the school flow keeps every word exactly as it was
  const [editing, setEditing] = useState(false);
  const day = when ? new Date(when) : null;
  const [pick, setPick] = useState(day ? day.toISOString().slice(0, 10) : "");
  const [tomorrow] = useState(() => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10));
  const nice = (d: Date) => d.toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric" });
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-ink-dim">
      <span>
        {day ? (
          <>
            This {vocab.class} and its {vocab.students}&apos; work will be deleted by itself on <span className="font-bold text-ink">{nice(day)}</span>.
          </>
        ) : rule === "after-a-year" ? (
          `This ${vocab.class} and its ${vocab.students}' work are deleted a year after the ${vocab.class} was last used${school ? " (unless your school board sets a different time)" : ""}.`
        ) : (
          `This ${vocab.class} and its ${vocab.students}' work are kept until you delete them.`
        )}
      </span>
      {editing ? (
        <span className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 font-bold text-ink">
            Delete on
            <input type="date" value={pick} min={tomorrow} onChange={(e) => setPick(e.target.value)} className="min-h-11 rounded-md border border-line bg-panel px-2 font-normal" />
          </label>
          <Button
            variant="quiet"
            disabled={!pick}
            onClick={() => {
              const [y, m, d] = pick.split("-").map(Number);
              onChange(new Date(y, m - 1, d, 23, 59).getTime());
              setEditing(false);
            }}
          >
            Save date
          </Button>
          <Button
            variant="quiet"
            className="border-0"
            onClick={() => {
              onChange(null);
              setEditing(false);
            }}
          >
            {rule === "after-a-year" ? (school ? "Use the school's rule" : "Use the default rule") : "Keep until I delete it"}
          </Button>
        </span>
      ) : (
        <button type="button" onClick={() => setEditing(true)} className="min-h-11 cursor-pointer rounded-md px-2 font-bold text-ink underline underline-offset-4">
          Change
        </button>
      )}
    </div>
  );
}

/**
 * Gloam's candles for one student, which the teacher can correct. They're the AI's estimate of how well each
 * idea was explained, not a mark: the teacher has the last word (human oversight of the AI).
 */
function Candles({
  nickname,
  concepts,
  understanding,
  onSet,
}: {
  nickname: string;
  concepts: { id: string; name: string }[];
  understanding: Record<string, number>;
  onSet: (conceptId: string, level: number) => void;
}) {
  const words = ["Not yet", "A spark", "Flickering", "Lit"];
  return (
    <details className="border-b border-line px-5 py-3 text-sm">
      <summary className="min-h-11 cursor-pointer content-center font-bold text-ink">Correct {nickname}&apos;s candles</summary>
      <p className="mt-1 text-xs text-ink-dim">The candles are Gloam&apos;s AI estimate, not a mark. If you read the conversation and Gloam got it wrong, change it here.</p>
      <ul className="mt-3 space-y-2">
        {concepts.map((c) => (
          <li key={c.id}>
            <label className="flex items-center justify-between gap-3 text-ink">
              <span className="flex min-w-0 items-center gap-2">
                <CandleMark level={understanding[c.id] ?? 0} size={20} />
                <span className="truncate">{c.name}</span>
              </span>
              <select value={understanding[c.id] ?? 0} onChange={(e) => onSet(c.id, Number(e.target.value))} className="min-h-11 rounded-md border border-line bg-bg px-2">
                {words.map((w, i) => (
                  <option key={w} value={i}>
                    {w}
                  </option>
                ))}
              </select>
            </label>
          </li>
        ))}
      </ul>
    </details>
  );
}
