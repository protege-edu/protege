// The Gloam RPG's cards. Each card IS an idea the student taught Gloam — so a deck is literally their learning, and
// no two students' decks are the same. The card's power and element are derived DETERMINISTICALLY from the idea's
// keepsake seed (+ how clearly it was won), so a given idea is always the same card. This is the un-clonable core:
// you play the game with what you taught, and Gloam fights beside the ideas it remembers you teaching it.

export type Element = "ember" | "tide" | "gale" | "root" | "dusk";

export interface DeckIdea {
  concept: string;
  seed: number;
  /** how it was won, if known — a clearly-taught idea makes a stronger card (matches lib/keepsake WonHow) */
  won?: "clear" | "hard" | "rival" | "boss" | "crack";
}

export interface Card {
  id: string;
  name: string; // the idea, exactly as the lesson named it
  element: Element;
  power: number; // 1..9
  rgb: string; // "r,g,b"
  hex: number;
}

const ELEMENTS: Element[] = ["ember", "tide", "gale", "root", "dusk"];
/** each element's signature light */
export const ELEMENT_RGB: Record<Element, string> = {
  ember: "244,160,70",
  tide: "90,170,220",
  gale: "150,220,190",
  root: "150,200,120",
  dusk: "180,150,230",
};

const WON_BONUS: Record<NonNullable<DeckIdea["won"]>, number> = { clear: 2, hard: 3, rival: 2, boss: 3, crack: 2 };

export function toCard(idea: DeckIdea): Card {
  const s = Math.abs(Math.floor(idea.seed)) || 1;
  const element = ELEMENTS[s % ELEMENTS.length];
  // base 3..7 from the seed, + a bonus for how hard-won it was, capped at 9 — a clearly-taught idea hits harder
  const base = 3 + (Math.floor(s / 7) % 5);
  const power = Math.min(9, base + (idea.won ? WON_BONUS[idea.won] : 0));
  const rgb = ELEMENT_RGB[element];
  const [r, g, b] = rgb.split(",").map(Number);
  return { id: `${idea.concept}:${s}`, name: idea.concept, element, power, rgb, hex: (r << 16) | (g << 8) | b };
}

/** the whole hand, strongest first; a brand-new student (no taught ideas yet) gets a few starter embers to learn on */
export function toDeck(ideas: DeckIdea[]): Card[] {
  const source = ideas.length ? ideas : [
    { concept: "a first spark", seed: 7 },
    { concept: "the shape of eight", seed: 44 },
    { concept: "why the sky holds", seed: 131 },
  ];
  return source.map(toCard).sort((a, b) => b.power - a.power);
}
