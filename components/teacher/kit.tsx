"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { InkButton } from "@/components/ui/InkButton";
import { Wordmark } from "@/components/ui/Logo";
import { SignIn, type AuthStatus } from "./SignIn";

/* ---------------- fetch helper ---------------- */

export async function api<T>(url: string, init?: RequestInit): Promise<{ ok: true; data: T } | { ok: false; error: string; problems?: string[]; status: number }> {
  try {
    const res = await fetch(url, init);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: body.error ?? "Something went wrong. Try again.", problems: body.problems, status: res.status };
    return { ok: true, data: body as T };
  } catch {
    return { ok: false, error: "Can't reach Protégé. Check your internet connection, then try again.", status: 0 };
  }
}

export const json = (method: string, body: unknown): RequestInit => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/* ---------------- buttons ---------------- */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "quiet" | "danger"; children: ReactNode };
/** The same cut-paper buttons as the game (components/ui/InkButton), in the teacher's colours */
export function Button({ variant = "primary", className = "", type = "button", ...props }: ButtonProps) {
  if (variant === "danger") return <InkButton type={type} variant="ghost" {...props} className={`!text-[#9b2c2c] ${className}`} />;
  return <InkButton type={type} variant={variant} {...props} className={className} />;
}

/* ---------------- the page shell ---------------- */

/**
 * The teacher page shell. `homeHref`/`signOutHref`/`help` default to the school routes, so the school UI is
 * unchanged; the coding-centre director passes its own routes so nothing ever sends a director to /teacher.
 */
export function Shell({
  children,
  title,
  back,
  homeHref = "/teacher",
  signOutHref = "/teacher",
  help = { href: "/teacher/help", label: "How it works" },
  links,
  navLabel = "Teacher",
}: {
  children: ReactNode;
  title?: string;
  back?: { href: string; label: string };
  homeHref?: string;
  signOutHref?: string;
  /** the "How it works" link; null hides it (a director doesn't have a teacher help page) */
  help?: { href: string; label: string } | null;
  /** extra nav links before Sign out (e.g. the dojo's "Results report" + "The lessons") */
  links?: { href: string; label: string }[];
  navLabel?: string;
}) {
  // a full reload, so nothing from this teacher's pages stays in memory (shared computers)
  const signOut = async () => {
    await api("/api/teacher/auth", { method: "DELETE" });
    window.location.replace(signOutHref);
  };
  return (
    <div className="mx-auto max-w-[1100px] px-5 pb-20 sm:px-8">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line py-4">
        <Link href={homeHref} className="inline-flex min-h-11 items-center text-lg text-ink" aria-label="Protégé, home">
          <Wordmark tone="light" />
        </Link>
        <nav className="flex flex-wrap items-center gap-1 text-sm" aria-label={navLabel}>
          {help && (
            <Link href={help.href} className="mr-1 min-h-11 content-center rounded-md px-3 font-bold text-ink-dim hover:text-ink">
              {help.label}
            </Link>
          )}
          {links?.map((l) => (
            <Link key={l.href} href={l.href} className="mr-1 min-h-11 content-center rounded-md px-3 font-bold text-ink-dim hover:text-ink">
              {l.label}
            </Link>
          ))}
          <Button variant="quiet" onClick={signOut} className="border-0">
            Sign out
          </Button>
        </nav>
      </header>
      {back && (
        <Link href={back.href} className="mt-3 inline-flex min-h-11 items-center text-sm font-bold text-ink-dim underline-offset-4 hover:text-ink hover:underline">
          {back.label}
        </Link>
      )}
      {title && <h1 className="mt-6 font-[family-name:var(--font-fraunces)] text-2xl font-semibold tracking-tight text-ink">{title}</h1>}
      {children}
    </div>
  );
}

/* ---------------- sign-in gate ---------------- */

export function TeacherGate({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const check = useCallback(async () => {
    const res = await api<AuthStatus>("/api/teacher/auth");
    if (!res.ok) return setError(res.error);
    setStatus(res.data);
  }, []);
  useEffect(() => {
    void Promise.resolve().then(check);
  }, [check]);

  // role-based landing: a coding-centre DIRECTOR never sees the school tools — send them to the coding dashboard
  useEffect(() => {
    if (status?.teacher?.kind === "centre") window.location.replace("/coding/dojo");
  }, [status]);

  if (error) return <p className="p-8 text-sm font-bold text-[#9b2c2c]">{error}</p>;
  if (!status) return <div className="min-h-dvh" />;
  if (status.teacher?.kind === "centre") return <div className="min-h-dvh" />; // redirecting to /coding/dojo
  if (!status.teacher) return <SignIn status={status} onSignedIn={() => void check()} />;
  return <TeacherContext.Provider value={status.teacher}>{children}</TeacherContext.Provider>;
}

/** The signed-in teacher (inside TeacherGate) */
export const TeacherContext = createContext<NonNullable<AuthStatus["teacher"]> | null>(null);
export const useTeacher = () => useContext(TeacherContext);

/* ---------------- candle mark (dashboard) ---------------- */

const LEVEL_WORDS = ["not lit", "a spark", "flickering", "lit"];
// how big the painted flame is at each understanding level (none when unlit, up to full when it's "lit")
const FLAME_AT = [0, 0.42, 0.72, 1];

/**
 * The understanding candle: a GPU-painted wax candle (candle-body.webp) with a GPU-painted flame (flame.webp)
 * overlaid and animated with the layer trick — the flame flickers via transforms/opacity (never an SVG), sized by
 * level, over a soft warm glow. Unlit until taught (dim + grey). The same four states students see.
 */
export function CandleMark({ level, stuck = false, size = 28, still = false }: { level: number; stuck?: boolean; size?: number; still?: boolean }) {
  const lit = level > 0;
  const flame = FLAME_AT[level] ?? 0;
  const w = Math.round(size * 0.64);
  return (
    <span className="relative inline-block align-middle" style={{ width: w, height: size }} role="img" aria-label={`${LEVEL_WORDS[level] ?? "not lit"}${stuck ? ", stuck" : ""}`}>
      {/* the painted wax candle; dim + grey until the idea has been taught */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/art/fx/candle-body.webp" alt="" draggable={false} className="absolute bottom-0 left-1/2 h-[64%] w-auto -translate-x-1/2 select-none" style={{ filter: lit ? "none" : "grayscale(0.75) brightness(0.92)", opacity: lit ? 1 : 0.8 }} />
      {flame > 0 && (
        <>
          {/* warm glow behind the flame — dropped in `still` (dense grids): a glow per cell is the costly part */}
          {!still && <span aria-hidden className="candle-glow absolute left-1/2 rounded-full" style={{ bottom: "48%", width: w * 1.5 * flame, height: w * 1.5 * flame, transform: "translateX(-50%)", background: "radial-gradient(circle, rgba(244,183,64,0.55), transparent 68%)" }} />}
          {/* the painted flame, sized by level. It flickers from its base — but NOT in `still`, so a 30x5 class grid
              isn't running 150 fast flicker loops at once on a Chromebook; the detail view keeps the living flame. */}
          <span aria-hidden className="absolute left-1/2" style={{ bottom: "60%", height: "48%", transform: `translateX(-50%) scale(${flame})`, transformOrigin: "bottom center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/art/fx/flame.webp" alt="" draggable={false} className={`${still ? "" : "candle-flame "}block h-full w-auto select-none`} />
          </span>
        </>
      )}
      {stuck && <span aria-hidden className="absolute bottom-0 right-0 rounded-full" style={{ width: Math.round(size * 0.28), height: Math.round(size * 0.28), background: "#e07a62", border: "1.5px solid #f1f4ee" }} />}
    </span>
  );
}

export function StatusPill({ status }: { status: string }) {
  const map: Record<string, [string, string]> = {
    approved: ["Approved", "bg-[#dfe9d2] text-[#2c4a24]"],
    draft: ["Needs your review", "bg-[#f6e3c0] text-[#6b4510]"],
    drafting: ["Gloam is reading…", "bg-chip text-ink-dim"],
    queued: ["Waiting its turn", "bg-chip text-ink-dim"],
    failed: ["Drafting failed", "bg-[#f3d6d6] text-[#7a2330]"],
  };
  const [label, cls] = map[status] ?? [status, "bg-chip text-ink-dim"];
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${cls}`}>{label}</span>;
}

export const gradeLabel = (g: number) => (g === 0 ? "Kindergarten" : `Grade ${g}`);
