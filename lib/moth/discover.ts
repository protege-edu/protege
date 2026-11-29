import { MOTHS, MOTH_COUNT } from "./catalog";

/**
 * What a single teaching turn/session accomplished, built entirely from signals the game already has
 * (judged quality, candle events, tries, year-long counts) — no new AI call, nothing about the student stored.
 * Every field is a real ACHIEVEMENT, so the moth you draw is decided by what you did, never a random roll.
 */
export interface Moment {
  /** the student just explained something clearly for the very first time ever */
  firstEverClear: boolean;
  /** a confidently-wrong idea (belief 0) just cracked this turn */
  cracked: boolean;
  /** an idea was explained clearly on its first scored turn */
  clearFirstTry: boolean;
  /** a hard idea (several tries) finally clicked this turn */
  hardWon: boolean;
  /** every candle in this lesson is now lit */
  lessonFinished: boolean;
  /** the finished lesson had zero wrong answers all the way through */
  flawless: boolean;
  /** Gloam was just won back from Corvin */
  rivalBeaten: boolean;
  /** the Muddle was just beaten */
  bossBeaten: boolean;
  /** ideas taught to steady flame across the whole year (gloams year count) */
  ideasTaughtTotal: number;
  /** distinct lessons the student has taught in, across the year */
  lessonsTaught: number;
}

export const freshMoment = (): Moment => ({
  firstEverClear: false,
  cracked: false,
  clearFirstTry: false,
  hardWon: false,
  lessonFinished: false,
  flawless: false,
  rivalBeaten: false,
  bossBeaten: false,
  ideasTaughtTotal: 0,
  lessonsTaught: 0,
});

/** id -> is this moth drawn out by this moment? Pure, deterministic: same moment always draws the same moths. */
const DRAWN: Record<string, (m: Moment) => boolean> = {
  drab: (m) => m.firstEverClear,
  doubter: (m) => m.cracked,
  regular: (m) => m.lessonFinished,
  quick: (m) => m.clearFirstTry,
  latecomer: (m) => m.hardWon,
  defector: (m) => m.rivalBeaten,
  tenth: (m) => m.ideasTaughtTotal >= 10,
  spotless: (m) => m.lessonFinished && m.flawless,
  duskwing: (m) => m.bossBeaten,
  nightjar: (m) => m.lessonsTaught >= 3,
  fiftieth: (m) => m.ideasTaughtTotal >= 50,
  // the hidden one: only once almost every other moth is already on the board (and still a real accomplishment)
  unproven: () => false,
};

/**
 * Which moths this moment draws out that the student doesn't already have. Pure.
 * The hidden moth appears only when the board is all-but-complete, so it's the last, earned surprise.
 */
export function newlyDrawn(moment: Moment, owned: Iterable<string>): string[] {
  const have = new Set(owned);
  const got: string[] = [];
  for (const moth of MOTHS) {
    if (moth.id === "unproven" || have.has(moth.id)) continue;
    if (DRAWN[moth.id]?.(moment)) got.push(moth.id);
  }
  // the hidden moth: when everything else is found, the next real accomplishment coaxes it in
  if (!have.has("unproven")) {
    const everythingElse = MOTH_COUNT - 1;
    const foundAfter = new Set([...have, ...got]);
    foundAfter.delete("unproven");
    const didSomething = Object.entries(DRAWN).some(([id, f]) => id !== "unproven" && f(moment));
    if (foundAfter.size >= everythingElse && didSomething) got.push("unproven");
  }
  return got;
}

/** 0..1 completion, for the board's "17 of 30" and its quiet progress ring. */
export const completion = (owned: Iterable<string>): number => {
  const have = new Set(owned);
  let n = 0;
  for (const m of MOTHS) if (have.has(m.id)) n++;
  return n / MOTH_COUNT;
};
