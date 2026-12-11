// THE TELL's memory moat — on the DEVICE only (localStorage), never a server, never an account. That keeps the
// public toy perfectly privacy-clean (Rule 3) while still letting Gloam remember YOU: your streak, the titles it
// has crowned you with, whether you got it yesterday. The daily-return hook is built on being KNOWN, not on guilt.
// Everything Gloam says back is hand-written here (no AI, no cost) and keyed on your real history.

const KEY = "protege.tell.v1";
const DAY_MS = 86_400_000;

export interface TellRecord {
  day: number; // Math.floor(Date.now()/DAY_MS)
  takeId: string;
  title: string; // the bespoke title Gloam coined that day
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
    // tolerate records from the old fixed-tag version (ignore ones with no title)
    return { days: parsed.days.filter((d) => d && typeof d.title === "string") };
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
  let cursor = seen.has(now) ? now : now - 1;
  let streak = 0;
  while (seen.has(cursor)) {
    streak++;
    cursor--;
  }
  return streak;
}

/** The most recent title Gloam crowned you with (newest), or null. */
export function lastTitle(mem: TellMemory): string | null {
  return mem.days.length ? mem.days[mem.days.length - 1].title : null;
}

/** How many titles Gloam has given you (one per day played). */
export function titleCount(mem: TellMemory): number {
  return mem.days.length;
}

/** A dry, in-character greeting when a returning player arrives (before they've argued today). Null for first-timers.
 *  Hand-written, keyed on real history, so it reads like Gloam actually remembers — and names your last title back. */
export function greetingFor(mem: TellMemory, now = today()): string | null {
  const past = mem.days.filter((d) => d.day < now);
  if (!past.length) return null;
  const last = past[past.length - 1];
  const streak = streakOf(mem, now);
  const gap = now - last.day;

  if (streak >= 3) return `${streak} days running. i'm starting to think you like me. yesterday you were "${last.title}".`;
  if (gap === 1) return `back again. yesterday i crowned you "${last.title}". let's see if you can top it.`;
  if (gap <= 7) return `oh, it's you. the one i called "${last.title}". go on then.`;
  return `well well. been a while. last time you were "${last.title}" — i almost forgot.`;
}

/** What Gloam adds under the new title, if your history earns a callback. Null when there's nothing to say. */
export function callbackFor(mem: TellMemory, now = today()): string | null {
  const past = mem.days.filter((d) => d.day < now);
  if (past.length >= 4) return `that's ${past.length + 1} titles i've given you now. you're building a whole résumé of being insufferable.`;
  if (past.length >= 1) return `last time you were "${past[past.length - 1].title}". the collection grows.`;
  return null;
}
