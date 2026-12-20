"use client";

import { useState } from "react";
import { Button, api, json } from "./kit";

/**
 * Your way back in. Protégé sends no email, so a recovery code is the only way back if you forget your
 * password — and a teacher who never saved it (or lost it) would be locked out. This lets any signed-in
 * teacher mint a FRESH code and save it, any time, so that can't happen. The old code stops working.
 */
export function AccountRecovery() {
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const make = async () => {
    setBusy(true);
    setError(null);
    const res = await api<{ recoveryCode: string }>("/api/teacher/auth", json("POST", { action: "new-recovery" }));
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setCode(res.data.recoveryCode);
    setCopied(false);
  };
  const copy = async () => {
    if (!code) return;
    await navigator.clipboard.writeText(code).catch(() => undefined);
    setCopied(true);
  };

  return (
    <section className="mt-12" aria-labelledby="recovery-title">
      <h2 id="recovery-title" className="font-[family-name:var(--font-fraunces)] text-xl font-semibold text-ink">
        Your way back in
      </h2>
      <p className="mt-1 max-w-[62ch] text-sm text-ink-dim">
        If you forget your password, a recovery code is the only way back in — Protégé can&apos;t email you one. Make a fresh code and keep it somewhere safe. (If you sign in with Google, you don&apos;t need one.)
      </p>

      {!code ? (
        <div className="mt-4">
          <Button variant="quiet" onClick={() => void make()} disabled={busy}>
            {busy ? "Making…" : "Make a recovery code"}
          </Button>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-3" aria-live="polite">
          <span
            className="rounded-md border border-dashed border-line bg-panel px-3 py-1.5 font-mono text-md font-bold tracking-wider text-ink select-all"
            aria-label={`Recovery code ${code.split("").join(" ")}`}
          >
            {code}
          </span>
          <Button variant="quiet" onClick={() => void copy()}>
            {copied ? "Copied" : "Copy"}
          </Button>
          <p className="w-full max-w-[62ch] text-sm text-ink">Save this now — write it down or keep it somewhere safe. It replaces any older code, and Protégé won&apos;t show it again.</p>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm font-bold text-[#9b2c2c]">
          {error}
        </p>
      )}
    </section>
  );
}
