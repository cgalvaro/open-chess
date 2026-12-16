import type { Move } from "chess.js";
import { renderSound } from "./soundSynth";

type Sound = "move" | "capture" | "illegalMove" | "gameEnd";

const VOLUME = 0.3;
const DEBOUNCE_MS = 1;

let context: AudioContext | undefined;
const buffers = new Map<Sound, AudioBuffer>();
let pending: ReturnType<typeof setTimeout> | undefined;

const getContext = (): AudioContext => (context ??= new AudioContext());

/** The sounds are synthesised once per name (no files, no requests) and cached. */
const getBuffer = (ctx: AudioContext, name: Sound): AudioBuffer => {
  const cached = buffers.get(name);
  if (cached) return cached;
  const samples = renderSound(name, ctx.sampleRate);
  const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
  buffer.getChannelData(0).set(samples);
  buffers.set(name, buffer);
  return buffer;
};

const sound = async (name: Sound): Promise<void> => {
  const ctx = getContext();
  if (ctx.state === "suspended") await ctx.resume();
  const source = ctx.createBufferSource();
  source.buffer = getBuffer(ctx, name);
  const gain = ctx.createGain();
  gain.gain.value = VOLUME;
  source.connect(gain);
  gain.connect(ctx.destination);
  source.start();
};

/** Only the last call within the debounce window plays; resolves at once. */
export const play = (name: Sound): Promise<void> => {
  if (pending !== undefined) clearTimeout(pending);
  pending = setTimeout(() => {
    pending = undefined;
    void sound(name);
  }, DEBOUNCE_MS);
  return Promise.resolve();
};

export const playMoveSound = (): Promise<void> => play("move");
export const playCaptureSound = (): Promise<void> => play("capture");
export const playIllegalMoveSound = (): Promise<void> => play("illegalMove");

export const playGameEndSound = (): Promise<void> => play("gameEnd");

export const playSoundFromMove = (move: Move | null): Promise<void> => {
  if (!move) return playIllegalMoveSound();
  return move.captured ? playCaptureSound() : playMoveSound();
};
