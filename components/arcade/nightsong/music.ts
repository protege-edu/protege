// THE MUSIC ENGINE (spec §2). A proper WebAudio node graph with ABSOLUTE-time scheduling — unlike
// codex/sound.ts (relative, fire-and-forget), this has shared buses, a delay send for a groove-tail, and a
// per-note low-pass so an off/missed note "sags" instead of sounding wrong. Everything is scheduled at an
// absolute `when` (ctx seconds) off the one audio clock, so audio can never drift from the gameplay.
//
// The backing layers (kick/snare/hat/bass/pad) are scheduled ahead by the lookahead loop. The LEAD voice —
// "the player" — is triggered the instant a note is judged (or auto-missed), with its gain + timbre set by
// the result: a clean hit rings a bright octave, an off/miss is muffled. The melody is always whole; your
// playing only decides how bright it shines.

import { chordAtBeat } from "./song";
import type { Judgment } from "./state";

export interface Music {
  ctx: AudioContext;
  master: GainNode;
  drumBus: GainNode;
  bassBus: GainNode;
  padBus: GainNode;
  leadBus: GainNode;
  fxSend: GainNode;
  noise: AudioBuffer; // shared white-noise buffer for drums
  muted: boolean;
}

function whiteNoise(ctx: AudioContext): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * 0.4);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

export function makeMusic(ctx: AudioContext): Music {
  const master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.destination);

  const mk = (gain: number) => {
    const g = ctx.createGain();
    g.gain.value = gain;
    g.connect(master);
    return g;
  };
  const drumBus = mk(0.9);
  const bassBus = mk(0.8);
  const padBus = mk(0.5);
  const leadBus = mk(0.85);

  // a cheap "reverb-ish" tail: one delay with feedback, shared by hits.
  const fxSend = ctx.createGain();
  fxSend.gain.value = 0.5;
  const delay = ctx.createDelay(0.5);
  delay.delayTime.value = 0.17;
  const fb = ctx.createGain();
  fb.gain.value = 0.28;
  const fxTone = ctx.createBiquadFilter();
  fxTone.type = "lowpass";
  fxTone.frequency.value = 2600;
  fxSend.connect(delay);
  delay.connect(fb);
  fb.connect(delay);
  delay.connect(fxTone);
  fxTone.connect(master);

  return { ctx, master, drumBus, bassBus, padBus, leadBus, fxSend, noise: whiteNoise(ctx), muted: false };
}

export function setMuted(m: Music, muted: boolean) {
  m.muted = muted;
  m.master.gain.setTargetAtTime(muted ? 0 : 0.9, m.ctx.currentTime, 0.02);
}

// ---- small helpers ----
function tone(
  m: Music,
  bus: AudioNode,
  type: OscillatorType,
  hz: number,
  when: number,
  peak: number,
  attack: number,
  release: number,
): OscillatorNode {
  const osc = m.ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(hz, when);
  const g = m.ctx.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), when + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, when + attack + release);
  osc.connect(g);
  g.connect(bus);
  osc.start(when);
  osc.stop(when + attack + release + 0.02);
  return osc;
}

function noiseBurst(m: Music, bus: AudioNode, when: number, peak: number, dur: number, filter: BiquadFilterNode) {
  const src = m.ctx.createBufferSource();
  src.buffer = m.noise;
  const g = m.ctx.createGain();
  g.gain.setValueAtTime(peak, when);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(bus);
  src.start(when);
  src.stop(when + dur + 0.02);
}

// ---- the six layers (all absolute `when`) ----
export function kick(m: Music, when: number) {
  const osc = m.ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(120, when);
  osc.frequency.exponentialRampToValueAtTime(50, when + 0.08);
  const g = m.ctx.createGain();
  g.gain.setValueAtTime(0.9, when);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 0.18);
  osc.connect(g);
  g.connect(m.drumBus);
  osc.start(when);
  osc.stop(when + 0.2);
  // click
  const click = m.ctx.createBiquadFilter();
  click.type = "highpass";
  click.frequency.value = 1500;
  noiseBurst(m, m.drumBus, when, 0.25, 0.012, click);
}

export function snare(m: Music, when: number) {
  const bp = m.ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 1800;
  bp.Q.value = 0.8;
  noiseBurst(m, m.drumBus, when, 0.35, 0.12, bp);
  tone(m, m.drumBus, "triangle", 180, when, 0.12, 0.002, 0.08);
}

export function hat(m: Music, when: number, accent: boolean) {
  const hp = m.ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 7000;
  noiseBurst(m, m.drumBus, when, accent ? 0.18 : 0.09, 0.04, hp);
}

export function bass(m: Music, hz: number, when: number, dur: number) {
  tone(m, m.bassBus, "triangle", hz, when, 0.5, 0.006, dur);
}

export function pad(m: Music, tones: number[], when: number, dur: number) {
  for (const t of tones) {
    tone(m, m.padBus, "sine", t, when, 0.14, 0.6, dur);
    tone(m, m.padBus, "sine", t * 1.003, when, 0.1, 0.6, dur); // detuned twin
  }
}

export function metroClick(m: Music, when: number, strong: boolean) {
  const bp = m.ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = strong ? 1600 : 1100;
  bp.Q.value = 2;
  noiseBurst(m, m.drumBus, when, strong ? 0.3 : 0.18, 0.05, bp);
}

function nearestTone(base: number, tones: number[]): number {
  let best = base;
  let bestD = Infinity;
  for (const t of tones) {
    // compare within the same octave band
    const d = Math.abs(t - base);
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return best;
}

/**
 * The LEAD voice = the player (spec §2.4 layer 6). Triggered at hit/miss time. `result` sets gain + timbre:
 *   perfect → full triangle + a sine octave on top + a delay-send tap (bright, rings out)
 *   good    → ~65% gain, no octave
 *   off/miss→ routed through a 350Hz low-pass at −12dB: the audible "sag", tune intact but dim
 * `laneHz` is the lane's base pitch; it's re-quantized into the current chord so it's always consonant.
 */
export function leadNote(m: Music, when: number, laneHz: number, beat: number, result: Judgment, tier: number) {
  const chord = chordAtBeat(beat);
  const hz = nearestTone(laneHz, [...chord.tones, laneHz]);
  const bright = result === "perfect" || result === "good";
  const gain = result === "perfect" ? 0.5 : result === "good" ? 0.33 : 0.16;

  let out: AudioNode = m.leadBus;
  if (!bright) {
    const lp = m.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 350;
    lp.connect(m.leadBus);
    out = lp;
  }

  tone(m, out, "triangle", hz, when, gain, 0.008, result === "perfect" ? 0.5 : 0.3);

  if (result === "perfect") {
    tone(m, out, "sine", hz * 2, when, 0.2, 0.004, 0.35); // octave sparkle
    const sendTap = m.ctx.createGain();
    sendTap.gain.value = 0.5;
    tone(m, sendTap, "sine", hz * 2, when, 0.12, 0.004, 0.25);
    sendTap.connect(m.fxSend);
  }
  // tier-3 counter-melody: a fifth above on your bright hits
  if (bright && tier >= 3) {
    tone(m, out, "triangle", hz * 1.5, when, gain * 0.4, 0.006, 0.28);
  }
}
