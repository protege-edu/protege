"use client";

import { useState } from "react";
import { keepsakeSvg } from "@/lib/keepsake/art";
import type { Keepsake } from "@/lib/keepsake/store";

// a dry one-line memory of how each charm was won (senior voice; other ages get their own words later)
const WON_LINE: Record<string, string> = {
  clear: "you just explained it. clean.",
  crack: "this one cracked a wrong idea wide open.",
  boss: "won in the fog, against the muddle.",
  rival: "you took this one back from corvin.",
  hard: "this one fought back. you won it anyway.",
};

/**
 * Gloam's lantern cord: a brass charm for every idea this student explained CLEARLY, all year. Earned by
 * understanding (never persistence), permanent, and PRIVATE — never shown to anyone else. Tap one for the idea
 * and a dry memory of how it was won.
 */
export function KeepsakeCord({ keepsakes, lowercase }: { keepsakes: Keepsake[]; lowercase: boolean }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!keepsakes.length) return null;
  const cap = (s: string) => (lowercase ? s : s.charAt(0).toUpperCase() + s.slice(1));
  return (
    <section aria-label="Gloam's keepsakes" className="mt-7">
      <h3 className="text-sm font-bold text-ink-dim">
        {cap("on gloam's cord")} <span className="text-ink-dim">· {keepsakes.length}</span>
      </h3>
      <div className="mt-3 flex flex-wrap items-start gap-0.5 border-t-2 border-[#5a4a28] pt-0">
        {keepsakes.map((k, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setOpen(open === i ? null : i)}
            aria-label={k.concept}
            title={k.concept}
            className={`-mt-[2px] rounded-md p-0.5 hover:bg-chip ${open === i ? "bg-chip" : ""}`}
          >
            <span className="block" dangerouslySetInnerHTML={{ __html: keepsakeSvg(k.seed, k.won, 42) }} />
          </button>
        ))}
      </div>
      {open !== null && keepsakes[open] && (
        <p className="mt-2 text-sm">
          <span className="font-bold text-ink">{keepsakes[open].concept}</span> <span className="text-ink-dim">— {cap(WON_LINE[keepsakes[open].won] ?? "")}</span>
        </p>
      )}
    </section>
  );
}
