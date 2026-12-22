"use client";

import { useCalmMotion } from "@/lib/useCalmMotion";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "./kit";
import { Lantern } from "./Lantern";
import { useVocab } from "./vocab";

/**
 * The live pulse of a class, for the projected screen: Gloam's lantern (lit while students are here),
 * the counts that matter right now (here now, how many started, Gloam's queue) and the class jar.
 * Painted cut-paper, legible from the back of the room. Only ever real counts.
 */
export function ClassPulse({
  online,
  started,
  total,
  active,
  waiting,
  fireflies,
  bossOn,
  showJar,
  updatedLabel,
  onShowJar,
}: {
  online: number;
  started: number;
  total: number;
  active: number;
  waiting: number;
  fireflies: number;
  bossOn: boolean;
  showJar: boolean;
  updatedLabel: string;
  onShowJar: () => void;
}) {
  const vocab = useVocab();
  const calm = useCalmMotion();
  const queue =
    waiting > 0
      ? `Gloam is answering ${active}, ${waiting} ${waiting === 1 ? "is" : "are"} waiting a moment`
      : active > 0
        ? `Gloam is answering ${active}`
        : "";

  return (
    <Sheet seed="class-pulse" tone="day" radius={18} className="mt-6">
      <div className="flex items-center gap-4 px-5 py-4 sm:gap-5 sm:px-6 sm:py-5">
        <Lantern lit={online > 0} calm={calm} size={76} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-7 gap-y-1" aria-live="polite">
            <Stat value={online} label="here now" />
            <Stat value={`${started} of ${total}`} label="have started" />
            {queue && <span className="self-center text-sm text-ink-dim">{queue}.</span>}
          </div>

          {showJar && (
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-ink">
              <span>
                {bossOn ? (
                  <span className="font-bold">A class boss fight is on.</span>
                ) : (
                  <>
                    Your {vocab.class} has caught <span className="font-bold">{fireflies.toLocaleString()} fireflies</span> by teaching Gloam.
                  </>
                )}
              </span>
              <Button variant="quiet" onClick={onShowJar}>
                Show the {vocab.class} jar
              </Button>
              <span className="w-full text-xs text-ink-dim">{vocab.Students} only ever see their own jar and this total, never anyone else&apos;s.</span>
            </div>
          )}

          <p className="mt-2 text-xs text-ink-dim">
            Candles are Gloam&apos;s AI estimate of each explanation, not marks. Open a {vocab.student} to read their conversation and correct any candle.
            {updatedLabel ? <span className="ml-1">Updated {updatedLabel}.</span> : null}
          </p>
        </div>
      </div>
    </Sheet>
  );
}

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <span className="font-[family-name:var(--font-fraunces)] text-2xl font-semibold tracking-tight text-ink">{value}</span>
      <span className="text-sm text-ink-dim">{label}</span>
    </span>
  );
}
