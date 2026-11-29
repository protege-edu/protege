/**
 * Moths. As Gloam's lantern brightens with understanding, night-moths are drawn to the light and the student
 * collects them — a menagerie that NEVER runs out, so the "i need the next one" itch never dies.
 *
 * How it stays endless: a caught moth is a SPECIES + an infinite MORPH (a seeded colourway/pattern). Teaching
 * keeps drawing fresh morphs forever (you can catch a hundred dusklets and still get a new-looking one), while
 * rarer species and the fabled one stay long-term carrots. There is no "X of N" bar, ever — only a count that
 * climbs and silhouettes that say "there are always more out there".
 *
 * Non-negotiables baked in:
 *  - EARNED by teaching, never bought (Rule 1). WHICH species you draw is decided by what you DID; the morph is
 *    seeded from your own catch count — deterministic, never a random dice-roll, so it's discovery not gambling.
 *  - PRIVATE: a student's moths never touch a shared/class/projector surface. No comparison, no ranking.
 *  - No timer, no FOMO, no losing one. A moth is not the meter; gold light stays understanding-only.
 *
 * Species are DRAWN IN CODE (see art.ts) for now — seeded shape per species, recoloured per morph — so there's
 * no art pipeline and the supply is truly infinite. Realistic painted base art (local FLUX) can replace any
 * species 1:1 later; the morph tinting rides on top either way. Names/blurbs are the polished SENIOR voice.
 */

export type Rarity = "common" | "uncommon" | "rare" | "fabled";

export interface Species {
  id: string;
  /** dry, lowercase, how a high-schooler-facing Gloam names the kind */
  name: string;
  rarity: Rarity;
  /** one dry field-guide line */
  blurb: string;
  /** a hint on the empty silhouette, so a gap nags you toward the teaching that draws it in */
  hint: string;
}

/**
 * The species roster. "wanderers" are the common kinds the everyday teaching stream rotates through (variety,
 * so repeated lessons never draw the same moth); the rest are tied to a particular kind of teaching win. New
 * species can be appended any time — the collection is open-ended by design.
 */
export const SPECIES: Species[] = [
  { id: "dusklet", name: "the dusklet", rarity: "common", hint: "teach — any light that stays on draws one", blurb: "the common one. comes to any lantern that bothers to stay lit. there are always more of these." },
  { id: "ashling", name: "the ashling", rarity: "common", hint: "keep teaching", blurb: "grey, quiet, everywhere. you'll have a hundred and still clock a new one across the dark." },
  { id: "grevel", name: "the grevel", rarity: "common", hint: "keep teaching", blurb: "plain brown, unbothered. shows up, settles, silently judges your lighting." },
  { id: "palewing", name: "the palewing", rarity: "common", hint: "keep teaching", blurb: "pale as moth-dust. easy to miss. impossible to stop finding." },
  { id: "emberlet", name: "the emberlet", rarity: "uncommon", hint: "get the lantern really going", blurb: "a warm streak down the wing, like it flew too close once. only visits a lantern that's really going." },
  { id: "doubter", name: "the doubter", rarity: "uncommon", hint: "crack one of Gloam's confidently-wrong ideas", blurb: "turns up the exact second one of my dumb ideas cracks. drawn to the sound of me being wrong." },
  { id: "quickling", name: "the quickling", rarity: "uncommon", hint: "nail an idea clearly on the first try", blurb: "got there before i did. again. insufferable. welcome, i suppose." },
  { id: "latecomer", name: "the latecomer", rarity: "uncommon", hint: "stay with a hard idea until it clicks", blurb: "only after the ones that fought back. worth the wait. don't tell it i said that." },
  { id: "defector", name: "corvin's moth", rarity: "uncommon", hint: "win Gloam back after Corvin", blurb: "followed corvin in once. defected the second you out-argued him. good taste." },
  { id: "spotless", name: "the spotless", rarity: "rare", hint: "finish a lesson without one wrong answer", blurb: "only visits a flawless night. rare, is the whole point. i've maybe seen it twice." },
  { id: "duskwing", name: "duskwing", rarity: "rare", hint: "break the Muddle", blurb: "only comes out after the fog breaks. big, dramatic, pleased with itself. we get along." },
  { id: "nightjar", name: "the nightjar", rarity: "rare", hint: "teach across three different lessons", blurb: "ranges wide. won't settle for a lantern that only knows one thing." },
  { id: "unproven", name: "the moth that isn't", rarity: "fabled", hint: "coax in nearly every other kind first", blurb: "nobody's sure it's real. you'd have to draw in almost every other kind before it even considers you." },
];

export const speciesById = (id: string): Species | undefined => SPECIES.find((s) => s.id === id);

/** How many distinct species exist right now (NOT a completion target — the roster grows; morphs are infinite). */
export const SPECIES_COUNT = SPECIES.length;
