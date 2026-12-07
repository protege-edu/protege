"use client";

import { useEffect, useRef, useState } from "react";
import { useCalmMotion } from "@/lib/useCalmMotion";

/**
 * Gloam's line, typed out like game dialogue. Click (or press any key in the box) to show it all.
 * The voice font changes shape with Gloam's mood: `shape` is -40 (flat, unimpressed) to 100 (thrilled).
 * Shantell Sans bounces; Recursive (high school) gets looser and heavier when Gloam is thrilled and leans
 * when it's sheepish or unimpressed. The CSS for the age style decides which axes apply.
 */
export function TypedLine({ text, shape, animate, onBlip, className = "" }: { text: string; shape: number; animate: boolean; onBlip?: () => void; className?: string }) {
  const calm = useCalmMotion();
  const play = animate && !calm;
  const [shown, setShown] = useState(play ? 0 : text.length);
  // Gloam's voice: a blip every few spoken characters (skip spaces/punctuation), so a line chatters, not machine-guns
  const spoken = useRef(0);
  const blipRef = useRef(onBlip);
  useEffect(() => {
    blipRef.current = onBlip;
  }, [onBlip]);

  useEffect(() => {
    if (!play) return;
    spoken.current = 0;
    // Count up from wherever we are, so clicking to skip doesn't get undone by the next tick
    const t = setInterval(() => {
      setShown((prev) => {
        const next = Math.min(prev + 1, text.length);
        if (next >= text.length) clearInterval(t);
        return next;
      });
    }, 24);
    return () => clearInterval(t);
  }, [text, play]);

  // Gloam's voice: a soft blip as each new spoken character appears (reacts to `shown`, never the typing loop)
  useEffect(() => {
    if (!play || shown <= 0 || shown > text.length) return;
    const ch = text[shown - 1];
    if (blipRef.current && ch && /[\p{L}\p{N}]/u.test(ch)) {
      if (spoken.current % 3 === 0) blipRef.current();
      spoken.current++;
    }
    // intentionally only on newly-revealed characters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);

  const t = (Math.max(-40, Math.min(100, shape)) + 40) / 140;
  const done = shown >= text.length;

  return (
    <p
      className={`voice ${className}`}
      style={{
        ["--bounce" as string]: shape,
        ["--informal" as string]: 60,
        ["--casual" as string]: (0.45 + t * 0.55).toFixed(2),
        ["--slant" as string]: shape < 0 ? -7 : 0,
        ["--voice-weight" as string]: Math.round(520 + t * 220),
      }}
      onClick={() => setShown(text.length)}
    >
      {/* The full line is always there for screen readers; the typing is only visual */}
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.slice(0, shown)}
        {!done && <span className="opacity-0">{text.slice(shown)}</span>}
      </span>
    </p>
  );
}
