// SONG + CHART (spec §2.3, §2.5, §2.6). The music theory + section map live here, and buildChart() walks
// the sections to emit the playable note stream. BOTH the music layers and the chart are driven off the same
// `beat` field so they share one timeline (desync impossible).

import { mulberry32, type Mode } from "./meta";

// ---- scale: A minor pentatonic (A C D E G) over octaves, as frequencies ----
// The four lanes map to four pentatonic pitches (spec §2.4 layer 6): lane0 A3, lane1 C4, lane2 E4, lane3 A4.
export const LANE_HZ = [220.0, 261.63, 329.63, 440.0]; // A3 C4 E4 A4

// Chord progression Am–C–G–Em, 2 bars each = 8-bar loop (32 beats). Each chord gives a root (for bass/pad)
// and a set of chord-tone frequencies the player's lane hits are re-quantized into.
export interface Chord {
  rootHz: number; // bass root
  tones: number[]; // pad / re-quantize targets (one octave band around A3..A4)
}
export const PROGRESSION: Chord[] = [
  { rootHz: 110.0, tones: [220.0, 261.63, 329.63] }, // Am: A C E
  { rootHz: 130.81, tones: [261.63, 329.63, 392.0] }, // C:  C E G
  { rootHz: 98.0, tones: [196.0, 246.94, 293.66] }, // G:  G B D
  { rootHz: 164.81, tones: [164.81, 196.0, 246.94] }, // Em: E G B
];

/** which chord is playing at a given beat (2 bars = 8 beats per chord, 32-beat loop). */
export function chordAtBeat(beat: number): Chord {
  const loopBeat = ((beat % 32) + 32) % 32;
  return PROGRESSION[Math.floor(loopBeat / 8) % 4];
}

export interface Song {
  bpm: number;
  secPerBeat: number;
  swing: number; // fraction of an 8th to push off-beats late
  totalBeats: number;
  approachMs: number;
}

const BPM: Record<Mode, number> = { chill: 88, normal: 100, night: 116 };
const APPROACH: Record<Mode, number> = { chill: 1900, normal: 1500, night: 1200 };

// 34 bars × 4 beats (spec §2.5). Intro 1–4, Verse 5–12, Build 13–16, Chorus 17–24, Verse2 25–30, Outro 31–34.
export const TOTAL_BARS = 34;

export function makeSong(mode: Mode): Song {
  const bpm = BPM[mode];
  return {
    bpm,
    secPerBeat: 60 / bpm,
    swing: 0.08,
    totalBeats: TOTAL_BARS * 4,
    approachMs: APPROACH[mode],
  };
}

// ---- sections, by 1-based bar number ----
export type SectionName = "intro" | "verse" | "build" | "chorus" | "verse2" | "outro";
interface Section {
  name: SectionName;
  fromBar: number; // inclusive, 1-based
  toBar: number; // inclusive
}
export const SECTIONS: Section[] = [
  { name: "intro", fromBar: 1, toBar: 4 },
  { name: "verse", fromBar: 5, toBar: 12 },
  { name: "build", fromBar: 13, toBar: 16 },
  { name: "chorus", fromBar: 17, toBar: 24 },
  { name: "verse2", fromBar: 25, toBar: 30 },
  { name: "outro", fromBar: 31, toBar: 34 },
];

export function sectionAtBar(bar: number): SectionName {
  for (const s of SECTIONS) if (bar >= s.fromBar && bar <= s.toBar) return s.name;
  return "outro";
}

export interface ChartNote {
  beat: number; // absolute beat from song start
  lane: 0 | 1 | 2 | 3;
  chord?: boolean; // part of a 2-lane chord strike (chorus, Normal+)
}

/**
 * Walk the sections and emit playable notes at each section's density (spec §2.6). Seeded so a day's chart
 * is repeatable but runs feel varied. Easy/Chill thins density and always keeps a half-beat gap.
 */
export function buildChart(song: Song, mode: Mode, seed: number): ChartNote[] {
  const rng = mulberry32(seed >>> 0);
  const chill = mode === "chill";
  const notes: ChartNote[] = [];
  let lastBeat = -99;

  const push = (beat: number, lane: 0 | 1 | 2 | 3, chord = false) => {
    // Chill: never closer than a half beat.
    if (chill && beat - lastBeat < 0.5) return;
    notes.push({ beat, lane, chord });
    lastBeat = Math.max(lastBeat, beat);
  };
  const randLane = () => Math.floor(rng() * 4) as 0 | 1 | 2 | 3;

  for (let bar = 1; bar <= TOTAL_BARS; bar++) {
    const sec = sectionAtBar(bar);
    const base = (bar - 1) * 4; // first beat of this bar

    if (sec === "intro") {
      // sparse: one strong beat (beat 1), sometimes beat 3 — single lane, teaches control.
      push(base + 0, randLane());
      if (!chill && bar >= 3) push(base + 2, randLane());
    } else if (sec === "verse" || sec === "verse2") {
      // quarters + some 8ths.
      for (let b = 0; b < 4; b++) {
        if (chill && b % 2 === 1) continue; // half density on chill
        push(base + b, randLane());
        if (!chill && rng() < 0.35) push(base + b + 0.5, randLane());
      }
      // verse2 breather: thin bars 29-30 (spec §2.5)
      if (sec === "verse2" && (bar === 29 || bar === 30)) {
        // (handled by only keeping beat 1 — remove the just-added extras for these bars)
        while (notes.length && notes[notes.length - 1].beat > base + 0.01) notes.pop();
        push(base + 0, randLane());
      }
    } else if (sec === "build") {
      // 8ths climbing.
      const step = chill ? 1 : 0.5;
      for (let b = 0; b < 4; b += step) push(base + b, randLane());
    } else if (sec === "chorus") {
      // densest. Normal/Night may emit 2-lane chords (never 3+).
      for (let b = 0; b < 4; b++) {
        push(base + b, randLane());
        if (!chill && rng() < 0.5) push(base + b + 0.5, randLane());
        // a 2-lane chord on the downbeat, Normal+ only
        if (!chill && b === 0 && rng() < 0.6) {
          const l1 = randLane();
          let l2 = randLane();
          if (l2 === l1) l2 = ((l1 + 2) % 4) as 0 | 1 | 2 | 3;
          push(base + b, l1, true);
          push(base + b, l2, true);
        }
      }
    } else {
      // outro: thins to the held resolving Am — one note per bar, then nothing on the last bar.
      if (bar < TOTAL_BARS) push(base + 0, 0);
    }
  }

  notes.sort((a, b) => a.beat - b.beat);
  return notes;
}
