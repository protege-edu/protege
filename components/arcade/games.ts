// The arcade's shelf. Add a game here and it shows up on the home screen.
// Keep each game isolated under its own /arcade/<slug> route; this is just the catalogue.

export type GameStatus = "live" | "workshop";

export interface ArcadeGame {
  slug: string; // route: /arcade/<slug>
  title: string;
  genre: string; // short, plain
  blurb: string; // one line, Gloam-world flavour
  status: GameStatus;
  accent: string; // hex, the game's signature light
  art: string; // backdrop under public/
  /** localStorage key holding the game's meta, so the shelf can show a best-score ribbon */
  metaKey?: string;
  /** teaching-light needed to WAKE this game. Spent from the one firefly jar a student fills by teaching Gloam.
   *  NO game is free — every one is earned by teaching (the cheapest is reachable after a little). Never money,
   *  never randomized, permanent once woken. */
  price: number;
}

export const GAMES: ArcadeGame[] = [
  {
    slug: "lanternfall",
    title: "Lanternfall",
    genre: "arena brawler",
    blurb: "Drive Gloam through the shadow, dash-chain, and build a supernova of light.",
    status: "live",
    accent: "#ffd27a",
    art: "/art/senior/valley-1-dark.webp",
    metaKey: "lanternfall.meta.v1",
    price: 320,
  },
  {
    slug: "nightsong",
    title: "Nightsong",
    genre: "rhythm",
    blurb: "The valley hums. Strike the light on the beat and the night sings back.",
    status: "live",
    accent: "#7ee0d3",
    art: "/art/senior/valley-2-dark.webp",
    metaKey: "nightsong.meta.v1",
    price: 120,
  },
  {
    slug: "glidepath",
    title: "Glidepath",
    genre: "flow racer",
    blurb: "Ride a falling ribbon of light downhill. Skim the dark, don't hit it.",
    status: "live",
    accent: "#7fc8ff",
    art: "/art/senior/journey-2-dark.webp",
    metaKey: "glidepath.meta.v1",
    price: 100,
  },
  {
    slug: "constellation",
    title: "Constellation",
    genre: "puzzle",
    blurb: "Trace the sleeping stars into one unbroken line and wake the shape.",
    status: "live",
    accent: "#b9c2ff",
    art: "/art/senior/journey-0-dark.webp",
    metaKey: "constellation.meta.v1",
    price: 60,
  },
  {
    slug: "spire",
    title: "Spire",
    genre: "stacker",
    blurb: "Stack slabs of light into a spire that pierces the night. Don't miss.",
    status: "live",
    accent: "#86e6b4",
    art: "/art/senior/journey-1-dark.webp",
    metaKey: "spire.meta.v1",
    price: 80,
  },
  {
    slug: "tether",
    title: "Tether",
    genre: "grapple swing",
    blurb: "Catch the light, swing, let go, fly. Chain your arcs across the night.",
    status: "live",
    accent: "#ff9ad1",
    art: "/art/senior/journey-3-dark.webp",
    metaKey: "tether.meta.v1",
    price: 160,
  },
  {
    slug: "plunge",
    title: "Plunge",
    genre: "push your luck",
    blurb: "Dive for light, your haul worth more the deeper you dare. Bank it, or lose it all.",
    status: "live",
    accent: "#ffb45e",
    art: "/art/senior/journey-0-dark.webp",
    metaKey: "plunge.meta.v1",
    price: 260,
  },
  {
    slug: "vigil",
    title: "Vigil",
    genre: "bullet hell",
    blurb: "A tiny light against a storm of shadow. Weave, graze, flare, survive.",
    status: "live",
    accent: "#c6a0ff",
    art: "/art/senior/valley-3-dark.webp",
    metaKey: "vigil.meta.v1",
    price: 400,
  },
  {
    slug: "kindle",
    title: "Kindle",
    genre: "claim the dark",
    blurb: "Cut light into the night and close the loop to reveal the valley. Mind your line.",
    status: "live",
    accent: "#ff9a6a",
    art: "/art/senior/valley-0-dark.webp",
    metaKey: "kindle.meta.v1",
    price: 200,
  },
  {
    slug: "moonwell",
    title: "Moonwell",
    genre: "merge",
    blurb: "Drop motes of light into the well. Same lights merge, and merge, and merge — chase the moon.",
    status: "live",
    accent: "#f6d79a",
    art: "/art/senior/valley-1-dark.webp",
    metaKey: "moonwell.meta.v1",
    price: 40,
  },
];
