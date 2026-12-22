"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { CodingSky } from "./CodingSky";
import { Wordmark } from "@/components/ui/Logo";
import { InkButton } from "@/components/ui/InkButton";
import { Sheet } from "@/components/ui/Sheet";

/**
 * THE DIRECTOR SIGN-UP / SIGN-IN (coding-centre — see CODING-CENTRE.md "BUILD 2"). A coding-centre owner makes
 * their account here with ZERO school wording: no "teacher account", no staff code, no principal, no school, no
 * classes. We ask ONLY centre name + your name + email + password. Under the hood it reuses the solo-trial teacher
 * sign-up (kind 'centre'); the owner never knows. Right after sign-up we make their FIRST DOJO and show its code
 * big, then send them to the director dashboard.
 *
 * VISUAL: the warm storybook idiom (STYLE.md "WARM STORYBOOK, NEVER NEWSPAPER/SAAS") — the painted CodingSky, the
 * Wordmark, a painted-paper Sheet, and warm coral InkButtons (never gold — gold is understanding only).
 */
const INK = "#d3ddd6";
const DIM = "#9fb2a8";
const CORAL = "#e07a62";

type Mode = "signup" | "signin" | "recover";

async function post<T>(body: unknown): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const res = await fetch("/api/coding/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    return res.ok ? { ok: true, data } : { ok: false, error: data.error ?? "Something went wrong. Try again." };
  } catch {
    return { ok: false, error: "Can't reach Protégé. Check the internet, then try again." };
  }
}

export function DojoAuth() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signup");
  const [centreName, setCentreName] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ dojoId: string; recoveryCode: string } | null>(null);
  const [recovered, setRecovered] = useState<{ recoveryCode: string; land: string } | null>(null);

  const swap = (m: Mode) => {
    setError(null);
    setMode(m);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    if (mode === "signup") {
      const r = await post<{ dojoId: string; recoveryCode: string }>({ action: "signup", centreName, name, email, password });
      setBusy(false);
      if (!r.ok) return setError(r.error);
      setDone({ dojoId: r.data.dojoId, recoveryCode: r.data.recoveryCode });
      return;
    }
    if (mode === "recover") {
      const r = await post<{ recoveryCode: string; land: string }>({ action: "recover", email, code, password });
      setBusy(false);
      if (!r.ok) return setError(r.error);
      setRecovered({ recoveryCode: r.data.recoveryCode, land: r.data.land || "/coding/dojo" });
      return;
    }
    const r = await post<{ land: string }>({ action: "signin", email, password });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    // role-based landing: the server tells us where this account belongs (a director → dojos, a teacher → /teacher)
    router.replace(r.data.land || "/coding/dojo");
  };

  if (done) return <FirstDojo recoveryCode={done.recoveryCode} onContinue={() => router.replace("/coding/dojo")} />;
  if (recovered) return <NewRecoveryCode recoveryCode={recovered.recoveryCode} onContinue={() => router.replace(recovered.land)} />;

  return (
    <Scene>
      <header className="flex items-center justify-between">
        <Wordmark tone="dark" className="text-[1.5rem]" />
        <span className="text-[13px] font-medium tracking-wide" style={{ color: DIM }}>
          for coding centres
        </span>
      </header>

      <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: "easeOut" }} className="mt-14 sm:mt-20">
        <h1 className="voice text-[2.1rem] leading-[1.08] sm:text-[2.8rem]" style={{ ["--casual" as string]: 1, ["--voice-weight" as string]: 800, ["--slant" as string]: -3, color: INK }}>
          {mode === "signup" ? (
            <>
              set up your <span style={{ color: CORAL }}>dojo</span>.
            </>
          ) : mode === "recover" ? (
            <>
              forgot your <span style={{ color: CORAL }}>password</span>?
            </>
          ) : (
            <>
              welcome <span style={{ color: CORAL }}>back</span>.
            </>
          )}
        </h1>
        <p className="mt-4 max-w-[48ch] text-[1.02rem] leading-relaxed" style={{ color: DIM }}>
          {mode === "signup"
            ? "One minute, free, no code to enter. You get a dojo and its join code right away — put it on the laptops and ninjas start checking in."
            : mode === "recover"
              ? "Use the recovery code you saved when you set up your dojo, and pick a new password."
              : "Sign in to see every ninja's belt and level."}
        </p>

        <Sheet tone="night" radius={22} seed="dojo-auth" className="mt-8 w-full max-w-[460px]" bodyClassName="p-5 sm:p-7">
          <AnimatePresence mode="wait">
            <motion.form key={mode} onSubmit={submit} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }} className="flex flex-col gap-4">
              {mode === "signup" && (
                <>
                  <Field id="centre" label="Centre name" placeholder="e.g. Oakville coding centre" value={centreName} onChange={setCentreName} autoComplete="organization" />
                  <Field id="name" label="Your name" placeholder="What ninjas call you" value={name} onChange={setName} autoComplete="name" />
                </>
              )}
              <Field id="email" label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />
              {mode === "recover" && <Field id="code" label="Recovery code" placeholder="ABCD-EFGH-JKLM" hint="The code you saved when you set up your dojo." value={code} onChange={setCode} autoComplete="off" />}
              <Field
                id="password"
                label={mode === "recover" ? "New password" : "Password"}
                type="password"
                hint={mode === "signin" ? undefined : "At least 8 characters."}
                value={password}
                onChange={setPassword}
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
              />

              {error && (
                <p role="alert" className="text-sm font-semibold" style={{ color: "#ffb4b4" }}>
                  {error}
                </p>
              )}

              <InkButton type="submit" size="lg" disabled={busy} className="mt-1 w-full">
                {busy ? "One moment…" : mode === "signup" ? "Set up my dojo" : mode === "recover" ? "Set my new password" : "Sign in"}
              </InkButton>
            </motion.form>
          </AnimatePresence>

          <div className="mt-5 flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
            <button type="button" onClick={() => swap(mode === "signup" ? "signin" : "signup")} className="font-semibold underline-offset-4 hover:underline" style={{ color: DIM }}>
              {mode === "signup" ? "Already have a dojo? Sign in" : "New here? Set up your dojo"}
            </button>
            {mode === "signin" && (
              <button type="button" onClick={() => swap("recover")} className="font-semibold underline-offset-4 hover:underline" style={{ color: DIM }}>
                Forgot your password?
              </button>
            )}
          </div>
        </Sheet>
      </motion.section>

      <footer className="mt-12 flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px]" style={{ color: DIM }}>
        <button type="button" onClick={() => router.push("/coding")} className="font-semibold underline-offset-4 hover:underline" style={{ color: INK }}>
          See the lessons →
        </button>
        <button type="button" onClick={() => router.push("/coding/privacy")} className="underline-offset-4 hover:underline">
          Nicknames only · data in Canada · no family emails
        </button>
      </footer>
    </Scene>
  );
}

/** Shown once right after sign-up: the dojo was made, here's the recovery code to keep. Then → the dashboard. */
function FirstDojo({ recoveryCode, onContinue }: { recoveryCode: string; onContinue: () => void }) {
  const [saved, setSaved] = useState(false);
  return (
    <Scene>
      <header className="flex items-center justify-between">
        <Wordmark tone="dark" className="text-[1.5rem]" />
        <span className="text-[13px] font-medium tracking-wide" style={{ color: DIM }}>
          for coding centres
        </span>
      </header>
      <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: "easeOut" }} className="mt-14 sm:mt-20 max-w-[460px]">
        <h1 className="voice text-[2.1rem] leading-[1.08] sm:text-[2.6rem]" style={{ ["--casual" as string]: 1, ["--voice-weight" as string]: 800, ["--slant" as string]: -3, color: INK }}>
          your dojo is <span style={{ color: CORAL }}>ready</span>.
        </h1>
        <p className="mt-4 text-[1.02rem] leading-relaxed" style={{ color: DIM }}>
          Your dojo code is waiting on the next screen — put it on the laptops and ninjas join with it. First, save this in case you ever forget your password.
        </p>
        <Sheet tone="night" radius={22} seed="first-dojo" className="mt-8 w-full" bodyClassName="p-5 sm:p-7">
          <p className="text-sm font-semibold" style={{ color: INK }}>
            Recovery code
          </p>
          <p className="mt-1 text-sm" style={{ color: DIM }}>
            Shown only once. It gets you back in if you forget your password.
          </p>
          <p className="mt-4 rounded-md border border-dashed px-4 py-4 text-center font-mono text-xl font-bold tracking-[0.12em] select-all" style={{ borderColor: "rgba(224,122,98,0.4)", color: CORAL }}>
            {recoveryCode}
          </p>
          <label className="mt-5 flex min-h-11 cursor-pointer items-center gap-3 text-sm" style={{ color: INK }}>
            <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="h-5 w-5" style={{ accentColor: CORAL }} />
            I&apos;ve saved it somewhere safe
          </label>
          <InkButton size="lg" className="mt-4 w-full" disabled={!saved} onClick={onContinue}>
            See my dojo code
          </InkButton>
        </Sheet>
      </motion.section>
    </Scene>
  );
}

/** After a successful recovery: the password is reset and they're signed in — save the FRESH recovery code, then → dashboard. */
function NewRecoveryCode({ recoveryCode, onContinue }: { recoveryCode: string; onContinue: () => void }) {
  const [saved, setSaved] = useState(false);
  return (
    <Scene>
      <header className="flex items-center justify-between">
        <Wordmark tone="dark" className="text-[1.5rem]" />
        <span className="text-[13px] font-medium tracking-wide" style={{ color: DIM }}>
          for coding centres
        </span>
      </header>
      <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: "easeOut" }} className="mt-14 sm:mt-20 max-w-[460px]">
        <h1 className="voice text-[2.1rem] leading-[1.08] sm:text-[2.6rem]" style={{ ["--casual" as string]: 1, ["--voice-weight" as string]: 800, ["--slant" as string]: -3, color: INK }}>
          you&apos;re back <span style={{ color: CORAL }}>in</span>.
        </h1>
        <p className="mt-4 text-[1.02rem] leading-relaxed" style={{ color: DIM }}>
          Your new password is set. Here&apos;s a fresh recovery code — the old one no longer works, so save this one somewhere safe.
        </p>
        <Sheet tone="night" radius={22} seed="new-recovery" className="mt-8 w-full" bodyClassName="p-5 sm:p-7">
          <p className="text-sm font-semibold" style={{ color: INK }}>
            New recovery code
          </p>
          <p className="mt-1 text-sm" style={{ color: DIM }}>
            Shown only once. It gets you back in if you forget your password again.
          </p>
          <p className="mt-4 rounded-md border border-dashed px-4 py-4 text-center font-mono text-xl font-bold tracking-[0.12em] select-all" style={{ borderColor: "rgba(224,122,98,0.4)", color: CORAL }}>
            {recoveryCode}
          </p>
          <label className="mt-5 flex min-h-11 cursor-pointer items-center gap-3 text-sm" style={{ color: INK }}>
            <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="h-5 w-5" style={{ accentColor: CORAL }} />
            I&apos;ve saved it somewhere safe
          </label>
          <InkButton size="lg" className="mt-4 w-full" disabled={!saved} onClick={onContinue}>
            Go to my dojo
          </InkButton>
        </Sheet>
      </motion.section>
    </Scene>
  );
}

function Scene({ children }: { children: ReactNode }) {
  return (
    <main className="relative min-h-dvh overflow-hidden" style={{ color: INK, fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}>
      <CodingSky />
      <div className="relative z-10 mx-auto w-full max-w-[920px] px-6 py-9 sm:px-10 sm:py-12">{children}</div>
    </main>
  );
}

function Field({
  id,
  label,
  hint,
  value,
  onChange,
  type = "text",
  placeholder,
  autoComplete,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
}) {
  const isPassword = type === "password";
  const [show, setShow] = useState(false);
  const inputType = isPassword ? (show ? "text" : "password") : type;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold" style={{ color: INK }}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={inputType}
          value={value}
          placeholder={placeholder}
          autoComplete={autoComplete}
          onChange={(e) => onChange(e.target.value)}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className={`min-h-12 w-full rounded-md border px-3 text-md outline-none transition-colors focus:border-[#e07a62] ${isPassword ? "pr-12" : ""}`}
          style={{ borderColor: "rgba(211,221,214,0.2)", background: "rgba(13,22,19,0.5)", color: INK }}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? "Hide password" : "Show password"}
            aria-pressed={show}
            title={show ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-md transition-colors hover:text-[#e07a62] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e07a62]"
            style={{ color: DIM }}
          >
            {show ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        )}
      </div>
      {hint && (
        <p id={`${id}-hint`} className="text-xs" style={{ color: DIM }}>
          {hint}
        </p>
      )}
    </div>
  );
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 3l18 18" />
      <path d="M10.6 10.6a3 3 0 0 0 4.2 4.2" />
      <path d="M9.9 4.6A10.9 10.9 0 0 1 12 4.4c6.5 0 10 7 10 7a18.5 18.5 0 0 1-3.2 4.2" />
      <path d="M6.1 6.1A18.5 18.5 0 0 0 2 11.4s3.5 7 10 7a10.9 10.9 0 0 0 3-.4" />
    </svg>
  );
}
