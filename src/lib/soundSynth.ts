/**
 * The three board sounds, synthesised from scratch: no recordings, so there
 * is nothing to license. Pure and deterministic (a seeded noise source), so
 * it can be tested without an audio device.
 */

export type SoundName = "move" | "capture" | "illegalMove" | "gameEnd";

/** Length in seconds of each sound. */
const DURATION: Record<SoundName, number> = {
  move: 0.09,
  capture: 0.14,
  illegalMove: 0.2,
  gameEnd: 0.28,
};

/** Small linear congruential generator in [-1, 1): same noise every time. */
const noiseSource = (): (() => number) => {
  let state = 0x2f6e2b1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x80000000 - 1;
  };
};

/** One-pole low-pass filter: cutoff in Hz. */
const lowPass = (cutoff: number, rate: number) => {
  const a = 1 - Math.exp((-2 * Math.PI * cutoff) / rate);
  let y = 0;
  return (x: number) => (y += a * (x - y));
};

const normalise = (data: Float32Array, peak: number): Float32Array => {
  let max = 0;
  for (const v of data) max = Math.max(max, Math.abs(v));
  if (max > 0)
    for (let i = 0; i < data.length; i++) data[i] = (data[i] / max) * peak;
  return data;
};

/** A piece set down on wood: a low thump plus a short filtered click. */
const tap = (rate: number, heavy: boolean): Float32Array => {
  const length = Math.round(DURATION[heavy ? "capture" : "move"] * rate);
  const out = new Float32Array(length);
  const noise = noiseSource();
  const filter = lowPass(heavy ? 3200 : 2400, rate);
  const body = heavy ? 150 : 190;
  const bodyDecay = heavy ? 32 : 48;
  const clickDecay = heavy ? 260 : 420;
  for (let i = 0; i < length; i++) {
    const t = i / rate;
    const thump = Math.sin(2 * Math.PI * body * (1 - 0.25 * t * 10) * t);
    const click = filter(noise());
    out[i] =
      thump * Math.exp(-bodyDecay * t) * 0.8 +
      click * Math.exp(-clickDecay * t) * (heavy ? 1.1 : 0.7);
  }
  // A 2 ms fade-in avoids a click at the first sample.
  const fade = Math.round(0.002 * rate);
  for (let i = 0; i < fade && i < length; i++) out[i] *= i / fade;
  return normalise(out, 0.9);
};

/** Two soft, falling low notes: clearly "no", never harsh. */
const refusal = (rate: number): Float32Array => {
  const length = Math.round(DURATION.illegalMove * rate);
  const out = new Float32Array(length);
  const notes = [
    { start: 0, freq: 233 },
    { start: 0.09, freq: 175 },
  ];
  for (let i = 0; i < length; i++) {
    const t = i / rate;
    let v = 0;
    for (const n of notes) {
      const local = t - n.start;
      if (local < 0) continue;
      const envelope = Math.min(1, local / 0.006) * Math.exp(-14 * local);
      // Fundamental plus an odd harmonic: a rounded square-ish tone.
      v +=
        (Math.sin(2 * Math.PI * n.freq * local) +
          Math.sin(2 * Math.PI * n.freq * 3 * local) / 3) *
        envelope;
    }
    out[i] = v;
  }
  return normalise(out, 0.8);
};

/** Two soft notes, a fourth apart, the second longer: "the game is over". */
const ending = (rate: number): Float32Array => {
  const length = Math.round(DURATION.gameEnd * rate);
  const out = new Float32Array(length);
  const notes = [
    { start: 0, freq: 392 },
    { start: 0.1, freq: 294 },
  ];
  for (let i = 0; i < length; i++) {
    const t = i / rate;
    let v = 0;
    for (const n of notes) {
      const local = t - n.start;
      if (local < 0) continue;
      v +=
        Math.sin(2 * Math.PI * n.freq * local) *
        Math.min(1, local / 0.008) *
        Math.exp(-11 * local);
    }
    out[i] = v;
  }
  return normalise(out, 0.8);
};

/** Last 8 ms fade to silence, so no sound ends on a click. */
const fadeOut = (data: Float32Array, rate: number): Float32Array => {
  const fade = Math.min(data.length, Math.round(0.008 * rate));
  for (let i = 0; i < fade; i++) data[data.length - 1 - i] *= i / fade;
  return data;
};

/** Mono samples in [-1, 1] for the named sound at the given sample rate. */
export const renderSound = (name: SoundName, rate: number): Float32Array => {
  switch (name) {
    case "move":
      return fadeOut(tap(rate, false), rate);
    case "capture":
      return fadeOut(tap(rate, true), rate);
    case "illegalMove":
      return fadeOut(refusal(rate), rate);
    case "gameEnd":
      return fadeOut(ending(rate), rate);
  }
};
