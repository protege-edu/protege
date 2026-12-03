// THE CLOCK (spec §1). The master timeline is the AudioContext clock (audioCtx.currentTime). rAF only
// draws; it never advances the song. Two clocks are anchored ONCE on play start so we can map a raw input
// event (performance.now()/event.timeStamp epoch) onto the audio timeline — latency- and offset-compensated.
//
// Everything downstream (scheduler, judge, visual note Y) reads nowAudioMs() off this one source, so audio,
// visuals and judgment can never drift apart.

export interface Clock {
  ctx: AudioContext;
  // anchors, set on anchor()
  anchorPerfMs: number;
  anchorAudioMs: number;
  outputLatencyMs: number;
  anchored: boolean;
  // when the song's beat 0 lands, in ctx seconds (set by the scheduler at start)
  songStartCtxTime: number;
  // frozen state for tab-background safety
  frozen: boolean;
}

export function makeClock(ctx: AudioContext): Clock {
  return {
    ctx,
    anchorPerfMs: 0,
    anchorAudioMs: 0,
    outputLatencyMs: 0,
    anchored: false,
    songStartCtxTime: 0,
    frozen: false,
  };
}

/** Anchor the two clocks together. Call once, right after ctx.resume() on the first user gesture. */
export function anchor(c: Clock) {
  c.anchorPerfMs = performance.now();
  c.anchorAudioMs = c.ctx.currentTime * 1000;
  const lat = (c.ctx as AudioContext & { outputLatency?: number }).outputLatency;
  c.outputLatencyMs = ((lat ?? c.ctx.baseLatency ?? 0) || 0) * 1000;
  c.anchored = true;
}

/** Current position on the audio timeline, in ms. The one truth every frame reads. */
export function nowAudioMs(c: Clock): number {
  return c.ctx.currentTime * 1000;
}

/**
 * Convert a raw input event time (event.timeStamp, same epoch as performance.now() for kbd/pointer/touch
 * in Chromium) onto the audio timeline, latency- AND user-offset-compensated. The ONE helper every
 * keydown/pointerdown/touchstart uses (spec §1.2).
 */
export function inputToAudioMs(c: Clock, eventMs: number, userOffsetMs: number): number {
  // event.timeStamp can be 0 or stale in some paths; fall back to now.
  const em = eventMs && Number.isFinite(eventMs) ? eventMs : performance.now();
  return em - c.anchorPerfMs + c.anchorAudioMs + c.outputLatencyMs + userOffsetMs;
}

/** audio-timeline ms for a given beat, given the scheduled song start. */
export function noteAudioMs(c: Clock, beat: number, secPerBeat: number): number {
  return (c.songStartCtxTime + beat * secPerBeat) * 1000;
}
