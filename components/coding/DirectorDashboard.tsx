"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import type { DojoClass } from "@/lib/teacher/dojo";
import type { EarnedToday, Reward } from "@/lib/teacher/rewards";
import { CodingSky } from "./CodingSky";
import { Wordmark } from "@/components/ui/Logo";
import { InkButton } from "@/components/ui/InkButton";
import { Sheet } from "@/components/ui/Sheet";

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
 * THE DIRECTOR DASHBOARD (coding-centre spine — point 9, see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * A director (reused teacher) sees every ninja's belt + level at a glance, per dojo (reused class). The dojo
 * code is the class join code — shown big so staff put it on the laptops / read it to ninjas. Read-only view;
 * nicknames only, no scores, nothing personal.
 *
 * VISUAL: the shared CodingSky + the senior night-valley palette — MOONMIST ink, WARM CORAL accent (never
 * gold, gold means understanding only). A premium, professional reporting tool — head office judges this.
 */
const CORAL = "#e07a62";
const INK = "#d3ddd6";
const DIM = "#8a9b91";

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
      className="shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors disabled:opacity-50"
      style={val ? { borderColor: "rgba(224,122,98,0.45)", background: "rgba(224,122,98,0.14)", color: CORAL } : { borderColor: "rgba(211,221,214,0.18)", color: DIM }}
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
  return (
    <main className="relative min-h-dvh overflow-hidden" style={{ color: INK, fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}>
      <CodingSky />

      <div className="relative z-10 mx-auto w-full max-w-[920px] px-6 py-9 sm:px-10 sm:py-12">
        <header className="flex items-center justify-between gap-4">
          <Wordmark tone="dark" className="text-[1.5rem]" />
          <div className="flex items-center gap-4">
            <Link href="/coding/dojo/report" className="text-[13px] font-semibold underline-offset-4 transition-colors hover:underline" style={{ color: CORAL }}>
              Results report →
            </Link>
            <button type="button" onClick={() => router.push("/coding")} className="text-[13px] font-semibold underline-offset-4 transition-colors hover:underline" style={{ color: DIM }}>
              the lessons
            </button>
          </div>
        </header>

        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: "easeOut" }} className="mt-14 sm:mt-16">
          <h1 className="voice text-[2.3rem] leading-[1.06] sm:text-[3rem]" style={{ ["--casual" as string]: 1, ["--voice-weight" as string]: 800, ["--slant" as string]: -3, color: INK }}>
            your dojo, <span style={{ color: CORAL }}>{director}.</span>
          </h1>
          <p className="mt-5 max-w-[54ch] text-[1.05rem] leading-relaxed sm:text-lg" style={{ color: DIM }}>
            Every ninja&apos;s belt and level, at a glance. No grading, no scores — just where each kid is and what their next check-in is about.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/coding/dojo/report" className="text-[14px] font-semibold underline-offset-4 hover:underline" style={{ color: CORAL }}>
              Results report →
            </Link>
            <NewDojoButton onCreated={refresh} />
            <InviteButton />
          </div>
        </motion.section>

        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.08, ease: "easeOut" }} className="mt-10">
          <SenseiPanel code={senseiCode} />
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.09, ease: "easeOut" }} className="mt-6">
          <RewardsPanel reward={reward} onSaved={refresh} />
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.1, ease: "easeOut" }} className="mt-6">
          <EarnedTodayPanel earned={earned} />
        </motion.div>

        {dojos.length === 0 ? (
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.1, ease: "easeOut" }} className="mt-8">
            <Sheet tone="night" radius={22} className="w-full" bodyClassName="p-5 sm:p-7">
              <p className="text-[15px] leading-relaxed" style={{ color: DIM }}>
                You don&apos;t have a dojo yet. Tap <span className="font-semibold" style={{ color: CORAL }}>New dojo</span> above, put its code on the laptops, and ninjas join with it and start checking in.
              </p>
            </Sheet>
          </motion.div>
        ) : (
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.1, ease: "easeOut" }} className="mt-12 space-y-6">
            {dojos.map((d) => (
              <Sheet key={d.id} tone="night" radius={22} seed={d.id} className="w-full" bodyClassName="p-5 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <DojoName id={d.id} name={d.name} onRenamed={refresh} />
                  <div className="flex items-center gap-3">
                    {/* the SAME rich per-dojo dashboard a school teacher gets for a class, worded for coding centre */}
                    <Link
                      href={`/coding/dojo/${d.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-bold transition-transform hover:-translate-y-0.5"
                      style={{ background: CORAL, color: "#1b0f0a", boxShadow: "0 8px 22px -10px rgba(224,122,98,0.6)" }}
                    >
                      Open full dashboard →
                    </Link>
                    {d.code && (
                      <span className="inline-flex items-center gap-2.5 rounded-xl border px-3.5 py-2" style={{ borderColor: "rgba(224,122,98,0.35)", background: "rgba(224,122,98,0.12)" }}>
                        <span className="text-[11px] font-semibold tracking-widest uppercase" style={{ color: "rgba(224,122,98,0.8)" }}>
                          Dojo code
                        </span>
                        <span className="font-[family-name:var(--font-fraunces)] text-base tracking-wide tabular-nums" style={{ color: CORAL }}>
                          {d.code}
                        </span>
                      </span>
                    )}
                  </div>
                </div>

                {d.ninjas.length === 0 ? (
                  <p className="mt-5 text-[15px] leading-relaxed" style={{ color: DIM }}>
                    No ninjas yet. They join at <span className="font-semibold" style={{ color: INK }}>protegedu.com/join</span> with the dojo code
                    {d.code ? (
                      <>
                        {" "}
                        <span className="font-semibold" style={{ color: CORAL }}>
                          {d.code}
                        </span>
                      </>
                    ) : null}{" "}
                    and a nickname.
                  </p>
                ) : (
                  <ul className="mt-5">
                    {d.ninjas.map((n, i) => (
                      <li key={n.nickname} className="flex items-center gap-4 py-3" style={i > 0 ? { borderTop: "1px solid rgba(211,221,214,0.08)" } : undefined}>
                        {n.belt ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={n.belt.icon} alt="" title={n.belt.name} aria-hidden="true" className="h-10 w-auto shrink-0" />
                        ) : (
                          <span aria-hidden="true" className="h-10 w-7 shrink-0 rounded-sm border" style={{ borderColor: "rgba(211,221,214,0.15)" }} />
                        )}
                        <span className="min-w-0 flex-1 truncate font-semibold" style={{ color: INK }}>
                          {n.nickname}
                        </span>
                        <span className="hidden text-[13px] sm:block" style={{ color: DIM }}>
                          {n.lessonTitle}
                        </span>
                        <span className="shrink-0 text-[13px] font-semibold" style={{ color: DIM }}>
                          {n.belt?.name ?? "No belt yet"} · Lv {n.level + 1}
                        </span>
                        <NinjaAIToggle id={n.id} on={n.aiOn} />
                        <Link href={`/coding/dojo/ninja/${n.id}`} className="shrink-0 text-[12px] font-semibold underline-offset-2 transition-colors hover:underline" style={{ color: DIM }} title={`Read ${n.nickname}'s chat with Gloam`}>
                          chat
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Sheet>
            ))}
          </motion.div>
        )}

        <p className="mt-12 max-w-[56ch] text-[13px] leading-relaxed" style={{ color: DIM }}>
          Levels update themselves as ninjas check in after each level. Nicknames only, data in Canada — no family emails, no scores.
        </p>
      </div>
    </main>
  );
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
      <button type="button" onClick={() => setOpen(true)} className="text-[14px] font-semibold underline-offset-4 hover:underline" style={{ color: CORAL }}>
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
        className="min-h-10 w-48 rounded-md border px-3 text-sm outline-none focus:border-[#e07a62]"
        style={{ borderColor: "rgba(211,221,214,0.22)", background: "rgba(13,22,19,0.5)", color: INK }}
      />
      <InkButton type="submit" disabled={busy || !name.trim()}>
        {busy ? "…" : "Create"}
      </InkButton>
      <button type="button" onClick={() => (setOpen(false), setErr(null))} className="text-[13px] font-semibold" style={{ color: DIM }}>
        Cancel
      </button>
      {err && <span className="w-full text-[13px] font-semibold" style={{ color: "#ffb4b4" }}>{err}</span>}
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
          className="min-h-10 w-56 rounded-md border px-3 font-[family-name:var(--font-fraunces)] text-xl font-semibold outline-none focus:border-[#e07a62]"
          style={{ borderColor: "rgba(211,221,214,0.22)", background: "rgba(13,22,19,0.5)", color: INK }}
        />
        <InkButton type="submit" disabled={busy}>
          Save
        </InkButton>
        <button type="button" onClick={() => (setValue(name), setEditing(false))} className="text-[13px] font-semibold" style={{ color: DIM }}>
          Cancel
        </button>
      </form>
    );
  return (
    <span className="inline-flex items-center gap-2">
      <h2 className="font-[family-name:var(--font-fraunces)] text-2xl font-semibold" style={{ color: INK }}>
        {name}
      </h2>
      <button type="button" onClick={() => setEditing(true)} className="text-[12px] font-semibold underline-offset-4 hover:underline" style={{ color: DIM }} aria-label={`Rename ${name}`}>
        Rename
      </button>
    </span>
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
    <Sheet tone="night" radius={22} seed="sensei-code" className="w-full" bodyClassName="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-[family-name:var(--font-fraunces)] text-lg font-semibold" style={{ color: INK }}>
            Add a sensei
          </h2>
          <p className="mt-1 max-w-[52ch] text-[14px] leading-relaxed" style={{ color: DIM }}>
            A sensei signs in with this code to see their ninjas&apos; check-ins. Keep it to your staff — make a new one any time and the old one stops working at once.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {current && (
            <button type="button" onClick={copy} className="inline-flex items-center gap-2.5 rounded-xl border px-3.5 py-2" style={{ borderColor: "rgba(224,122,98,0.35)", background: "rgba(224,122,98,0.12)" }}>
              <span className="text-[11px] font-semibold tracking-widest uppercase" style={{ color: "rgba(224,122,98,0.8)" }}>
                {copied ? "Copied" : "Sensei code"}
              </span>
              <span className="font-[family-name:var(--font-fraunces)] text-base tracking-wide" style={{ color: CORAL }}>
                {current}
              </span>
            </button>
          )}
          <InkButton variant="quiet" onClick={() => void refresh()} disabled={busy}>
            {busy ? "…" : "New code"}
          </InkButton>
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
    <Sheet tone="night" radius={22} seed="rewards" className="w-full" bodyClassName="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-[family-name:var(--font-fraunces)] text-lg font-semibold" style={{ color: INK }}>
            Rewards
          </h2>
          <p className="mt-1 max-w-[56ch] text-[14px] leading-relaxed" style={{ color: DIM }}>
            When a ninja really finishes a check-in, show a big &ldquo;you earned it&rdquo; screen. Name your own reward and set how much each check-in is worth. Protégé never pays anything — it just tells your sensei who earned what.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          <span className="text-[12px] font-bold tracking-wide uppercase" style={{ color: on ? CORAL : DIM }}>
            {on ? "On" : "Off"}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-label="Rewards on or off"
            onClick={toggle}
            disabled={busy}
            className="relative inline-flex h-8 w-[3.4rem] shrink-0 items-center rounded-full border transition-colors disabled:opacity-60"
            style={{ background: on ? CORAL : "rgba(211,221,214,0.08)", borderColor: on ? "#c2481a" : "rgba(211,221,214,0.35)" }}
          >
            <span
              className="inline-block h-6 w-6 rounded-full shadow-[0_2px_5px_rgba(0,0,0,0.4)] transition-transform"
              style={{ background: on ? "#fff" : "#cfe0d6", transform: on ? "translateX(1.55rem)" : "translateX(0.2rem)" }}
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
            <span className="text-[12px] font-semibold tracking-wide uppercase" style={{ color: DIM }}>
              Reward name
            </span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => void save()}
              maxLength={40}
              placeholder="e.g. Ninja Bucks"
              className="min-h-10 w-56 rounded-md border px-3 text-sm outline-none focus:border-[#e07a62]"
              style={{ borderColor: "rgba(211,221,214,0.22)", background: "rgba(13,22,19,0.5)", color: INK }}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold tracking-wide uppercase" style={{ color: DIM }}>
              Per check-in
            </span>
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ""))}
              onBlur={() => void save()}
              inputMode="numeric"
              placeholder="5"
              className="min-h-10 w-24 rounded-md border px-3 text-sm tabular-nums outline-none focus:border-[#e07a62]"
              style={{ borderColor: "rgba(211,221,214,0.22)", background: "rgba(13,22,19,0.5)", color: INK }}
            />
          </label>
          <InkButton type="submit" disabled={busy}>
            {busy ? "…" : saved ? "Saved" : "Save"}
          </InkButton>
          {name.trim() && Number(amount) > 0 && (
            <span className="text-[13px]" style={{ color: DIM }}>
              Ninjas earn <span className="font-semibold" style={{ color: CORAL }}>{Number(amount)} {name.trim()}</span> per check-in.
            </span>
          )}
        </form>
      )}
      {!on && (
        <p className="mt-4 text-[13px]" style={{ color: DIM }}>
          Rewards are off — a finished check-in still feels like a win (Gloam levels up). Turn this on to add your own reward.
        </p>
      )}
      {err && <p className="mt-3 text-[13px] font-semibold" style={{ color: "#ffb4b4" }}>{err}</p>}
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
    <Sheet tone="night" radius={22} seed="earned-today" className="w-full" bodyClassName="p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-[family-name:var(--font-fraunces)] text-lg font-semibold" style={{ color: INK }}>
          Earned today
        </h2>
        {reward.on && total > 0 && (
          <span className="text-[13px] font-semibold" style={{ color: CORAL }}>
            {total * reward.amount} {reward.name} to hand out
          </span>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="mt-3 text-[14px] leading-relaxed" style={{ color: DIM }}>
          No check-ins yet today. When a ninja finishes one, they show up here so you know who to {reward.on ? "reward" : "celebrate"}.
        </p>
      ) : (
        <ul className="mt-4">
          {rows.map((r, i) => (
            <li key={`${r.dojo}-${r.nickname}`} className="flex items-center gap-4 py-2.5" style={i > 0 ? { borderTop: "1px solid rgba(211,221,214,0.08)" } : undefined}>
              <span className="min-w-0 flex-1 truncate font-semibold" style={{ color: INK }}>
                {r.nickname}
              </span>
              <span className="hidden text-[13px] sm:block" style={{ color: DIM }}>
                {r.dojo}
              </span>
              <span className="shrink-0 text-[13px] font-semibold tabular-nums" style={{ color: DIM }}>
                {r.checkIns} check-in{r.checkIns === 1 ? "" : "s"}
              </span>
              {reward.on && (
                <span className="shrink-0 rounded-lg px-2.5 py-1 text-[13px] font-semibold tabular-nums" style={{ color: CORAL, background: "rgba(224,122,98,0.12)" }}>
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
    <button type="button" onClick={share} className="text-[14px] font-semibold underline-offset-4 transition-colors hover:underline" style={{ color: copied ? INK : DIM }}>
      {copied ? "Copied — paste it to another owner" : "Invite another centre"}
    </button>
  );
}
