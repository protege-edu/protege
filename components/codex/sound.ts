// The Codex's voice — all sound effects synthesized in code (WebAudio), so there are no licences and no files to load.
// One lazily-created AudioContext, resumed on the first user gesture. Respects a global mute.

let ctx: AudioContext | null = null;
let muted = false;

function ac(): AudioContext | null {
  if (muted) return null;
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function setMuted(m: boolean) {
  muted = m;
  droneMuteGain?.(m); // a running drone is a persistent graph: mute must silence it too, not just block new sounds
}

function tone(freq: number, start: number, dur: number, gain: number, type: OscillatorType = "sine") {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + start;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(start: number, dur: number, gain: number, cutoff: number, sweepTo?: number) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + start;
  const n = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.setValueAtTime(cutoff, t0);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

/** a soft paper rustle */
export function pageTurn() {
  noise(0, 0.5, 0.06, 1400, 500);
}

/** the scratch of a nib striking out a lie */
export function strike() {
  noise(0, 0.22, 0.09, 2600, 900);
}

/** the low whoosh of the lantern catching as the page rewrites */
export function flare() {
  noise(0, 0.9, 0.09, 220, 90);
  tone(110, 0, 0.9, 0.05, "sine");
}

/** a soft gold tick when a card snaps into its right place */
export function lock() {
  tone(880.0, 0, 0.16, 0.045, "triangle"); // A5
  tone(1318.51, 0.035, 0.2, 0.03, "sine"); // E6
}

/** an ascending 'ding' for a combo — the pitch climbs a semitone per step, so a streak sounds like it's building */
export function ding(step: number) {
  const freq = 523.25 * Math.pow(2, Math.min(14, Math.max(0, step)) / 12); // from C5, up a semitone each hit
  tone(freq, 0, 0.17, 0.05, "triangle");
  tone(freq * 2, 0.02, 0.13, 0.028, "sine");
}

/** a bright thread landing when two ideas connect — a quick rising pair + a shimmer */
export function connect() {
  tone(587.33, 0.0, 0.3, 0.055, "triangle"); // D5
  tone(880.0, 0.07, 0.34, 0.045, "sine"); // A5
  noise(0.0, 0.22, 0.022, 4200, 8000);
}

/** a soft, low "not that one" — never harsh, never a buzzer */
export function miss() {
  tone(174.61, 0.0, 0.17, 0.055, "sine"); // F3
  tone(130.81, 0.03, 0.2, 0.045, "sine"); // C3
}

/** the warm, understated chord when the truth is written (lantern-gold, not a slot-machine jingle) */
export function resolve() {
  // a quiet rising fifth + octave, like an idea landing
  tone(392.0, 0.0, 1.1, 0.07, "triangle"); // G4
  tone(587.33, 0.12, 1.0, 0.06, "triangle"); // D5
  tone(783.99, 0.26, 1.2, 0.05, "sine"); // G5
  noise(0.0, 0.6, 0.03, 3000, 6000); // a shimmer of dust
}

/**
 * A low sustained hum whose pitch and gain climb with the super-meter fill (0..1), so the lantern audibly
 * "charges up" and the ready moment FEELS available. Short pulses, called as the meter crosses thresholds.
 */
export function hum(level: number) {
  const l = Math.min(1, Math.max(0, level));
  const base = 70 + l * 90; // 70Hz empty → 160Hz full
  tone(base, 0, 0.32, 0.03 + l * 0.05, "sine");
  tone(base * 1.5, 0.02, 0.26, 0.015 + l * 0.03, "triangle");
}

/** a heavy bass thud + noise for the boss ground-slam (big low cutoff sweep ~70→40) */
export function slam() {
  tone(90, 0, 0.5, 0.11, "sine");
  tone(55, 0.02, 0.6, 0.09, "sine");
  noise(0, 0.45, 0.12, 70, 40);
}

/* ---------- VESPER's reactive ambient DRONE ---------- */
// Unlike the one-shots above, the nightmare needs a SUSTAINED bed: a low, uneasy drone that rises as the dark
// gathers, darkens/brightens with the menace, swells on the strike, and RELEASES as the dream breaks. One
// persistent WebAudio graph (detuned low voices + a slow filter LFO + a breath of filtered noise), modulated over
// time. All synth, no files. Respects the global mute (via droneMuteGain, wired into setMuted above).

type Menace = "creeping" | "looming" | "ravenous";
interface Drone {
  menace: Menace;
  master: GainNode;
  lp: BiquadFilterNode;
  base: number;
  stop: () => void;
}
let drone: Drone | null = null;
let droneMuteGain: ((m: boolean) => void) | null = null;

/** Start the nightmare's drone for this menace (idempotent-ish: replaces any running drone). Rises in over ~2.5s. */
export function startDrone(menace: Menace) {
  const c = ac();
  if (!c) return;
  stopDrone();
  const now = c.currentTime;
  const root = menace === "ravenous" ? 65.41 : menace === "looming" ? 55.0 : 49.0; // C2 / A1 / G1 — lower = more dread
  const cutoff = menace === "ravenous" ? 620 : menace === "looming" ? 440 : 340;
  const base = menace === "ravenous" ? 0.11 : 0.09; // modest: a bed under the sfx, never a wall

  const master = c.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.connect(c.destination);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(cutoff, now);
  lp.Q.value = 3;
  lp.connect(master);

  // the drone's detuned voices: a root, a fifth, a shimmering octave, and a sub an octave down
  const voices: { f: number; type: OscillatorType; g: number }[] = [
    { f: root * 0.5, type: "sine", g: 0.5 },
    { f: root, type: "sine", g: 0.55 },
    { f: root * 1.5, type: "triangle", g: 0.22 },
    { f: root * 2.013, type: "sine", g: 0.12 }, // a touch sharp, so it beats slightly (uneasy)
  ];
  const oscs = voices.map((v) => {
    const o = c.createOscillator();
    o.type = v.type;
    o.frequency.setValueAtTime(v.f, now);
    const g = c.createGain();
    g.gain.setValueAtTime(v.g, now);
    o.connect(g).connect(lp);
    o.start(now);
    return o;
  });

  // a slow LFO on the cutoff: the dream breathes, uneasy (faster + wider for a ravenous menace)
  const lfo = c.createOscillator();
  lfo.type = "sine";
  lfo.frequency.setValueAtTime(menace === "ravenous" ? 0.22 : 0.11, now);
  const lfoGain = c.createGain();
  lfoGain.gain.setValueAtTime(menace === "ravenous" ? 200 : 90, now);
  lfo.connect(lfoGain).connect(lp.frequency);
  lfo.start(now);

  // a breath of dread-wind: looping filtered noise, very low under the drone
  const nlen = Math.floor(c.sampleRate * 2);
  const nbuf = c.createBuffer(1, nlen, c.sampleRate);
  const nd = nbuf.getChannelData(0);
  for (let i = 0; i < nlen; i++) nd[i] = Math.random() * 2 - 1;
  const nsrc = c.createBufferSource();
  nsrc.buffer = nbuf;
  nsrc.loop = true;
  const nf = c.createBiquadFilter();
  nf.type = "bandpass";
  nf.frequency.setValueAtTime(menace === "ravenous" ? 320 : 180, now);
  nf.Q.value = 0.6;
  const ng = c.createGain();
  ng.gain.setValueAtTime(0.03, now);
  nsrc.connect(nf).connect(ng).connect(master);
  nsrc.start(now);

  // rise in
  master.gain.exponentialRampToValueAtTime(base, now + 2.5);

  let muteG = muted ? 0 : 1;
  const applyMute = (m: boolean) => {
    const cc = ctx;
    if (!cc) return;
    muteG = m ? 0 : 1;
    master.gain.cancelScheduledValues(cc.currentTime);
    master.gain.setTargetAtTime(base * muteG * curIntensity, cc.currentTime, 0.2);
  };
  droneMuteGain = applyMute;

  let curIntensity = 0.6;
  drone = {
    menace,
    master,
    lp,
    base,
    stop: () => {
      const t = ctx?.currentTime ?? 0;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), t);
      master.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      for (const o of [...oscs, lfo]) {
        try {
          o.stop(t + 0.7);
        } catch {
          /* already stopped */
        }
      }
      try {
        nsrc.stop(t + 0.7);
      } catch {
        /* already stopped */
      }
    },
  };
  // expose intensity setter via closure state
  setDroneState = (intensity: number) => {
    curIntensity = Math.min(1.4, Math.max(0, intensity));
    const cc = ctx;
    if (!cc || !drone) return;
    const t = cc.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setTargetAtTime(base * muteG * (0.45 + 0.75 * curIntensity), t, 0.5);
    lp.frequency.cancelScheduledValues(t);
    lp.frequency.setTargetAtTime(cutoff * (0.7 + 0.9 * curIntensity), t, 0.5);
  };
}

let setDroneState: ((intensity: number) => void) | null = null;

/** How loud/bright the dread is right now (0 calm … ~1 looming, >1 striking). Ramps smoothly. */
export function setDrone(intensity: number) {
  setDroneState?.(intensity);
}

/** The dream breaks: a short bright swell, then the drone releases to silence. */
export function banishDrone() {
  const c = ctx;
  if (!c || !drone) return;
  const t = c.currentTime;
  const { master, lp, base } = drone;
  master.gain.cancelScheduledValues(t);
  master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), t);
  master.gain.linearRampToValueAtTime(base * 1.7, t + 0.12); // the swell as light floods
  master.gain.exponentialRampToValueAtTime(0.0001, t + 2.4); // then release
  lp.frequency.cancelScheduledValues(t);
  lp.frequency.linearRampToValueAtTime(2400, t + 0.5); // open up bright as it breaks
}

/** Stop + tear down the drone (leaving a dark phase, or unmount). */
export function stopDrone() {
  drone?.stop();
  drone = null;
  setDroneState = null;
  droneMuteGain = null;
}
