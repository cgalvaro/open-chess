/**
 * The board sounds, synthesised from scratch: no recordings, so there is
 * nothing to license. Each is built from the same physical idea, a weighted
 * boxwood piece with a felt base set down on a wooden board: a short dull
 * contact that sets the board ringing in a few low modes, which die away in
 * some hundredths of a second. Pure and deterministic, so it can be tested
 * without an audio device.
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
  move: 0.24,
  capture: 0.32,
  castle: 0.4,
  check: 0.7,
  promotion: 0.95,
  illegalMove: 0.3,
  gameEnd: 1.6,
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

/** The modes of the board under a piece: pitch in Hz, level, and decay in s. */
const BOARD_MODES = [
  [164, 0.55, 0.05],
  [251, 1, 0.042],
  [398, 0.62, 0.03],
  [611, 0.34, 0.02],
  [934, 0.15, 0.012],
  [1420, 0.06, 0.007],
] as const;

interface Contact {
  /** When it lands, in seconds. */
  at: number;
  level: number;
  /** 1 is a middling piece; lower is heavier. */
  pitch: number;
  /** Cutoff of the contact itself in Hz: the felt under the piece. */
  felt: number;
}

/** Adds one piece landing on the board to `out`. */
const land = (
  out: Float32Array,
  rate: number,
  { at, level, pitch, felt }: Contact,
  random: () => number
) => {
  const start = Math.round(at * rate);
  const filter = lowPass(felt, rate);
  // Each landing excites the modes a little differently.
  const modes = BOARD_MODES.map(([freq, gain, decay]) => ({
    w: 2 * Math.PI * freq * pitch * (1 + 0.012 * random()),
    gain: gain * (1 + 0.18 * random()),
    decay,
  }));
  for (let i = start; i < out.length; i++) {
    const t = (i - start) / rate;
    // The felt gives way over about 2 ms: no hard edge at the front.
    const press = 1 - Math.exp(-t / 0.0011);
    let v = filter(random()) * Math.exp(-t / 0.004) * 1.5;
    for (const m of modes) {
      v += Math.sin(m.w * t) * m.gain * Math.exp(-t / m.decay);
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

/** A few early reflections of a quiet room, darker than the sound itself. */
const inRoom = (dry: Float32Array, rate: number): Float32Array => {
  const out = Float32Array.from(dry);
  const taps = [
    [0.013, 0.16],
    [0.021, 0.11],
    [0.034, 0.075],
    [0.047, 0.05],
  ] as const;
  for (const [delay, gain] of taps) {
    const d = Math.round(delay * rate);
    const filter = lowPass(1300, rate);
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
  // The last 30 ms fade to silence, so no sound ends on a click.
  const fade = Math.min(data.length, Math.round(0.03 * rate));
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
  // Takes differ by a few per cent in pitch, as different squares do.
  const tune = 1 + 0.035 * random();
  const put = (at: number, level: number, pitch = 1, felt = 1500) =>
    land(out, rate, { at, level, pitch: pitch * tune, felt }, random);

  switch (name) {
    case "move":
      put(0, 1);
      // The base settles flat.
      put(0.021 + 0.003 * random(), 0.16, 1.12, 1100);
      break;
    case "capture":
      // One piece knocks the other, then takes its square.
      put(0, 0.5, 1.45, 2100);
      put(0.062 + 0.004 * random(), 1, 0.9, 1600);
      break;
    case "castle":
      put(0, 0.9, 0.92);
      put(0.135 + 0.006 * random(), 0.75, 1.1);
      break;
    case "check":
      put(0, 1);
      bar(out, rate, 0.03, 440, 0.34, 0.17);
      break;
    case "promotion":
      put(0, 0.9, 0.92);
      bar(out, rate, 0.07, 329.6, 0.36, 0.2);
      bar(out, rate, 0.18, 440, 0.36, 0.24);
      break;
    case "illegalMove":
      // A piece set back where it was: two dull, low touches.
      put(0, 0.8, 0.72, 520);
      put(0.1, 0.55, 0.64, 420);
      break;
    case "gameEnd":
      bar(out, rate, 0, 220, 0.8, 0.4);
      bar(out, rate, 0.15, 277.2, 0.7, 0.42);
      bar(out, rate, 0.3, 329.6, 0.75, 0.5);
      break;
  }
  const peak = name === "illegalMove" ? 0.55 : name === "gameEnd" ? 0.6 : 0.85;
  return finish(inRoom(out, rate), rate, peak);
};
