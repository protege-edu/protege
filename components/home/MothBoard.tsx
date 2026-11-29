"use client";

import { motion } from "motion/react";
import { useEffect } from "react";
import { MothArt } from "@/components/moth/MothArt";
import { Sheet } from "@/components/ui/Sheet";
import { SPECIES } from "@/lib/moth/catalog";
import type { Catch } from "@/lib/moth/discover";
import { useCalmMotion } from "@/lib/useCalmMotion";

/**
 * The moth board: the specimen grid a student is compelled to fill. Their caught moths in colour, the kinds they
 * haven't drawn in yet as dark silhouettes (the gaps that nag), and an OPEN-ENDED count — never an "X of N" bar,
 * because the collection never completes (a species has infinite morphs). Private: only ever their own moths.
 *
 * Copy is the senior voice for now (first slice, like everything else); the other age styles get their own words
 * the same way the rest of the UI does.
 */
export function MothBoard({ moths, lowercase, onClose }: { moths: Catch[]; lowercase: boolean; onClose: () => void }) {
  const calm = useCalmMotion();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const byId = new Map<string, Catch[]>();
  for (const c of moths) {
    const a = byId.get(c.species) ?? [];
    a.push(c);
    byId.set(c.species, a);
  }
  const kinds = byId.size;
  const cap = (s: string) => (lowercase ? s : s.charAt(0).toUpperCase() + s.slice(1));

  return (
    <motion.div className="fixed inset-0 z-30" role="dialog" aria-modal="true" aria-labelledby="moths-title">
      <motion.div className="absolute inset-0 bg-black/40" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
      <motion.section
        className="absolute inset-y-0 right-0 flex w-full flex-col p-3 min-[56rem]:w-[min(560px,46vw)]"
        initial={calm ? false : { x: 60, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={calm ? undefined : { x: 40, opacity: 0, transition: { duration: 0.2 } }}
        transition={{ type: "spring", stiffness: 140, damping: 20 }}
      >
        <Sheet seed="home-moths" tone="slate" radius={22} className="flex min-h-0 flex-1 flex-col">
          <div className="flex h-[calc(100dvh-24px)] flex-col">
            <div className="flex items-start justify-between gap-3 px-6 pt-7">
              <div>
                <h2 id="moths-title" className="voice text-xl text-ink" style={{ ["--casual" as string]: 1, ["--voice-weight" as string]: 800, ["--slant" as string]: -4 }}>
                  {lowercase ? "moths" : "Moths"}
                </h2>
                <p className="mt-2 text-sm text-ink-dim">{cap("moths your lantern pulled out of the dark. there are always more out there.")}</p>
              </div>
              <button type="button" onClick={onClose} aria-label="close" className="shrink-0 rounded-full px-2 py-1 text-ink-dim hover:text-ink">
                ✕
              </button>
            </div>
            <p className="px-6 pt-3 text-sm font-bold text-ink">
              {moths.length} {moths.length === 1 ? "moth" : "moths"} · {kinds} {kinds === 1 ? "kind" : "kinds"}
            </p>

            <div className="mt-4 flex-1 overflow-y-auto px-6 pb-7">
              {moths.length === 0 && <p className="text-sm text-ink-dim">{cap("none yet. teach gloam something and watch what the light brings in.")}</p>}
              <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(5rem,1fr))]">
                {SPECIES.map((s) => {
                  const got = byId.get(s.id);
                  if (got) {
                    const last = got[got.length - 1];
                    return (
                      <figure key={s.id} className="relative rounded-lg border border-line bg-panel px-2 py-2 text-center" title={s.blurb}>
                        {got.length > 1 && <span className="absolute right-1 top-1 rounded-full bg-chip px-1.5 text-xs font-bold text-ink-dim">×{got.length}</span>}
                        <div className="grid h-[4.5rem] place-items-center">
                          <MothArt species={s.id} seed={last.seed} size={70} flutter />
                        </div>
                        <figcaption className="mt-1 text-xs font-bold text-ink">{s.name}</figcaption>
                      </figure>
                    );
                  }
                  return (
                    <figure key={s.id} className="rounded-lg border border-dashed border-line px-2 py-2 text-center" title={cap(s.hint)}>
                      <div className="grid h-[4.5rem] place-items-center opacity-70">
                        <MothArt species={s.id} silhouette size={70} />
                      </div>
                      <figcaption className="mt-1 text-xs text-ink-dim">{cap("— not found —")}</figcaption>
                    </figure>
                  );
                })}
              </div>
            </div>
          </div>
        </Sheet>
      </motion.section>
    </motion.div>
  );
}
