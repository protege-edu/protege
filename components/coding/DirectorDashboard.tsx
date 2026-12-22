"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import type { DojoClass } from "@/lib/teacher/dojo";
import type { EarnedToday, Reward } from "@/lib/teacher/rewards";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/teacher/kit";
import { Lantern } from "@/components/teacher/Lantern";
import { useCalmMotion } from "@/lib/useCalmMotion";

async function post<T>(body: unknown): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const res = await fetch("/api/coding/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    return res.ok ? { ok: true, data } : { ok: false, error: data.error ?? "Something went wrong. Try again." };
  } catch {
    return { ok: false, error: "Can't reach Protégé. Check the internet, then try again." };
  }
}

/**
 * THE DIRECTOR DASHBOARD OVERVIEW (coding-centre spine — point 9, see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * A director (reused teacher) sees every dojo + each ninja's belt + level at a glance. The dojo code is the class
 * join code — shown so staff put it on the laptops / read it to ninjas. Nicknames only, no scores, nothing personal.
 *
 * VISUAL: the SAME light "field journal" product theme as the per-dojo dashboard at /coding/dojo/[id] (which reuses
 * the school teacher ClassDashboard). It uses the teacher Shell (light paper, header nav + Sign out) and the teacher
 * kit — so the whole DIRECTOR management experience is ONE consistent product. The warm dark coral idiom is kept for
 * KID-facing pages only (the hub, the check-in). The teacher --t-* teal/paper palette is applied via
 * `data-theme="teacher"` on the wrapper, exactly as the school teacher layout does, so this surface paints light
 * regardless of the dark document default. Gold is never used here — gold means understanding only.
 */

/** A sensei turning live Gloam (AI) on/off for one ninja — the recorded consent flag. Default off (scripted). */
function NinjaAIToggle({ id, on }: { id: string; on: boolean }) {
  const router = useRouter();
  const [val, setVal] = useState(on);
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    const next = !val;
    const r = await post({ action: "ninja-ai", studentId: id, on: next });
    setBusy(false);
    if (r.ok) {
      setVal(next);
      router.refresh();
    }
  };
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      title="Live Gloam (AI) for this ninja — on only with recorded parent consent"
      aria-pressed={val}
      className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors disabled:opacity-50 ${
        val
          ? "border-[var(--t-accent)] bg-[var(--t-accent)]/10 text-[var(--t-accent)]"
          : "border-line text-ink-dim hover:text-ink"
      }`}
    >
      {val ? "AI on" : "AI off"}
    </button>
  );
}

export function DirectorDashboard({
  director,
  dojos,
  senseiCode,
  reward,
  earned,
}: {
  director: string;
  dojos: DojoClass[];
  senseiCode: string | null;
  reward: Reward;
  earned: EarnedToday;
}) {
  const router = useRouter();
  const refresh = () => router.refresh();
  // a full reload on sign-out, so nothing from a director's pages stays in memory (shared centre computers)
  const signOut = async () => {
    await fetch("/api/teacher/auth", { method: "DELETE" });
    window.location.replace("/coding");
  };
  return (
    // the SAME light "field journal" teacher theme the per-dojo dashboard uses (reuses the school ClassDashboard)
    <div data-theme="teacher" className="min-h-dvh">
      <div className="mx-auto max-w-[1100px] px-5 pb-20 sm:px-8">
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line py-4">
          <Link href="/coding/dojo" className="inline-flex min-h-11 items-center" aria-label="Protégé, home" data-brand>
            <span className="font-[family-name:var(--font-fraunces)] text-lg font-semibold tracking-tight text-ink">Protégé</span>
          </Link>
          <nav className="flex flex-wrap items-center gap-1 text-sm" aria-label="Director">
            <Link href="/coding/dojo/report" className="mr-1 min-h-11 content-center rounded-md px-3 font-bold text-ink-dim hover:text-ink">
              Results report
            </Link>
            <Link href="/coding" className="mr-1 min-h-11 content-center rounded-md px-3 font-bold text-ink-dim hover:text-ink">
              The lessons
            </Link>
            <Button variant="quiet" onClick={() => void signOut()} className="border-0">
              Sign out
            </Button>
          </nav>
        </header>

        <DojoDeskHeader name={director} ninjas={dojos.reduce((s, d) => s + d.ninjas.length, 0)} dojos={dojos.length} active={earned.rows.length} />

        <section className="mt-5">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <NewDojoButton onCreated={refresh} />
            <InviteButton />
          </div>
        </section>

        <div className="mt-8">
          <SenseiPanel code={senseiCode} />
        </div>

        <div className="mt-6">
          <RewardsPanel reward={reward} onSaved={refresh} />
        </div>

        <div className="mt-6">
          <EarnedTodayPanel earned={earned} />
        </div>

        {dojos.length === 0 ? (
          <div className="mt-8">
            <Sheet tone="day" radius={18} className="w-full" bodyClassName="p-5 sm:p-7">
              <p className="text-md leading-relaxed text-ink">
                You don&apos;t have a dojo yet. Tap <span className="font-bold text-[var(--t-accent)]">New dojo</span> above, put its code on the laptops, and ninjas join with it and start checking in.
              </p>
            </Sheet>
          </div>
        ) : (
          <div className="mt-8 space-y-6">
            {dojos.map((d) => (
              <Sheet key={d.id} tone="day" radius={18} seed={d.id} className="w-full" bodyClassName="p-5 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <DojoName id={d.id} name={d.name} onRenamed={refresh} />
                  <div className="flex flex-wrap items-center gap-3">
                    {d.code && (
                      <span className="inline-flex items-center gap-2.5 rounded-xl border border-line bg-chip px-3.5 py-2">
                        <span className="text-[11px] font-bold tracking-widest uppercase text-ink-dim">Dojo code</span>
                        <span className="font-[family-name:var(--font-fraunces)] text-base tracking-wide tabular-nums font-bold text-ink">{d.code}</span>
                      </span>
                    )}
                    {/* the SAME rich per-dojo dashboard a school teacher gets for a class, worded for a coding centre */}
                    <Link
                      href={`/coding/dojo/${d.id}`}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-[var(--t-accent)] px-4 text-sm font-bold text-[var(--t-accent-ink)] transition-colors hover:bg-[var(--t-accent-hover)]"
                    >
                      Open full dashboard
                    </Link>
                  </div>
                </div>

                {d.ninjas.length === 0 ? (
                  <p className="mt-5 text-md leading-relaxed text-ink-dim">
                    No ninjas yet. They join at <span className="font-bold text-ink">protegedu.com/join</span> with the dojo code
                    {d.code ? (
                      <>
                        {" "}
                        <span className="font-bold text-[var(--t-accent)]">{d.code}</span>
                      </>
                    ) : null}{" "}
                    and a nickname.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-line">
                    {d.ninjas.map((n) => (
                      <li key={n.nickname} className="flex items-center gap-4 py-3">
                        {n.belt ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={n.belt.icon} alt="" title={n.belt.name} aria-hidden="true" className="h-10 w-auto shrink-0" />
                        ) : (
                          <span aria-hidden="true" className="h-10 w-7 shrink-0 rounded-sm border border-line" />
                        )}
                        <span className="min-w-0 flex-1 truncate font-bold text-ink">{n.nickname}</span>
                        <span className="hidden text-sm text-ink-dim sm:block">{n.lessonTitle}</span>
                        <span className="shrink-0 text-sm font-bold text-ink-dim">
                          {n.belt?.name ?? "No belt yet"} · Lv {n.level + 1}
                        </span>
                        <NinjaAIToggle id={n.id} on={n.aiOn} />
                        <Link
                          href={`/coding/dojo/ninja/${n.id}`}
                          className="shrink-0 text-xs font-bold text-ink-dim underline-offset-2 transition-colors hover:text-ink hover:underline"
                          title={`Read ${n.nickname}'s chat with Gloam`}
                        >
                          chat
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Sheet>
            ))}
          </div>
        )}

        <p className="mt-10 max-w-[60ch] text-xs leading-relaxed text-ink-dim">
          Levels update themselves as ninjas check in after each level. Nicknames only, data in Canada — no family emails, no scores.
        </p>
      </div>
    </div>
  );
}

/**
 * The lantern-keeper's welcome — EXACTLY the school teacher's DeskHeader (painted panel, a warm honest line, and
 * Gloam's lantern on its curly stalk, UNLIT until ninjas start teaching, then a steady gold flame), worded for the
 * dojo. Same product, same greeting; only the nouns change (ninjas / dojos). Gold is understanding only.
 */
function DojoDeskHeader({ name, ninjas, dojos, active }: { name: string; ninjas: number; dojos: number; active: number }) {
  const calm = useCalmMotion();
  const [greeting] = useState(() => {
    const h = new Date().getHours();
    return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  });
  const lit = ninjas > 0;
  // the WHOLE name the director typed, exactly as entered (spaces, titles like "Mr. Test", anything) — just trimmed + length-capped
  const shownName = (name ?? "").trim().replace(/\s+/g, " ").slice(0, 48);

  let pulse: string;
  if (dojos === 0) pulse = "Your desk is ready. Make a dojo, put its code on the laptops, and your first ninjas will arrive.";
  else if (ninjas === 0) pulse = `${countWord(dojos, "dojo", "dojos")} set up. Show your ninjas the code, and watch them arrive.`;
  else pulse = `${countWord(ninjas, "ninja", "ninjas")} teaching Gloam across ${countWord(dojos, "dojo", "dojos")}${active ? `, ${active} checked in today` : ""}.`;

  return (
    <motion.div initial={calm ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} className="mt-6">
      <Sheet seed="dojo-desk" tone="day" radius={20}>
        <div className="flex items-center gap-4 px-6 py-6 sm:px-8">
          <div className="min-w-0 flex-1">
            <h1 className="font-[family-name:var(--font-fraunces)] text-2xl leading-tight font-semibold tracking-tight text-ink sm:text-3xl">
              {greeting}
              {shownName ? <>, {shownName}</> : ""}.
            </h1>
            <p className="mt-2 max-w-[54ch] text-md leading-relaxed text-ink-dim">{pulse}</p>
          </div>
          <Lantern lit={lit} calm={calm} />
        </div>
      </Sheet>
    </motion.div>
  );
}

function countWord(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Make another dojo in one step — just a name. Reuses createClass (senior grade) via /api/coding/auth. */
function NewDojoButton({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const r = await post<{ dojoId: string }>({ action: "new-dojo", name });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setName("");
    setOpen(false);
    onCreated();
  };
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-sm font-bold text-[var(--t-accent)] underline-offset-4 hover:underline">
        New dojo
      </button>
    );
  return (
    <form onSubmit={create} className="inline-flex flex-wrap items-center gap-2">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        autoFocus
        placeholder="Dojo name"
        className="min-h-11 w-48 rounded-md border border-line bg-bg px-3 text-sm text-ink outline-none focus:border-[var(--t-accent)]"
      />
      <Button type="submit" disabled={busy || !name.trim()}>
        {busy ? "…" : "Create"}
      </Button>
      <button type="button" onClick={() => (setOpen(false), setErr(null))} className="text-sm font-bold text-ink-dim">
        Cancel
      </button>
      {err && <span className="w-full text-sm font-bold text-[var(--t-warn)]">{err}</span>}
    </form>
  );
}

/** A dojo's name with an inline rename (a director edits its label in place). */
function DojoName({ id, name, onRenamed }: { id: string; name: string; onRenamed: () => void }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim() || value.trim() === name) return setEditing(false);
    setBusy(true);
    const r = await post({ action: "rename-dojo", dojoId: id, name: value });
    setBusy(false);
    setEditing(false);
    if (r.ok) onRenamed();
  };
  if (editing)
    return (
      <form onSubmit={save} className="inline-flex flex-wrap items-center gap-2">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoFocus
          className="min-h-11 w-56 rounded-md border border-line bg-bg px-3 font-[family-name:var(--font-fraunces)] text-xl font-semibold text-ink outline-none focus:border-[var(--t-accent)]"
        />
        <Button type="submit" disabled={busy}>
          Save
        </Button>
        <button type="button" onClick={() => (setValue(name), setEditing(false))} className="text-sm font-bold text-ink-dim">
          Cancel
        </button>
      </form>
    );
  return (
    <span className="group inline-flex items-center gap-1.5">
      <h2 className="font-[family-name:var(--font-fraunces)] text-2xl font-semibold text-ink">{name}</h2>
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="grid h-8 w-8 place-items-center rounded-md text-ink-dim transition-colors hover:bg-chip hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--t-accent)]"
        aria-label={`Rename ${name}`}
        title="Rename dojo"
      >
        <PencilIcon />
      </button>
    </span>
  );
}

function PencilIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

/**
 * The SENSEI code panel. A sensei (a reused staff member) joins the centre with this code from the sign-in on
 * /coding/sensei; the director can mint a fresh one, which retires the old one at once. No school wording — it's
 * the centre's sensei code, nothing more.
 */
function SenseiPanel({ code }: { code: string | null }) {
  const [current, setCurrent] = useState(code);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const refresh = async () => {
    setBusy(true);
    const r = await post<{ senseiCode: string }>({ action: "new-sensei-code" });
    setBusy(false);
    if (r.ok) setCurrent(r.data.senseiCode);
  };
  const copy = async () => {
    if (!current) return;
    try {
      await navigator.clipboard.writeText(current);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* the director can read it off the screen */
    }
  };
  return (
    <Sheet tone="day" radius={18} seed="sensei-code" className="w-full" bodyClassName="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-[family-name:var(--font-fraunces)] text-lg font-semibold text-ink">Add a sensei</h2>
          <p className="mt-1 max-w-[52ch] text-sm leading-relaxed text-ink-dim">
            A sensei signs in with this code to see their ninjas&apos; check-ins. Keep it to your staff — make a new one any time and the old one stops working at once.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {current && (
            <button type="button" onClick={copy} className="inline-flex items-center gap-2.5 rounded-xl border border-line bg-chip px-3.5 py-2">
              <span className="text-[11px] font-bold tracking-widest uppercase text-ink-dim">{copied ? "Copied" : "Sensei code"}</span>
              <span className="font-[family-name:var(--font-fraunces)] text-base font-bold tracking-wide text-ink">{current}</span>
            </button>
          )}
          <Button variant="quiet" onClick={() => void refresh()} disabled={busy}>
            {busy ? "…" : "New code"}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

/**
 * THE REWARD CONTROL (coding-centre — BUILD 3 point 1). Every centre sets its OWN reward: an on/off toggle, the
 * reward NAME the director TYPES (never a hardcoded brand), and the AMOUNT handed out per completed check-in. When
 * on, a ninja who genuinely finishes a check-in sees a big "you earned it" screen, and the "earned today" list
 * below tells senseis who to pay. Protégé stores no balances and pays nothing — it only tells the sensei.
 */
function RewardsPanel({ reward, onSaved }: { reward: Reward; onSaved: () => void }) {
  const [on, setOn] = useState(reward.on);
  const [name, setName] = useState(reward.name);
  const [amount, setAmount] = useState(reward.amount ? String(reward.amount) : "");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const save = async (next?: Partial<{ on: boolean; name: string; amount: string }>) => {
    const body = {
      action: "reward" as const,
      on: next?.on ?? on,
      name: (next?.name ?? name).trim(),
      amount: Math.max(0, Math.floor(Number(next?.amount ?? amount) || 0)),
    };
    setBusy(true);
    setErr(null);
    const r = await post<{ reward: Reward }>(body);
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
    onSaved();
  };

  const toggle = () => {
    const next = !on;
    setOn(next);
    void save({ on: next });
  };

  return (
    <Sheet tone="day" radius={18} seed="rewards" className="w-full" bodyClassName="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-[family-name:var(--font-fraunces)] text-lg font-semibold text-ink">Rewards</h2>
          <p className="mt-1 max-w-[56ch] text-sm leading-relaxed text-ink-dim">
            When a ninja really finishes a check-in, show a big &ldquo;you earned it&rdquo; screen. Name your own reward and set how much each check-in is worth. Protégé never pays anything — it just tells your sensei who earned what.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          <span className={`text-xs font-bold tracking-wide uppercase ${on ? "text-[var(--t-accent)]" : "text-ink-dim"}`}>{on ? "On" : "Off"}</span>
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-label="Rewards on or off"
            onClick={toggle}
            disabled={busy}
            className="relative inline-flex h-8 w-[3.4rem] shrink-0 items-center rounded-full border transition-colors disabled:opacity-60"
            style={{ background: on ? "var(--t-accent)" : "var(--t-chip)", borderColor: on ? "var(--t-accent-hover)" : "var(--t-line)" }}
          >
            <span
              className="inline-block h-6 w-6 rounded-full shadow-[0_1px_3px_rgba(0,0,0,0.25)] transition-transform"
              style={{ background: on ? "#fff" : "var(--t-panel-2, var(--t-panel))", transform: on ? "translateX(1.55rem)" : "translateX(0.2rem)" }}
            />
          </button>
        </div>
      </div>

      {on && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
          className="mt-5 flex flex-wrap items-end gap-4"
        >
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold tracking-wide uppercase text-ink-dim">Reward name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => void save()}
              maxLength={40}
              placeholder="e.g. Ninja Bucks"
              className="min-h-11 w-56 rounded-md border border-line bg-bg px-3 text-sm text-ink outline-none focus:border-[var(--t-accent)]"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold tracking-wide uppercase text-ink-dim">Per check-in</span>
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ""))}
              onBlur={() => void save()}
              inputMode="numeric"
              placeholder="5"
              className="min-h-11 w-24 rounded-md border border-line bg-bg px-3 text-sm tabular-nums text-ink outline-none focus:border-[var(--t-accent)]"
            />
          </label>
          <Button type="submit" disabled={busy}>
            {busy ? "…" : saved ? "Saved" : "Save"}
          </Button>
          {name.trim() && Number(amount) > 0 && (
            <span className="text-sm text-ink-dim">
              Ninjas earn <span className="font-bold text-[var(--t-accent)]">{Number(amount)} {name.trim()}</span> per check-in.
            </span>
          )}
        </form>
      )}
      {!on && (
        <p className="mt-4 text-sm text-ink-dim">
          Rewards are off — a finished check-in still feels like a win (Gloam levels up). Turn this on to add your own reward.
        </p>
      )}
      {err && <p className="mt-3 text-sm font-bold text-[var(--t-warn)]">{err}</p>}
    </Sheet>
  );
}

/**
 * WHO EARNED WHAT TODAY (coding-centre — BUILD 3 point 4). The ninjas who genuinely completed a check-in today,
 * across every dojo, with the count × the configured amount = what a sensei hands out. Derived from real finished
 * coding sessions; nicknames only, never a score. When rewards are off it shows plain completion counts.
 */
function EarnedTodayPanel({ earned }: { earned: EarnedToday }) {
  const { reward, rows } = earned;
  const total = rows.reduce((sum, r) => sum + r.checkIns, 0);
  return (
    <Sheet tone="day" radius={18} seed="earned-today" className="w-full" bodyClassName="p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-[family-name:var(--font-fraunces)] text-lg font-semibold text-ink">Earned today</h2>
        {reward.on && total > 0 && (
          <span className="text-sm font-bold text-[var(--t-accent)]">
            {total * reward.amount} {reward.name} to hand out
          </span>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm leading-relaxed text-ink-dim">
          No check-ins yet today. When a ninja finishes one, they show up here so you know who to {reward.on ? "reward" : "celebrate"}.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {rows.map((r) => (
            <li key={`${r.dojo}-${r.nickname}`} className="flex items-center gap-4 py-2.5">
              <span className="min-w-0 flex-1 truncate font-bold text-ink">{r.nickname}</span>
              <span className="hidden text-sm text-ink-dim sm:block">{r.dojo}</span>
              <span className="shrink-0 text-sm font-bold tabular-nums text-ink-dim">
                {r.checkIns} check-in{r.checkIns === 1 ? "" : "s"}
              </span>
              {reward.on && (
                <span className="shrink-0 rounded-lg bg-[var(--t-accent)]/10 px-2.5 py-1 text-sm font-bold tabular-nums text-[var(--t-accent)]">
                  {r.checkIns * reward.amount} {reward.name}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

/**
 * Centre-to-centre invite (coding-centre growth — see CODING-CENTRE.md "GO-TO-MARKET PLAN"): one owner brings
 * another in ~2 minutes. Copies a short ready-to-send message + a link to the dojo sign-up. Client-side only —
 * no payments, no accounts, nothing to set up.
 */
function InviteButton() {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = typeof window !== "undefined" ? `${window.location.origin}/coding/dojo` : "/coding/dojo";
    const message = `Hey — I've been using Protégé at my centre. After a kid finishes a level, they spend a minute teaching the idea back to a little character, which proves they really get it and gives me a note for the family. The kids love it and it's zero work for my senseis. You can start your own dojo free (no code needed) here: ${url}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Protégé for coding centres", text: message, url });
      } else {
        await navigator.clipboard.writeText(message);
        setCopied(true);
        setTimeout(() => setCopied(false), 2400);
      }
    } catch {
      try {
        await navigator.clipboard.writeText(message);
        setCopied(true);
        setTimeout(() => setCopied(false), 2400);
      } catch {
        /* nothing to do — the user can copy the link from the address bar */
      }
    }
  };
  return (
    <button type="button" onClick={share} className={`text-sm font-bold underline-offset-4 transition-colors hover:underline ${copied ? "text-ink" : "text-ink-dim"}`}>
      {copied ? "Copied — paste it to another owner" : "Invite another centre"}
    </button>
  );
}
