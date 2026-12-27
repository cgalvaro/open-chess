/**
 * The board sounds, synthesised from scratch: no recordings, so there is
 * nothing to license. They are the short, dry tock of online chess: a light
 * hard piece on a hollow board, heard from close by. A crisp contact of a
 * couple of milliseconds wakes a crowd of unrelated resonances, and all
 * of it is over in some fifty. Pure and deterministic, so it can be tested without an
 * audio device.
 */

export type SoundName =
  | "move"
  | "capture"
  | "castle"
  | "check"
  | "promotion"
  | "illegalMove"
  | "gameEnd";

/** Takes of the same sound: a real piece never lands twice the same way. */
export const SOUND_TAKES = 4;

/** Length in seconds of each sound. */
const DURATION: Record<SoundName, number> = {
  move: 0.12,
  capture: 0.15,
  castle: 0.24,
  check: 0.34,
  promotion: 0.6,
  illegalMove: 0.22,
  gameEnd: 1,
};

/** Small linear congruential generator in [-1, 1): same noise every time. */
const noiseSource = (seed: number): (() => number) => {
  let state = (0x2f6e2b1 + Math.imul(seed, 0x9e3779b1)) >>> 0;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x80000000 - 1;
  };
  next();
  return next;
};

/** Two one-pole low-pass filters in a row: cutoff in Hz, 12 dB per octave. */
const lowPass = (cutoff: number, rate: number) => {
  const a = 1 - Math.exp((-2 * Math.PI * cutoff) / rate);
  let y = 0;
  let z = 0;
  return (x: number) => {
    y += a * (x - y);
    return (z += a * (y - z));
  };
};

/** Resonances of the board under a piece. Few of them ring like a bell; a
 * crowd of unrelated ones, each gone at once, is what the ear calls wood. */
const MODES = 34;
const LOWEST = 220;
const HIGHEST = 5200;

/** How strongly the board answers at a pitch: a hump around 620 Hz. */
const response = (freq: number): number => {
  const octaves = Math.log2(freq / 620);
  return Math.exp(-(octaves ** 2) / (octaves < 0 ? 0.9 : 3.4));
};

interface Contact {
  /** When it lands, in seconds. */
  at: number;
  level: number;
  /** 1 is a middling piece; lower is heavier. */
  pitch: number;
  /** Cutoff of the contact itself in Hz: higher is harder and crisper. */
  snap: number;
}

/** Adds one piece landing on the board to `out`. */
const land = (
  out: Float32Array,
  rate: number,
  { at, level, pitch, snap }: Contact,
  random: () => number
) => {
  const start = Math.round(at * rate);
  const filter = lowPass(snap, rate);
  const modes = Array.from({ length: MODES }, (_, i) => {
    // Evenly spread by ear, then jittered so no two are in tune.
    const place = (i + 0.5 + 0.45 * random()) / MODES;
    const freq = LOWEST * (HIGHEST / LOWEST) ** place * pitch;
    return {
      w: 2 * Math.PI * freq,
      phase: Math.PI * random(),
      gain: response(freq / pitch) * (0.75 + 0.25 * random()),
      // Wood swallows the high end first.
      decay: 0.013 * (620 / freq) ** 0.6,
      hard: 1 / (1 + (freq / snap) ** 2),
    };
  });
  for (let i = start; i < out.length; i++) {
    const t = (i - start) / rate;
    // Fast enough to be crisp, not so fast that it clicks.
    const press = 1 - Math.exp(-t / 0.0005);
    let v = filter(random()) * Math.exp(-t / 0.0022) * 2.2;
    for (const m of modes) {
      v +=
        Math.sin(m.w * t + m.phase) * m.gain * m.hard * Math.exp(-t / m.decay);
    }
    out[i] += v * press * level;
  }
};

/** Adds one note of a soft wooden bar, for the few moments that sing. */
const bar = (
  out: Float32Array,
  rate: number,
  at: number,
  freq: number,
  level: number,
  decay: number
) => {
  const start = Math.round(at * rate);
  for (let i = start; i < out.length; i++) {
    const t = (i - start) / rate;
    const press = 1 - Math.exp(-t / 0.004);
    out[i] +=
      level *
      press *
      (Math.sin(2 * Math.PI * freq * t) * Math.exp(-t / decay) +
        // A bar's second mode is two octaves up and dies first.
        0.16 *
          Math.sin(2 * Math.PI * freq * 3.98 * t) *
          Math.exp(-t / (decay * 0.18)));
  }
};

/** One faint reflection off the table; anything more would blur the tock. */
const onTable = (dry: Float32Array, rate: number): Float32Array => {
  const out = Float32Array.from(dry);
  const taps = [[0.007, 0.1]] as const;
  for (const [delay, gain] of taps) {
    const d = Math.round(delay * rate);
    const filter = lowPass(2200, rate);
    for (let i = d; i < out.length; i++) out[i] += filter(dry[i - d]) * gain;
  }
  return out;
};

const finish = (
  data: Float32Array,
  rate: number,
  peak: number
): Float32Array => {
  let max = 0;
  for (const v of data) max = Math.max(max, Math.abs(v));
  const gain = max > 0 ? peak / max : 1;
  // The last 20 ms fade to silence, so no sound ends on a click.
  const fade = Math.min(data.length, Math.round(0.02 * rate));
  const from = data.length - fade;
  for (let i = 0; i < data.length; i++) {
    data[i] *= gain * (i < from ? 1 : (data.length - 1 - i) / fade);
  }
  return data;
};

/**
 * Mono samples in [-1, 1] for the named sound at the given sample rate.
 * `take` picks one of the SOUND_TAKES slightly different performances.
 */
export const renderSound = (
  name: SoundName,
  rate: number,
  take = 0
): Float32Array => {
  const out = new Float32Array(Math.round(DURATION[name] * rate));
  const random = noiseSource(take + 1);
  // Takes differ by a hair, as different squares do.
  const tune = 1 + 0.015 * random();
  const put = (at: number, level: number, pitch = 1, snap = 3200) =>
    land(out, rate, { at, level, pitch: pitch * tune, snap }, random);

  switch (name) {
    case "move":
      put(0, 1);
      break;
    case "capture":
      // One piece clacks against the other and takes its square at once.
      put(0, 0.75, 1.4, 5200);
      put(0.026 + 0.001 * random(), 1, 1.05, 4000);
      break;
    case "castle":
      put(0, 0.9);
      put(0.1 + 0.002 * random(), 1, 1.06);
      break;
    case "check":
      put(0, 1, 1.08, 3600);
      bar(out, rate, 0.012, 740, 0.4, 0.07);
      break;
    case "promotion":
      put(0, 0.9);
      bar(out, rate, 0.05, 587.3, 0.45, 0.09);
      bar(out, rate, 0.14, 880, 0.45, 0.12);
      break;
    case "illegalMove":
      // Two low, muted taps: nothing moved.
      put(0, 0.8, 0.62, 800);
      put(0.085, 0.8, 0.62, 800);
      break;
    case "gameEnd":
      bar(out, rate, 0, 440, 0.8, 0.16);
      bar(out, rate, 0.12, 659.3, 0.8, 0.28);
      break;
  }
  const peak = name === "illegalMove" ? 0.55 : name === "gameEnd" ? 0.6 : 0.85;
  return finish(onTable(out, rate), rate, peak);
};
