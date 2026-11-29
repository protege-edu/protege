/**
 * Moths. As Gloam's lantern brightens with understanding, shy night-moths are drawn out of the dark and gather
 * at the light — and the student collects them. A completion-driven menagerie (a specimen board you fill), totally
 * separate from the valley/keepsakes: here the pull is "find them all" and "what unlocks that one?".
 *
 * Non-negotiables baked in:
 *  - EARNED, never bought (Rule 1). Which moth you draw is decided by WHAT YOU DID (see discover.ts), never a
 *    random roll — so it is discovery, not a gambling loot-box (kids'-privacy laws).
 *  - PRIVATE: a student's moths are never shown on any shared/class/projector surface. No comparison, no ranking.
 *  - No timer, no FOMO, no losing a moth once found. Gold light stays understanding-only; a moth is not the meter.
 *
 * Each moth is drawn in code (see components, like the candles/charms), seeded from its id, so no art pipeline and
 * every student's board looks identical for a given moth (fair). Names/blurbs here are the polished SENIOR voice
 * (dry, lowercase); other age styles get their own words later, same creatures.
 */

export type Rarity = "common" | "uncommon" | "rare" | "hidden";

export interface Moth {
  id: string;
  /** dry, lowercase, how a high-schooler-facing Gloam would name it */
  name: string;
  /** one dry field-guide line, in Gloam's senior voice */
  blurb: string;
  rarity: Rarity;
  /** a short hint shown on the empty silhouette, so a gap nags you toward the teaching that fills it */
  hint: string;
}

/**
 * The senior catalogue. ~a dozen to start, with real gaps and one hidden — enough to make the board feel
 * incomplete-on-purpose without needing art. Order is the board order (common first, hidden last).
 */
export const MOTHS: Moth[] = [
  { id: "drab", name: "the drab one", rarity: "common", hint: "teach Gloam one thing, clearly", blurb: "showed up the first time the lantern actually got bright. unremarkable. loyal, i guess." },
  { id: "doubter", name: "the doubter", rarity: "common", hint: "crack one of Gloam's confidently-wrong ideas", blurb: "turned up the exact moment one of my dumb ideas cracked. drawn to the sound of me being wrong, apparently." },
  { id: "regular", name: "the regular", rarity: "common", hint: "light every candle in a lesson", blurb: "comes by whenever the whole thing's lit. acts like it helped." },
  { id: "quick", name: "the quick one", rarity: "uncommon", hint: "nail an idea clearly on the first try", blurb: "got there before i did. insufferable. welcome, i suppose." },
  { id: "latecomer", name: "the latecomer", rarity: "uncommon", hint: "stick with a hard idea until it finally clicks", blurb: "only shows after the ones that fought back. worth the wait. don't tell it i said that." },
  { id: "defector", name: "corvin's moth", rarity: "uncommon", hint: "win Gloam back after Corvin", blurb: "followed corvin in once. defected the second you out-argued him. good taste." },
  { id: "tenth", name: "the tenth", rarity: "uncommon", hint: "teach Gloam ten ideas, all year", blurb: "keeps count. landed on the tenth idea you ever got through my skull and never left." },
  { id: "spotless", name: "the spotless", rarity: "rare", hint: "finish a lesson without one wrong answer", blurb: "only visits a flawless night. i've seen it maybe twice. possibly once. it's rare, is the point." },
  { id: "duskwing", name: "duskwing", rarity: "rare", hint: "break the Muddle", blurb: "only comes out after the fog breaks. big, dramatic, slightly too pleased with itself. we get along." },
  { id: "nightjar", name: "the nightjar", rarity: "rare", hint: "teach across three different lessons", blurb: "ranges wide. won't settle for a lantern that only knows one thing." },
  { id: "fiftieth", name: "the fifty", rarity: "rare", hint: "teach Gloam fifty ideas, all year", blurb: "fifty ideas. you taught a whole creature fifty ideas. it stays now. that's just how it is." },
  { id: "unproven", name: "the moth that isn't", rarity: "hidden", hint: "bring nearly all the others first", blurb: "nobody's sure it's real. you'd have to coax almost every other one in before it even considers it." },
];

export const MOTH_COUNT = MOTHS.length;

export const mothById = (id: string): Moth | undefined => MOTHS.find((m) => m.id === id);
