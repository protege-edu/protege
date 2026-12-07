/**
 * Arcade charms (power-ups), bought with the light a student earns by teaching Gloam. Client-safe DATA only
 * (no db, no server-only) so both the server economy (lib/student/arcade.ts) and the arcade UI can import it.
 *
 * Charms are anti-frustration aids, never pay-to-win: the arcade is single-player / co-op, so a charm never
 * gives an edge over another kid. Each is tied, in copy, to a real concept the student taught — equipping one
 * quietly recalls an idea they explained, so even the pure-fun layer threads back to the teaching.
 */

export interface Charm {
  id: string;
  name: string;
  blurb: string;
  cost: number;
  /** which games it touches, for the "works in…" hint (empty = every game that can use it) */
  games?: string[];
}

export const CHARMS: Charm[] = [
  { id: "spare-lantern", name: "Spare lantern", blurb: "Begin a run with one light already circling you.", cost: 150, games: ["lanternfall"] },
  { id: "quickfoot", name: "Quickfoot charm", blurb: "A shorter dash cooldown in the games that dash.", cost: 180, games: ["lanternfall"] },
  { id: "steady-flame", name: "Steady flame", blurb: "One forgiving extra life — a run isn't lost on the first slip.", cost: 240, games: ["lanternfall", "vigil"] },
  { id: "gloams-company", name: "Gloam's company", blurb: "Gloam rides along, cheering you on in its own voice.", cost: 300 },
];

export const charm = (id: string) => CHARMS.find((c) => c.id === id);
