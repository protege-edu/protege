import { POSES, type GloamMood } from "@/components/gloam/poses";
import { rng } from "@/lib/ui/wobble";
import { Spring } from "./physics";

/**
 * Gloam's animation brain. Every frame it turns "what's going on" (mood, typing, talking, a eureka,
 * walking, being ignored) into numbers for every moving part. The renderer just draws those numbers,
 * so the same brain can drive any Gloam art, in any age style.
 *
 * Layers, from the bottom up:
 *   base:     standing, walking (hop-walk), sitting, sleeping
 *   emotion:  the mood's pose (from components/gloam/poses.ts), sprung into
 *   extras:   breathing, blinking, glancing around, talking, reacting to typing
 *   moments:  the eureka jump, mood-change hops, waking up with a start
 * Everything chases its target through a spring, so nothing ever snaps.
 */

export interface BrainInput {
  mood: GloamMood;
  /** goes up by one on every keystroke in the notebook */
  typingTick: number;
  /** goes up by one on every "I get it" */
  eurekaTick: number;
  /** goes up on every real step of understanding (smaller than a eureka); impactStrength 0..1 scales the perk-up */
  impactTick?: number;
  impactStrength?: number;
  /** how the step feels: crack = broke a wrong idea (a sharp recoil + draft-hit lantern), edge = firmer, nudge = the gentle perk */
  impactKind?: "crack" | "edge" | "nudge";
  /** goes up on a genuine on-topic try that moved no candle: a brief, gentle "hm, not quite" slump */
  missReactTick?: number;
  /** goes up on a care/safety turn: Gloam looks scared (sinks, brows up, eyes wide) — a held expression, shown even in calm */
  alarmTick?: number;
  /** Gloam's line is being typed out right now (mouth moves) */
  talking: boolean;
  /** 0..1 how much Gloam understands (more light = more confident posture) */
  light: number;
  /** -1..1 sideways walking speed (the adventure moves Gloam between checkpoints) */
  walk: number;
  /** where to look, -1..1 each way (e.g. toward the notebook's caret); null = wherever the mood says */
  lookAt: { x: number; y: number } | null;
  /** the student can type right now (boredom only counts when it's their turn) */
  waiting: boolean;
  /** play less (reduced motion): no hops, no boredom, gentler everything */
  calm: boolean;
  /** this student's Gloam level: higher levels unlock new tricks for when Gloam is bored */
  level?: number;
}

/**
 * Tricks Gloam learns as it levels up (from everything a student teaches it). When it's bored,
 * it shows them off, one at a time. Level 1 just looks around, fiddles, sits and sleeps.
 */
export const TRICKS = [
  { name: "spin", level: 2 },
  { name: "hum", level: 3 },
  { name: "firefly", level: 4 },
  { name: "pose", level: 5 },
  // higher levels keep adding character all year, so a Gloam taught for months has moves a new one never shows
  { name: "bow", level: 6 },
  { name: "gaze", level: 7 },
  { name: "flourish", level: 8 },
] as const;
export type TrickName = (typeof TRICKS)[number]["name"];
const TRICK_LEN = 4.2;

/** One frame of Gloam. Distances are in body heights; angles in radians. */
export interface Frame {
  x: number;
  y: number;
  squashX: number;
  squashY: number;
  tilt: number;
  armL: number;
  armR: number;
  footL: number;
  footR: number;
  lookX: number;
  lookY: number;
  lidL: number;
  lidR: number;
  pupil: number;
  browL: number;
  browR: number;
  browY: number;
  mouthOpen: number;
  mouthWidth: number;
  smile: number;
  mouthTilt: number;
  cheek: number;
  sit: number;
  sleep: number;
  /** 0..1: the inside-out glow of a eureka */
  glow: number;
  /** 0..1: a care/safety fright — the renderer dims the lantern (gold stays understanding; this is a distinct alarm) */
  alarm: number;
  /** a nudge for the lantern (the renderer adds it to the pendulum) */
  lanternKick: number;
  /** "z" bubbles while asleep */
  snoring: boolean;
  /** the trick being shown off right now (and how far through it, 0..1) */
  trick: TrickName | null;
  trickK: number;
  /** where Gloam's pet firefly is, as an angle around its head (the "firefly" trick) */
  fireflyAngle: number;
}

const D2R = Math.PI / 180;
// When Gloam gets bored (seconds of nobody typing on their turn)
export const BORED = { lookAround: 15, fiddle: 35, sit: 70, sleep: 120 };

export class GloamBrain {
  t = 0;
  private r = rng(91);
  private s: Record<string, Spring> = {};
  private blinkAt = 2;
  private blinkUntil = 0;
  private glanceAt = 1;
  private glance = { x: 0, y: 0 };
  private lastTyping = 0;
  private lastEureka = 0;
  private eurekaT = -99;
  private lastImpact = 0;
  private impactT = -99;
  private impactK = 0;
  private impactKind: "crack" | "edge" | "nudge" = "nudge";
  private lastMiss = 0;
  private missT = -99;
  private lastAlarm = 0;
  private alarmT = -99;
  private hopT = -99;
  private typedT = -99;
  private wakeT = -99;
  private idle = 0;
  private walkPhase = 0;
  private lastMood: GloamMood | null = null;
  private wasAsleep = false;
  private trickAt = 0;
  private trickIdx = -1;
  private forced: { name: TrickName; at: number } | null = null;

  private sp(name: string, x: number, stiffness = 120, damping = 14) {
    return (this.s[name] ??= new Spring(x, stiffness, damping));
  }

  update(dt: number, inp: BrainInput): Frame {
    dt = Math.min(dt, 1 / 20);
    this.t += dt;
    const t = this.t;
    const pose = POSES[inp.mood] ?? POSES.curious;
    let lanternKick = 0;

    // ---- events ----
    if (inp.typingTick !== this.lastTyping) {
      this.lastTyping = inp.typingTick;
      this.typedT = t;
      if (this.idle > BORED.sit) this.wakeT = t;
      this.idle = 0;
    }
    if (inp.eurekaTick !== this.lastEureka) {
      if (this.lastEureka !== 0 || inp.eurekaTick > 0) this.eurekaT = t;
      this.lastEureka = inp.eurekaTick;
      lanternKick += 4;
    }
    if (inp.impactTick !== undefined && inp.impactTick !== this.lastImpact) {
      this.lastImpact = inp.impactTick;
      if (inp.impactTick > 0) {
        this.impactT = t;
        this.impactK = inp.impactStrength ?? 0.5;
        this.impactKind = inp.impactKind ?? "nudge";
        // a crack hits the lantern like a draft; a nudge/edge gives the usual encouraging kick
        lanternKick += (this.impactKind === "crack" ? 2.6 : 2) * this.impactK;
      }
    }
    if (inp.missReactTick !== undefined && inp.missReactTick !== this.lastMiss) {
      this.lastMiss = inp.missReactTick;
      if (inp.missReactTick > 0) this.missT = t;
    }
    if (inp.alarmTick !== undefined && inp.alarmTick !== this.lastAlarm) {
      this.lastAlarm = inp.alarmTick;
      if (inp.alarmTick > 0) this.alarmT = t;
    }
    if (this.lastMood !== null && inp.mood !== this.lastMood && (inp.mood === "excited" || inp.mood === "proud" || inp.mood === "eureka")) this.hopT = t;
    this.lastMood = inp.mood;
    this.idle = inp.waiting && !inp.calm ? this.idle + dt : 0;

    // ---- the boredom ladder ----
    const bored = this.idle;
    const asleep = inp.mood === "asleep" || bored > BORED.sleep;
    const sitting = asleep || bored > BORED.sit;
    // a trick to show off (once Gloam has learned some), every so often while it waits
    const known = TRICKS.filter((tk) => (inp.level ?? 1) >= tk.level);
    let trick: TrickName | null = null;
    let trickK = 0;
    if (!inp.calm && !sitting && bored > BORED.lookAround + 3 && known.length) {
      if (this.trickAt === 0 || t > this.trickAt + TRICK_LEN + 9) {
        this.trickAt = t;
        this.trickIdx = (this.trickIdx + 1) % known.length;
      }
      const k = (t - this.trickAt) / TRICK_LEN;
      if (k < 1) {
        trick = known[this.trickIdx % known.length].name;
        trickK = k;
      }
    } else this.trickAt = 0;
    // the lab / test mode can ask for a trick right now
    if (this.forced && !inp.calm) {
      const k = (t - this.forced.at) / TRICK_LEN;
      if (k < 1) {
        trick = this.forced.name;
        trickK = k;
      } else this.forced = null;
    }
    const fiddling = !trick && !sitting && bored > BORED.fiddle && Math.sin(t * 0.9) > -0.2;
    if (this.wasAsleep && !asleep) {
      this.wakeT = t;
      lanternKick += 3;
    }
    this.wasAsleep = asleep;

    // ---- blinking (sometimes twice) ----
    if (t > this.blinkAt) {
      this.blinkUntil = t + 0.11;
      const twice = this.r() < 0.22;
      this.blinkAt = t + (twice ? 0.24 : 1.8 + this.r() * 4);
    }
    const blink = t < this.blinkUntil ? 1 : 0;

    // ---- glancing around ----
    if (t > this.glanceAt) {
      const wide = bored > BORED.lookAround ? 1 : 0.35;
      this.glance = { x: (this.r() * 2 - 1) * wide, y: (this.r() * 2 - 1) * 0.4 * wide };
      this.glanceAt = t + (bored > BORED.lookAround ? 0.9 + this.r() * 1.4 : 1.4 + this.r() * 2.6);
    }

    // ---- moments (0..1 envelopes) ----
    const since = (x: number) => t - x;
    const env = (x: number, len: number) => (since(x) >= 0 && since(x) < len ? since(x) / len : -1);
    const eu = env(this.eurekaT, 2.4);
    const imp = env(this.impactT, 0.6);
    const miss = env(this.missT, 0.9);
    const alarmRaw = env(this.alarmT, 2.4);
    // a care/safety moment: swell in, hold, ease out — a held fright, not a flash
    const alarm = alarmRaw < 0 ? 0 : alarmRaw < 0.15 ? alarmRaw / 0.15 : alarmRaw > 0.85 ? (1 - alarmRaw) / 0.15 : 1;
    const hop = env(this.hopT, 0.55);
    const wake = env(this.wakeT, 0.7);
    const typed = Math.exp(-since(this.typedT) * 2.2); // fades after each keystroke

    // ---- walking: a little hop-walk ----
    const walking = Math.abs(inp.walk) > 0.02;
    this.walkPhase += dt * (walking ? 9 : 0);
    const stepUp = walking ? Math.abs(Math.sin(this.walkPhase)) : 0;

    // ---- targets ----
    const conf = 0.7 + inp.light * 0.3;
    let y = 0;
    let squashY = 1;
    let squashX = 1;
    let tilt = pose.tilt * D2R;
    let armL = pose.armL * D2R;
    let armR = pose.armR * D2R;
    let lidL = Math.max(pose.lidL, blink);
    let lidR = Math.max(pose.lidR, blink);
    let lookX = pose.gazeX / 6 + this.glance.x * 0.5;
    let lookY = pose.gazeY / 6 + this.glance.y * 0.5;
    let pupil = pose.pupil;
    let browY = pose.browY / 8;
    let mouthOpen = Math.max(0, (pose.mouth.bot - 4) / 14);
    let mouthWidth = pose.mouth.w / 12;
    let smile = -(pose.mouth.l + pose.mouth.r) / 10;
    let glow = 0;
    let footL = 0;
    let footR = 0;

    // reacting to the student typing: lean in, watch the words
    if (typed > 0.05 && !asleep) {
      tilt += 0.06 * typed;
      squashY -= 0.02 * typed;
      lookY = lookY * (1 - typed) + 0.7 * typed;
      pupil += 0.1 * typed;
    }
    if (inp.lookAt && !asleep) {
      lookX = inp.lookAt.x;
      lookY = inp.lookAt.y;
    }

    // talking: the mouth moves with the words (two rhythms, so it never looks like a metronome)
    if (inp.talking && !asleep) {
      const flap = 0.5 + 0.5 * Math.sin(t * 17) * Math.sin(t * 7.3 + 1);
      mouthOpen = Math.max(mouthOpen, 0.15 + flap * 0.55);
      browY -= 0.08 * flap;
    }

    // fiddling with the lantern while waiting (it hangs on Gloam's left)
    if (fiddling) {
      armL = 135 * D2R + Math.sin(t * 3) * 0.15;
      lookX = -0.65;
      lookY = -0.85;
      if (Math.sin(t * 3) > 0.97) lanternKick += 0.6;
    }

    // ---- showing off a trick ----
    const env2 = Math.sin(Math.min(1, trickK * 1.15) * Math.PI); // eases in and out
    if (trick === "spin") {
      // twirls the lantern round and round on its stalk
      armL = (110 + 40 * env2) * D2R + Math.sin(t * 9) * 0.25;
      lookX = -0.7;
      lookY = -0.9;
      if (Math.sin(t * 9) > 0.92) lanternKick += 2.4 * env2;
      smile = 0.5;
    } else if (trick === "hum") {
      // eyes half shut, swaying, humming (little notes float up)
      lidL = lidR = 0.55;
      mouthOpen = 0.12 + 0.12 * (0.5 + 0.5 * Math.sin(t * 6));
      tilt += Math.sin(t * 2.2) * 0.09 * env2;
      smile = 0.35;
    } else if (trick === "firefly") {
      // a firefly circles its head; its eyes follow it round
      const a = t * 2.4;
      lookX = Math.cos(a);
      lookY = Math.sin(a) * 0.7 - 0.2;
      pupil = 1.2;
      smile = 0.6;
    } else if (trick === "pose") {
      // the big finish: arms up, tall, very pleased with itself
      armL = armR = (40 + 120 * env2) * D2R;
      squashY += 0.06 * env2;
      squashX -= 0.04 * env2;
      smile = 1;
      mouthOpen = 0.35 * env2;
      lidL = lidR = 0.2;
      if (trickK < 0.04) lanternKick += 1.2;
    } else if (trick === "bow") {
      // a gracious little bow — tips forward, one arm sweeps out, head dips, then rises (grown-up poise)
      tilt += 0.5 * env2;
      y += 0.06 * env2;
      squashY -= 0.04 * env2;
      armL = (20 + 95 * env2) * D2R;
      armR = 14 * D2R;
      lookY = 0.4 * env2;
      smile = 0.5;
    } else if (trick === "gaze") {
      // gazes up at the night, serene — a Gloam that's grown calm and sure of itself
      lookX = Math.sin(t * 0.5) * 0.3;
      lookY = -0.85;
      lidL = lidR = 0.15;
      tilt += Math.sin(t * 1.3) * 0.04 * env2;
      armL = armR = 16 * D2R;
      smile = 0.3;
    } else if (trick === "flourish") {
      // a big two-arm flourish, chest out, beaming — showy, confident, fully grown
      armL = armR = (30 + 110 * env2) * D2R;
      squashY += 0.05 * env2;
      squashX -= 0.03 * env2;
      tilt = Math.sin(t * 6) * 0.06 * env2;
      smile = 1;
      mouthOpen = 0.25 * env2;
      if (trickK < 0.05) lanternKick += 1.8;
    }

    // sitting and sleeping
    const sit = sitting ? 1 : 0;
    const sleep = asleep ? 1 : 0;
    if (sitting) {
      y += 0.05;
      squashY -= 0.06;
      squashX += 0.05;
      armL = 18 * D2R;
      armR = 18 * D2R;
      if (!fiddling) armL = 18 * D2R;
    }
    if (asleep) {
      lidL = lidR = 1;
      lookY = 0.4;
      browY = 0.15;
      mouthOpen = 0.12 + 0.08 * Math.sin(t * 1.3);
      tilt = Math.sin(t * 0.5) * 0.05 - 0.05;
      smile = 0.1;
    }

    // breathing (slower and deeper asleep)
    const breath = Math.sin(t * Math.PI * 2 * (asleep ? 0.18 : 0.27));
    squashY += breath * (asleep ? 0.03 : 0.013) * (inp.calm ? 0.5 : 1);
    squashX -= breath * (asleep ? 0.02 : 0.008) * (inp.calm ? 0.5 : 1);

    // standing taller as Gloam understands more
    squashY *= 0.985 + conf * 0.02;

    if (!inp.calm) {
      // a little hop when a mood lands (excited, proud)
      if (hop >= 0) {
        const k = Math.sin(hop * Math.PI);
        y -= 0.1 * k;
        squashY += hop < 0.15 ? -0.08 : 0.06 * k;
        squashX += hop < 0.15 ? 0.06 : -0.04 * k;
        if (hop < 0.05) lanternKick += 1.5;
      }
      // a real step of understanding landed: Gloam reacts, scaled to how much it moved. KIND matters:
      //  - crack (you broke its confidently-wrong idea): a sharp startled RECOIL — jolts back, eyes wide
      //  - edge (one push from lit): a firmer version of the happy perk-up
      //  - nudge (a plain rise): the gentle perk-up
      if (imp >= 0) {
        const k = Math.sin(imp * Math.PI) * this.impactK;
        if (this.impactKind === "crack") {
          const j = imp < 0.22 ? imp / 0.22 : 1 - (imp - 0.22) / 0.78; // quick jolt in, then settle
          tilt -= 0.14 * j * this.impactK;
          y += 0.05 * j * this.impactK;
          squashY -= 0.05 * j * this.impactK;
          squashX += 0.07 * j * this.impactK;
          browY -= 0.5 * j;
          pupil += 0.5 * j;
          lidL = Math.min(lidL, 1 - 0.7 * j);
          lidR = Math.min(lidR, 1 - 0.7 * j);
        } else {
          const m = this.impactKind === "edge" ? 1.25 : 1;
          y -= 0.12 * k * m;
          squashY += imp < 0.18 ? -0.06 * this.impactK * m : 0.05 * k * m;
          squashX += imp < 0.18 ? 0.05 * this.impactK * m : -0.035 * k * m;
          browY -= 0.45 * k * m;
          pupil += 0.3 * k * m;
          lidL = Math.min(lidL, 1 - 0.4 * k);
          lidR = Math.min(lidR, 1 - 0.4 * k);
          smile = Math.max(smile, 0.45 * k * m);
        }
      }
      // a real try that didn't land: a brief, gentle slump — "hm, not quite", never a sad or mean face, never
      // shaming. Shoulders drop, a small sink, eyes ease off to the side. No bounce, no shake.
      if (miss >= 0) {
        const k = Math.sin(miss * Math.PI) * 0.6;
        y += 0.03 * k;
        squashY -= 0.04 * k;
        squashX += 0.03 * k;
        tilt += 0.05 * k;
        browY += 0.18 * k;
        lookX = lookX * (1 - k) - 0.3 * k;
        lookY = lookY * (1 - k) + 0.12 * k;
        smile -= 0.25 * k;
      }
      // waking up with a start
      if (wake >= 0) {
        const k = Math.sin(wake * Math.PI);
        y -= 0.12 * k;
        lidL = lidR = 0;
        pupil = 0.75;
        browY = -0.6 * k;
        armL = armR = 120 * D2R * k;
      }
      // hop-walk: up on each step, squash on landing, arms swinging, feet taking turns
      if (walking) {
        y -= 0.05 * stepUp;
        squashY += (stepUp - 0.5) * 0.05;
        squashX -= (stepUp - 0.5) * 0.035;
        tilt += inp.walk * 0.1;
        armL += Math.sin(this.walkPhase) * 0.5;
        armR -= Math.sin(this.walkPhase) * 0.5;
        footL = Math.max(0, Math.sin(this.walkPhase));
        footR = Math.max(0, -Math.sin(this.walkPhase));
        lookX = Math.sign(inp.walk) * 0.6;
      }
      // EUREKA: crouch... freeze... LAUNCH, arms up, eyes huge, lit from inside
      if (eu >= 0) {
        if (eu < 0.12) {
          const k = eu / 0.12;
          squashY -= 0.16 * k;
          squashX += 0.12 * k;
          lidL = lidR = 0;
          pupil = 0.7;
        } else if (eu < 0.45) {
          const k = Math.sin(((eu - 0.12) / 0.33) * Math.PI);
          y -= 0.32 * k;
          squashY += 0.14 * k;
          squashX -= 0.1 * k;
          armL = armR = 150 * D2R;
          lidL = lidR = 0;
          pupil = 1.35;
          mouthOpen = 1;
          mouthWidth = 1.3;
          smile = 1;
          browY = -0.8;
        } else {
          const k = 1 - (eu - 0.45) / 0.55;
          armL = armR = (40 + 100 * k) * D2R;
          mouthOpen = Math.max(mouthOpen, 0.6 * k);
          smile = Math.max(smile, 0.8 * k);
          pupil = 1 + 0.3 * k;
        }
        glow = eu < 0.12 ? 0 : Math.min(1, (1 - eu) * 1.8);
      }
    }

    // a care/safety moment: Gloam looks scared — sinks and pulls in small, brows up, eyes wide with tight pupils,
    // looks down, the smile gone. Applied in calm too (a held expression, not flashing motion), so the safety
    // signal always lands. The lantern DIMS (GloamActor) rather than recolours: gold stays understanding-only.
    if (alarm > 0) {
      const k = alarm;
      y += 0.03 * k;
      squashY -= 0.08 * k;
      squashX += 0.03 * k;
      browY += 0.5 * k;
      lidL *= 1 - 0.8 * k;
      lidR *= 1 - 0.8 * k;
      pupil = Math.min(pupil, 0.55) * (1 - k) + 0.5 * k;
      lookY = lookY * (1 - k) + 0.45 * k;
      smile = smile * (1 - k) - 0.35 * k;
      tilt -= 0.05 * k;
      armL = armL * (1 - k) + 10 * D2R * k;
      armR = armR * (1 - k) + 10 * D2R * k;
      mouthOpen = Math.max(mouthOpen, 0.12 * k);
    }

    // ---- spring everything toward its target ----
    const f = (name: string, target: number, k = 120, d = 14) => this.sp(name, target, k, d).step(target, dt);
    const soft = inp.calm ? 0.5 : 1;
    return {
      x: 0,
      y: f("y", y, 260 * soft, 18),
      squashX: f("sx", squashX, 300, 14),
      squashY: f("sy", squashY, 300, 14),
      tilt: f("tilt", tilt, 90, 11),
      armL: f("armL", armL, 140, 12),
      armR: f("armR", armR, 140, 12),
      footL: f("footL", footL, 300, 20),
      footR: f("footR", footR, 300, 20),
      lookX: f("lookX", Math.max(-1, Math.min(1, lookX)), 220, 22),
      lookY: f("lookY", Math.max(-1, Math.min(1, lookY)), 220, 22),
      // eyelids are fast (blinks), so they barely spring
      lidL: f("lidL", lidL, 900, 60),
      lidR: f("lidR", lidR, 900, 60),
      pupil: f("pupil", pupil, 160, 16),
      browL: f("browL", pose.browL * D2R, 180, 16),
      browR: f("browR", pose.browR * D2R, 180, 16),
      browY: f("browY", browY, 180, 16),
      mouthOpen: f("mo", mouthOpen, 400, 26),
      mouthWidth: f("mw", mouthWidth, 200, 18),
      smile: f("smile", smile, 160, 16),
      mouthTilt: f("mt", (pose.mouth.l - pose.mouth.r) / 20, 160, 16),
      cheek: f("cheek", pose.cheek + glow * 0.4, 60, 12),
      sit: f("sit", sit, 40, 12),
      sleep: f("sleep", sleep, 30, 10),
      glow: f("glow", glow, 80, 14),
      alarm: f("alarm", alarm, 120, 16),
      lanternKick: inp.calm ? 0 : lanternKick,
      snoring: asleep,
      trick,
      trickK,
      fireflyAngle: t * 2.4,
    };
  }

  /** For the lab page and test mode: show off a trick right now */
  showTrick(name: TrickName) {
    this.forced = { name, at: this.t };
  }

  /** For tests and the lab page: pretend nobody typed for this long */
  setIdle(seconds: number) {
    this.idle = seconds;
  }
}
