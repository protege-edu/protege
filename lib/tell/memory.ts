// THE TELL's memory moat — on the DEVICE only (localStorage), never a server, never an account. That keeps the
// public toy perfectly privacy-clean (Rule 3) while still letting Gloam remember YOU: your streak, the kinds of
// mind you keep arguing with, whether you got it yesterday. The daily-return hook is built on being KNOWN, not on
// guilt timers. Everything Gloam says back is hand-written here (no AI, no cost) and keyed on your real history.

import type { StyleTag } from "./takes";

const KEY = "protege.tell.v1";
const DAY_MS = 86_400_000;

export interface TellRecord {
  day: number; // Math.floor(Date.now()/DAY_MS)
  takeId: string;
  tag: StyleTag;
  cracked: boolean;
}

export interface TellMemory {
  days: TellRecord[]; // chronological, capped
}

const EMPTY: TellMemory = { days: [] };

export function today(): number {
  return Math.floor(Date.now() / DAY_MS);
}

export function loadTellMemory(): TellMemory {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as TellMemory;
    if (!parsed || !Array.isArray(parsed.days)) return EMPTY;
    return parsed;
  } catch {
    return EMPTY;
  }
}

/** Save one day's result. One record per day — a later swing the same day overwrites it. Keeps the last 60 days. */
export function recordTell(mem: TellMemory, rec: TellRecord): TellMemory {
  const days = mem.days.filter((d) => d.day !== rec.day);
  days.push(rec);
  days.sort((a, b) => a.day - b.day);
  const trimmed = { days: days.slice(-60) };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(trimmed));
    } catch {
      // storage full / blocked (private mode): memory just doesn't persist, no crash
    }
  }
  return trimmed;
}

/** How many days in a row Gloam has seen you, counting back from today (or yesterday if you haven't played today). */
export function streakOf(mem: TellMemory, now = today()): number {
  if (!mem.days.length) return 0;
  const seen = new Set(mem.days.map((d) => d.day));
  // the streak may end today (already played) or yesterday (here for today's take, not yet recorded)
  let cursor = seen.has(now) ? now : now - 1;
  let streak = 0;
  while (seen.has(cursor)) {
    streak++;
    cursor--;
  }
  return streak;
}

/** The last few tags Gloam has called you, newest last — the identity trail shown as little chips. */
export function tagTrail(mem: TellMemory, n = 6): StyleTag[] {
  return mem.days.slice(-n).map((d) => d.tag);
}

const TAG_WORD: Record<StyleTag, string> = { ruthless: "Ruthless", poetic: "Poetic", chaotic: "Chaotic", deadsimple: "Dead-simple" };

/** A dry, in-character greeting when a returning player arrives (before they've argued today). Null for first-timers
 *  and for a fresh same-day visit. Hand-written, keyed on real history, so it reads like Gloam actually remembers. */
export function greetingFor(mem: TellMemory, now = today()): string | null {
  const past = mem.days.filter((d) => d.day < now);
  if (!past.length) return null;
  const last = past[past.length - 1];
  const streak = streakOf(mem, now);
  const gap = now - last.day;

  if (streak >= 3) return `${streak} days running. i'm starting to think you like me.`;
  if (gap === 1) return `back again. you went ${TAG_WORD[last.tag]} yesterday — let's see if you've still got it.`;
  if (gap <= 7) return `oh, it's you. the ${TAG_WORD[last.tag]} one.`;
  return `well well. been a while. i almost forgot you.`;
}

/** What Gloam adds when it names your tag, if your history earns a callback. Null when there's nothing to say. */
export function callbackFor(mem: TellMemory, tag: StyleTag, now = today()): string | null {
  const past = mem.days.filter((d) => d.day < now);
  if (!past.length) return null;
  const sameTag = past.filter((d) => d.tag === tag).length;
  const last = past[past.length - 1];

  if (last.tag === tag && sameTag >= 2) return `${TAG_WORD[tag]} again. that's your whole personality now, isn't it.`;
  if (last.tag === tag) return `${TAG_WORD[tag]} two days running. you have a type.`;
  if (sameTag >= 2) return `back to ${TAG_WORD[tag]}, i see. a classic for you.`;
  return null;
}
