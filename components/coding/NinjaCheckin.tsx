"use client";

import { useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";

/**
 * The NINJA CHECK-IN (coding-centre spine — see CLAUDE.md "CODING-CENTRE PROTÉGÉ" / the 12-point spec).
 * A kid finishes a level in their coding platform, comes here, taps "I finished a level" → Gloam asks about
 * THAT level's idea (the matching lesson) → their level auto-advances to the next one. The level is REMEMBERED
 * on the dojo laptop (localStorage for now; moves to a per-ninja DB field when dojo accounts land). A sensei can
 * correct the level in one tap. Levels map to the built-in coding lessons in order.
 *
 * The remembered level is read through useSyncExternalStore (the sanctioned way to read a mutable browser store):
 * the server renders level 0, the client swaps to the real value on hydration with no mismatch warning.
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

export function NinjaCheckin({ lessons }: { lessons: { id: string; title: string }[] }) {
  const router = useRouter();
  const stored = useSyncExternalStore(subscribe, readLevel, () => 0);
  const last = lessons.length - 1;
  const level = Math.max(0, Math.min(last, stored)); // clamp into the real lessons
  const current = lessons[level];

  const save = (n: number) => writeLevel(Math.max(0, Math.min(last, n)));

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
          Nice work, ninja. <span className="text-[#f4b740]">Teach it to Gloam.</span>
        </h1>
        <p className="mt-4 max-w-[48ch] text-lg leading-relaxed text-[#9fb2a8]">
          Finished a level? Tell Gloam what it was about — about a minute. Gloam only really gets it when you explain it.
        </p>

        <div className="mt-10 rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.06] to-white/[0.02] p-6">
          <span className="text-xs font-bold tracking-widest text-[#7e8f86] uppercase">Your next check-in</span>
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
      </div>
    </main>
  );
}
