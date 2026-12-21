"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { beltForLesson } from "@/lib/coding/belts";

/**
 * The NINJA CHECK-IN (coding-centre spine — see CLAUDE.md "CODING-CENTRE PROTÉGÉ" / the 12-point spec).
 * A kid finishes a level in their coding platform, comes here, taps "I finished a level" → Gloam asks about
 * THAT level's idea (the matching lesson) → their level auto-advances to the next one. A sensei can correct the
 * level in one tap. Levels map to the built-in coding lessons in order.
 *
 * TWO memory modes, same UI:
 *  - SIGNED-IN ninja (has a dojo account): the level lives in the database on their gloam row, so it follows
 *    them across any dojo laptop. We seed from `initialLevel` and POST every change to /api/coding/level.
 *  - ANONYMOUS practice (no account): the level lives in this browser (localStorage), read through
 *    useSyncExternalStore so the server renders level 0 and the client swaps in the real value with no mismatch.
 * Hooks are always called in the same order; only which value is the source of truth changes.
 */
const KEY = "protege.ninja.level";
const listeners = new Set<() => void>();

function readLevel(): number {
  if (typeof window === "undefined") return 0;
  const raw = Number(window.localStorage.getItem(KEY) ?? "0");
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
}
function writeLevel(n: number) {
  window.localStorage.setItem(KEY, String(n));
  listeners.forEach((l) => l());
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

export function NinjaCheckin({ lessons, signedIn = false, initialLevel = 0, ninjaName }: { lessons: { id: string; title: string }[]; signedIn?: boolean; initialLevel?: number; ninjaName?: string }) {
  const router = useRouter();
  const localLevel = useSyncExternalStore(subscribe, readLevel, () => 0); // anonymous path
  const [dbLevel, setDbLevel] = useState(initialLevel); // signed-in path
  const last = lessons.length - 1;
  const level = Math.max(0, Math.min(last, signedIn ? dbLevel : localLevel));
  const current = lessons[level];
  const belt = beltForLesson(current.id);

  const save = (n: number) => {
    const clamped = Math.max(0, Math.min(last, n));
    if (signedIn) {
      setDbLevel(clamped); // optimistic; a sensei can fix it if the write is lost
      void fetch("/api/coding/level", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ level: clamped }) }).catch(() => {});
    } else {
      writeLevel(clamped);
    }
  };

  const finish = () => {
    save(level + 1); // tapped "I finished a level" → remember the next one for next time
    router.push(`/practice?lesson=${encodeURIComponent(current.id)}`);
  };

  return (
    <main
      className="relative min-h-dvh overflow-hidden text-[#e8ede3]"
      style={{ background: "radial-gradient(90% 60% at 50% -10%, #16261f 0%, #0d1613 55%)", fontFamily: "var(--font-atkinson), system-ui, sans-serif" }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] bg-cover bg-bottom bg-no-repeat"
        style={{ backgroundImage: "url(/art/senior/journey-0-lit.webp)", opacity: 0.45, maskImage: "linear-gradient(to top, #000 6%, transparent 94%)", WebkitMaskImage: "linear-gradient(to top, #000 6%, transparent 94%)" }}
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(to bottom, #0d1613 22%, rgba(13,22,19,0.6) 50%, transparent 78%)" }} />

      <div className="relative mx-auto flex min-h-dvh max-w-[620px] flex-col justify-center px-6 py-16 sm:px-8">
        <p className="font-[family-name:var(--font-fraunces)] text-lg font-semibold tracking-tight text-[#e8ede3]">Protégé</p>

        <h1 className="mt-10 font-[family-name:var(--font-fraunces)] text-4xl leading-[1.08] font-semibold tracking-tight text-[#e8ede3] sm:text-5xl">
          {ninjaName ? `Nice work, ${ninjaName}.` : "Nice work, ninja."} <span className="text-[#f4b740]">Teach it to Gloam.</span>
        </h1>
        <p className="mt-4 max-w-[48ch] text-lg leading-relaxed text-[#9fb2a8]">
          Finished a level? Tell Gloam what it was about — about a minute. Gloam only really gets it when you explain it.
        </p>

        <div className="mt-10 rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.06] to-white/[0.02] p-6">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-bold tracking-widest text-[#7e8f86] uppercase">Your next check-in</span>
            {belt && (
              <span className="inline-flex items-center gap-2 text-xs font-bold text-[#9fb2a8]">
                <span aria-hidden="true" className="h-3 w-5 rounded-sm border border-black/25" style={{ background: belt.swatch }} />
                {belt.name}
              </span>
            )}
          </div>
          <p className="mt-2 font-[family-name:var(--font-fraunces)] text-2xl font-semibold text-[#e8ede3]">
            Level {level + 1} · {current.title}
          </p>
          <button
            type="button"
            onClick={finish}
            className="mt-5 w-full rounded-xl bg-[#f4b740] px-6 py-4 text-lg font-bold text-[#2a1e08] transition-transform hover:scale-[1.02] sm:w-auto"
          >
            I finished a level — teach Gloam! →
          </button>
        </div>

        {/* sensei: correct the level in one tap */}
        <details className="group mt-8 border-t border-white/10 pt-6">
          <summary className="cursor-pointer list-none text-sm font-bold text-[#7e8f86] transition-colors hover:text-[#cfe0d6] [&::-webkit-details-marker]:hidden">
            Sensei: fix the level
          </summary>
          <div className="mt-3 flex flex-wrap gap-2">
            {lessons.map((l, i) => (
              <button
                key={l.id}
                type="button"
                onClick={() => save(i)}
                className={`rounded-full border px-3 py-1.5 text-sm font-bold transition-colors ${i === level ? "border-[#f4b740] bg-[#f4b740]/15 text-[#f4b740]" : "border-white/15 text-[#cfe0d6] hover:bg-white/5"}`}
              >
                {i + 1}. {l.title}
              </button>
            ))}
          </div>
        </details>

        {!signedIn && (
          <p className="mt-6 text-[13px] leading-relaxed text-[#5f7169]">
            This laptop remembers the level for now. When ninjas sign in to your dojo, Protégé remembers each ninja&apos;s own level instead.
          </p>
        )}
      </div>
    </main>
  );
}
