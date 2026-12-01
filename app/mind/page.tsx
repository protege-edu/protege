"use client";

import { MindConstellation, type Link, type Star } from "@/components/mind/MindConstellation";

/**
 * Inside Gloam's head — isolated dev route. The valley/teach experience stays untouched; this is the optional
 * "look inside its mind" view. Demo galaxy for now (one lesson's beliefs + a few older ones); the real stars come
 * from what the student has taught.
 */
const STARS: Star[] = [
  { id: "orbit", label: "Earth orbits the Sun", x: 0.46, y: 0.24, state: "lit" },
  { id: "tilt", label: "Earth is tilted", x: 0.52, y: 0.43, state: "lit" },
  { id: "angle", label: "light hits at an angle", x: 0.67, y: 0.55, state: "lit" },
  { id: "hemis", label: "the two halves differ", x: 0.73, y: 0.34, state: "dark" },
  { id: "closer", label: "summer = the Sun is closer", x: 0.33, y: 0.57, state: "corrupt" },
  { id: "axis", label: "the axis stays fixed", x: 0.29, y: 0.33, state: "dark" },
  { id: "moon", label: "the Moon's phases", x: 0.18, y: 0.49, state: "dark" },
  { id: "gravity", label: "gravity pulls things together", x: 0.8, y: 0.66, state: "lit" },
  { id: "energy", label: "the Sun gives energy", x: 0.6, y: 0.73, state: "lit" },
  { id: "climate", label: "climate vs weather", x: 0.43, y: 0.69, state: "corrupt" },
];
const LINKS: Link[] = [
  ["orbit", "tilt"],
  ["tilt", "angle"],
  ["tilt", "hemis"],
  ["angle", "closer"],
  ["axis", "tilt"],
  ["tilt", "moon"],
  ["gravity", "orbit"],
  ["energy", "angle"],
  ["climate", "energy"],
];

export default function MindPage() {
  return (
    <div data-age-style="senior" lang="en" className="relative h-dvh w-full overflow-hidden bg-[#04050c] text-ink">
      <MindConstellation stars={STARS} links={LINKS} onSelect={(id) => console.log("[mind] selected", id)} />
      <div className="pointer-events-none absolute left-1/2 top-6 z-10 -translate-x-1/2 text-center">
        <p className="title text-sm italic tracking-wide text-[#8ea6c2]">{"inside Gloam's head"}</p>
        <h1 className="title mt-1 text-2xl font-bold text-[#e8eef6] drop-shadow-[0_2px_12px_rgb(0_0_0/0.8)]">{"What you've taught it"}</h1>
      </div>
    </div>
  );
}
