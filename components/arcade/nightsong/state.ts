// Shared types for Nightsong. The engine (game.ts) is driven imperatively and talks to React ONLY through
// HudEvents (never per-frame), exactly like Lanternfall. The React shell holds a GameApi ref to poke it.

import type { Mode, Keymap } from "./meta";
import type { SectionName } from "./song";

export type Judgment = "perfect" | "good" | "off" | "miss";

export interface RunResult {
  score: number;
  maxCombo: number;
  accuracy: number; // 0..1
  fullClear: boolean;
}

/** Everything React needs to render, delivered on events only. */
export type HudEvent =
  | { t: "ready" } // the song clock is anchored and running
  | { t: "countin"; n: number } // 4..1 before the first note
  | { t: "section"; name: SectionName }
  | { t: "combo"; combo: number; tier: number }
  | { t: "score"; score: number; accuracy: number }
  | { t: "banner"; text: string }
  | { t: "finished"; result: RunResult };

export interface GameInit {
  host: HTMLElement;
  mode: Mode;
  keymap: Keymap;
  oneButton: boolean;
  userOffsetMs: number;
  seed: number;
  reduced: boolean;
  onEvent: (e: HudEvent) => void;
}

export interface GameApi {
  /** begin the run (call after a user gesture so the AudioContext may start). */
  start(): Promise<void>;
  /** a lane was struck; lane -1 means "nearest" (one-button easy). eventMs = event.timeStamp. */
  strike(lane: number, eventMs: number): void;
  setMuted(muted: boolean): void;
  setOffsetMs(ms: number): void;
  pause(paused: boolean): void;
  destroy(): void;
}
