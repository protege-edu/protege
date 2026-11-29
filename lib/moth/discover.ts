import { SPECIES } from "./catalog";

/**
 * A single caught moth: a species + a morph seed. The morph seed (unique per catch) recolours/re-patterns the
 * species so every catch looks different — that's what makes the collection ENDLESS (catch a hundred dusklets,
 * each its own colourway). Stored as a flat list that only ever grows.
 */
export interface Catch {
  species: string;
  /** the morph: a 32-bit seed that art.ts turns into this moth's unique colourway/pattern */
  seed: number;
}

/**
 * What a teaching turn/session accomplished — built entirely from signals the game already has (judged quality,
 * candle events, tries, year counts). No new AI call, nothing about the student stored. Every field is a real
 * ACHIEVEMENT, so the species you draw is decided by what you did, never a random roll.
 */
export interface Moment {
  firstEverClear: boolean;
  cracked: boolean;
  clearFirstTry: boolean;
  hardWon: boolean;
  lessonFinished: boolean;
  flawless: boolean;
  rivalBeaten: boolean;
  bossBeaten: boolean;
  ideasTaughtTotal: number;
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

/** the common kinds the everyday teaching stream rotates through, so repeated lessons never draw the same moth */
const WANDERERS = ["dusklet", "ashling", "grevel", "palewing", "emberlet"];

/** a deterministic, always-fresh morph seed from the running catch count (so no two catches share a colourway) */
function morphSeed(catchCount: number, index: number): number {
  let h = (2166136261 ^ (catchCount * 131 + index)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}

const pick = <T>(xs: T[], seed: number): T => xs[seed % xs.length];

/**
 * Which moths this moment draws in. Pure and deterministic: same (moment, count, discovered) always draws the
 * same catches. EVENT wins (crack, flawless night, boss...) draw EVERY time they happen — that's the endless
 * stream, a fresh morph each catch. FIRST-TIME wins (variety, the fabled one) draw only until their species is
 * discovered, so they stay special. There is never a "nothing left to find" state.
 *
 * @param caughtCount how many moths the student has caught so far (seeds the next morphs)
 * @param discovered  species already caught at least once (gates the first-time-only draws)
 */
export function newlyDrawn(moment: Moment, caughtCount: number, discovered: Iterable<string> = []): Catch[] {
  const seen = new Set(discovered);
  const got: Catch[] = [];
  const draw = (species: string) => {
    got.push({ species, seed: morphSeed(caughtCount + got.length, got.length) });
  };
  // a stable per-call seed to vary which wanderer the common stream picks (so it's not always the same kind)
  const roll = morphSeed(caughtCount, 97);

  // the steady stream: everyday wins each draw a wanderer (a fresh morph, a rotating kind) — this never dries up
  if (moment.firstEverClear) draw(pick(WANDERERS, roll));
  if (moment.lessonFinished) draw(pick(WANDERERS, roll >> 3));

  // the interesting wins — each repeatable, each a fresh morph of its own species every time it happens
  if (moment.cracked) draw("doubter");
  if (moment.clearFirstTry) draw("quickling");
  if (moment.hardWon) draw("latecomer");
  if (moment.rivalBeaten) draw("defector");
  if (moment.flawless && moment.lessonFinished) draw("spotless");
  if (moment.bossBeaten) draw("duskwing");

  // first-time-only landmarks: draw their species once, then they stop (they stay rare/special)
  if (moment.lessonsTaught >= 3 && !seen.has("nightjar")) draw("nightjar");

  // the fabled one: only once nearly every other species is discovered, and only on a real win this turn
  if (!seen.has("unproven")) {
    const others = SPECIES.filter((s) => s.id !== "unproven").map((s) => s.id);
    const haveAllOthers = others.every((id) => seen.has(id) || got.some((c) => c.species === id));
    const didSomething = got.length > 0;
    if (haveAllOthers && didSomething) draw("unproven");
  }
  return got;
}
