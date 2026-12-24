"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AdminStats } from "@/lib/admin/stats";

/**
 * Protégé mission control. A dark, standalone console behind one password (ADMIN_PASSWORD): live counts, graphs of
 * the whole history (built from raw timestamps), and every table — schools, classes, teachers, the most active
 * students, what the class struggles with, and a live activity feed. Self-contained styling (arbitrary values), so
 * it owes nothing to the teacher or student themes.
 */

type Check = { configured: boolean; authed: boolean };

export function AdminApp() {
  const [check, setCheck] = useState<Check | null>(null);
  const [data, setData] = useState<AdminStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/admin/data");
    if (res.ok) {
      setData(await res.json());
      setError(null);
    } else if (res.status === 401) setCheck((c) => (c ? { ...c, authed: false } : c));
  }, []);

  useEffect(() => {
    void fetch("/api/admin/check")
      .then((r) => r.json())
      .then((c: Check) => {
        setCheck(c);
        if (c.authed) void refresh();
      })
      .catch(() => setError("Couldn't reach the server."));
  }, [refresh]);

  // auto-refresh the live numbers every 20s while signed in
  useEffect(() => {
    if (!check?.authed) return;
    const id = setInterval(refresh, 20_000);
    return () => clearInterval(id);
  }, [check?.authed, refresh]);

  if (!check) return <Screen>{error ?? "Loading…"}</Screen>;
  if (!check.configured) return <Screen>No admin password is set yet. Set <Code>ADMIN_PASSWORD</Code> on the server (Vercel → Settings → Environment Variables), redeploy, then reload this page.</Screen>;
  if (!check.authed) return <Gate onIn={() => { setCheck({ ...check, authed: true }); void refresh(); }} />;
  if (!data) return <Screen>Reading the whole history…</Screen>;
  return <Dashboard data={data} onRefresh={refresh} />;
}

function Screen({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-[#080b0a] px-6 text-center text-[15px] text-[#9fb0a6]">
      <p className="max-w-md leading-relaxed">{children}</p>
    </div>
  );
}
const Code = ({ children }: { children: React.ReactNode }) => <code className="rounded bg-[#1a2420] px-1.5 py-0.5 text-[#d6ee8a]">{children}</code>;

function Gate({ onIn }: { onIn: () => void }) {
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!pw || busy) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/admin/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
      const j = await res.json();
      if (j.ok) onIn();
      else setErr(j.error ?? "That didn't work.");
    } catch {
      setErr("Couldn't reach the server.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="grid min-h-dvh place-items-center bg-[#080b0a] px-6">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="text-2xl font-bold tracking-tight text-[#e8efe9]">Protégé</div>
          <div className="mt-1 text-sm text-[#7d8d84]">mission control</div>
        </div>
        <div className="rounded-2xl border border-[#26332e] bg-[#0e1413] p-6 shadow-2xl">
          <label className="block text-xs font-bold uppercase tracking-wide text-[#7d8d84]">Admin password</label>
          <div className="relative mt-2">
            <input
              type={show ? "text" : "password"}
              value={pw}
              autoFocus
              onChange={(e) => setPw(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              className="w-full rounded-lg border border-[#2a3832] bg-[#070a09] px-3 py-2.5 pr-11 text-[#e8efe9] outline-none focus:border-[#d6ee8a]"
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? "Hide password" : "Show password"}
              aria-pressed={show}
              className="absolute inset-y-0 right-0 grid w-11 place-items-center text-[#7d8d84] transition-colors hover:text-[#e8efe9]"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {show ? (
                  <>
                    <path d="M3 3l18 18" />
                    <path d="M10.6 10.6a3 3 0 0 0 4.2 4.2" />
                    <path d="M9.9 4.6A10.9 10.9 0 0 1 12 4.4c6.5 0 10 7 10 7a18.5 18.5 0 0 1-3.2 4.2" />
                    <path d="M6.1 6.1A18.5 18.5 0 0 0 2 11.4s3.5 7 10 7a10.9 10.9 0 0 0 3-.4" />
                  </>
                ) : (
                  <>
                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                  </>
                )}
              </svg>
            </button>
          </div>
          {err && <p className="mt-2 text-sm text-[#e58f8f]">{err}</p>}
          <button onClick={submit} disabled={busy || !pw} className="mt-4 w-full rounded-lg bg-[#d6ee8a] py-2.5 font-bold text-[#0a1005] transition hover:brightness-105 disabled:opacity-40">
            {busy ? "…" : "Enter"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Dashboard({ data, onRefresh }: { data: AdminStats; onRefresh: () => void }) {
  const o = data.overview;
  const signOut = async () => {
    await fetch("/api/admin/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ signOut: true }) });
    location.reload();
  };
  return (
    <div className="min-h-dvh bg-[#080b0a] text-[#e8efe9]">
      <div className="mx-auto max-w-[1200px] px-5 py-8 sm:px-8">
        {/* header */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight">Protégé · mission control</h1>
            <p className="mt-0.5 flex items-center gap-2 text-sm text-[#7d8d84]">
              <span aria-hidden="true" className={`inline-block h-2 w-2 rounded-full ${o.activeNow > 0 ? "bg-[#d6ee8a]" : "bg-[#3a4842]"}`} style={o.activeNow > 0 ? { boxShadow: "0 0 8px #d6ee8a" } : undefined} />
              {o.activeNow > 0 ? `${o.activeNow} teaching right now` : "nobody teaching this minute"} · updated {new Date(data.now).toLocaleTimeString()}
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={onRefresh} className="rounded-lg border border-[#2a3832] bg-[#0e1413] px-4 py-2 text-sm font-bold text-[#cdd9d1] transition hover:border-[#4a5a52]">Refresh</button>
            <button onClick={signOut} className="rounded-lg border border-[#2a3832] bg-[#0e1413] px-4 py-2 text-sm text-[#7d8d84] transition hover:border-[#4a5a52]">Sign out</button>
          </div>
        </header>

        {/* top stats */}
        <section className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Students" value={o.students} sub={`${o.activeToday} active today`} glow />
          <Stat label="Teachers" value={o.teachers} sub={`${o.schools} school${o.schools === 1 ? "" : "s"}`} />
          <Stat label="Classes" value={o.classes} sub={`${o.lessons} lessons`} />
          <Stat label="Lessons taught" value={o.sessions} sub={`${o.finished} finished`} />
          <Stat label="Student messages" value={o.studentMessages.toLocaleString()} sub="all time" />
          <Stat label="Ideas lit" value={o.conceptsCleared.toLocaleString()} sub="candles reached full" />
          <Stat label="Hours taught" value={o.hoursTaught} sub="across all students" />
          <Stat label="Est. AI cost" value={`$${o.estCostUsd.toFixed(2)}`} sub="all time, approx" />
        </section>

        {/* charts */}
        <section className="mt-5 grid gap-4 lg:grid-cols-2">
          <Panel title="Student messages per day" hint="the whole history, in Toronto days">
            <Bars data={data.days.map((d) => ({ label: d.day, value: d.messages }))} color="#d6ee8a" />
          </Panel>
          <Panel title="Active students per day" hint="distinct students who taught that day">
            <Bars data={data.days.map((d) => ({ label: d.day, value: d.activeStudents }))} color="#8ec5dc" />
          </Panel>
          <Panel title="New students joined per day">
            <Bars data={data.days.map((d) => ({ label: d.day, value: d.newStudents }))} color="#f4c66a" />
          </Panel>
          <Panel title="Minutes taught per day">
            <Bars data={data.days.map((d) => ({ label: d.day, value: d.minutes }))} color="#c9a7e6" />
          </Panel>
        </section>

        {/* schools + struggled */}
        <section className="mt-5 grid gap-4 lg:grid-cols-2">
          <Panel title="Schools">
            <Table head={["School", "Teachers", "Classes", "Students", "Messages"]} rows={data.schools.map((s) => [s.name, s.teachers, s.classes, s.students, s.messages.toLocaleString()])} />
            {!data.schools.length && <Empty>No schools yet.</Empty>}
          </Panel>
          <Panel title="What classes struggle with" hint="ideas students got wrong most">
            <Table head={["Idea", "Lesson", "Got it wrong"]} rows={data.struggled.map((s) => [s.concept, s.lesson, s.wrong])} />
            {!data.struggled.length && <Empty>Nothing judged wrong yet.</Empty>}
          </Panel>
        </section>

        {/* classes */}
        <section className="mt-5">
          <Panel title="Classes" hint="busiest first">
            <Table
              head={["Class", "Grade", "Students", "Messages", "Finished", "Minutes", "Mastery"]}
              rows={data.classes.map((c) => [c.name, grade(c.grade), c.students, c.messages.toLocaleString(), c.finished, c.minutes, <Meter key="m" v={c.mastery} />])}
            />
            {!data.classes.length && <Empty>No classes yet.</Empty>}
          </Panel>
        </section>

        {/* teachers + top students */}
        <section className="mt-5 grid gap-4 lg:grid-cols-2">
          <Panel title="Teachers" hint="newest signups first">
            <Table head={["Name", "School", "Classes", "Students", "Joined"]} rows={data.teachers.map((t) => [<span key="n">{t.name}{t.owner ? <span className="ml-1 text-xs font-bold text-[#d6ee8a]">(owner)</span> : null}<br /><span className="text-xs text-[#7d8d84]">{t.email}</span></span>, t.school, t.classes, t.students, when(t.joinedAt)])} />
          </Panel>
          <Panel title="Every student" hint="all of them, most active first · minutes + days = the engagement read">
            <Table
              head={["Nickname", "Class", "Messages", "Minutes", "Visits", "Days active", "Into it?", "Last seen"]}
              rows={data.topStudents.map((s) => [
                s.nickname,
                s.klass,
                s.messages,
                s.minutes,
                s.sessions,
                s.activeDays,
                s.returned ? "coming back" : s.activeDays === 1 ? "one day" : "—",
                s.lastSeen ? when(s.lastSeen) : "—",
              ])}
            />
            {!data.topStudents.length && <Empty>No students yet.</Empty>}
          </Panel>
        </section>

        {/* activity feed */}
        <section className="mt-5 mb-10">
          <Panel title="Recent activity">
            <ul className="divide-y divide-[#1a2420]">
              {data.recent.map((r, i) => (
                <li key={i} className="flex items-center gap-3 py-2 text-sm">
                  <span className="w-16 shrink-0 text-xs font-bold uppercase tracking-wide text-[#7d8d84]">{r.kind === "teacher" ? "teacher" : r.kind === "finish" ? "finished" : "student"}</span>
                  <span className="flex-1 text-[#cdd9d1]">{r.text}</span>
                  <span className="shrink-0 text-xs text-[#7d8d84]">{when(r.at)}</span>
                </li>
              ))}
            </ul>
            {!data.recent.length && <Empty>Nothing yet.</Empty>}
          </Panel>
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value, sub, glow }: { label: string; value: number | string; sub?: string; glow?: boolean }) {
  return (
    <div className={`rounded-xl border bg-[#0e1413] p-4 ${glow ? "border-[#3f5a2e]" : "border-[#202b26]"}`}>
      <div className="text-xs font-bold uppercase tracking-wide text-[#7d8d84]">{label}</div>
      <div className={`mt-1 text-3xl font-bold tabular-nums ${glow ? "text-[#d6ee8a]" : "text-[#e8efe9]"}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-[#7d8d84]">{sub}</div>}
    </div>
  );
}

function Panel({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-[#202b26] bg-[#0c110f] p-4 sm:p-5">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-bold text-[#e8efe9]">{title}</h2>
        {hint && <span className="text-xs text-[#6b7a71]">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-sm text-[#6b7a71]">{children}</p>;
}

/** A hand-built SVG bar chart, scaled to its max, labelled sparsely. */
function Bars({ data, color }: { data: { label: string; value: number }[]; color: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const W = 560;
  const H = 150;
  const pad = 22;
  const bw = (W - pad * 2) / data.length;
  return (
    <div ref={useRef(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="bar chart">
        {[0.25, 0.5, 0.75, 1].map((g) => (
          <line key={g} x1={pad} x2={W - pad} y1={pad + (H - pad * 2) * (1 - g)} y2={pad + (H - pad * 2) * (1 - g)} stroke="#1a2420" strokeWidth={1} />
        ))}
        {data.map((d, i) => {
          const h = ((d.value / max) * (H - pad * 2));
          const x = pad + i * bw;
          const y = H - pad - h;
          return (
            <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={x + bw * 0.12} y={y} width={bw * 0.76} height={Math.max(0, h)} rx={2} fill={color} opacity={hover === null || hover === i ? 0.9 : 0.4} />
              {hover === i && (
                <text x={x + bw / 2} y={y - 5} textAnchor="middle" className="fill-[#e8efe9] text-[11px] font-bold">
                  {d.value}
                </text>
              )}
            </g>
          );
        })}
        {data.map((d, i) =>
          i % Math.ceil(data.length / 6) === 0 ? (
            <text key={`l${i}`} x={pad + i * bw + bw / 2} y={H - 6} textAnchor="middle" className="fill-[#5f6e65] text-[9px]">
              {d.label.slice(5)}
            </text>
          ) : null,
        )}
      </svg>
      <div className="mt-1 text-right text-xs text-[#6b7a71]">peak {max}</div>
    </div>
  );
}

function Meter({ v }: { v: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="relative h-1.5 w-16 overflow-hidden rounded-full bg-[#1a2420]">
        <span className="absolute inset-y-0 left-0 rounded-full bg-[#f4c66a]" style={{ width: `${Math.round(v * 100)}%` }} />
      </span>
      <span className="text-xs tabular-nums text-[#9fb0a6]">{Math.round(v * 100)}%</span>
    </span>
  );
}

function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  if (!rows.length) return null;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wide text-[#6b7a71]">
            {head.map((h, i) => (
              <th key={i} className="pb-2 pr-3 font-bold">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#161f1b]">
          {rows.map((r, i) => (
            <tr key={i} className="text-[#cdd9d1]">
              {r.map((c, j) => (
                <td key={j} className={`py-2 pr-3 align-top ${j === 0 ? "font-bold text-[#e8efe9]" : "tabular-nums"}`}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const grade = (g: number) => (g === 0 ? "K" : `${g}`);
function when(ms: number): string {
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
