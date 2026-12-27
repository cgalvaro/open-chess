import type { Move } from "chess.js";
import { getDefaultStore } from "jotai";
import { atomWithStorage } from "jotai/utils";
import { renderSound, SOUND_TAKES, type SoundName } from "./soundSynth";

export const SOUND_VOLUME_KEY = "sound-volume";
export const DEFAULT_SOUND_VOLUME = 60;

/** Loudness of the board sounds, 0 (silent) to 100. Stored in this browser. */
export const soundVolumeAtom = atomWithStorage<number>(
  SOUND_VOLUME_KEY,
  DEFAULT_SOUND_VOLUME,
  undefined,
  { getOnInit: true }
);

const DEBOUNCE_MS = 1;

let context: AudioContext | undefined;
const buffers = new Map<string, AudioBuffer>();
let pending: ReturnType<typeof setTimeout> | undefined;
let lastTake = 0;

const getContext = (): AudioContext => (context ??= new AudioContext());

/** The sounds are synthesised once per take (no files, no requests) and cached. */
const getBuffer = (ctx: AudioContext, name: SoundName): AudioBuffer => {
  // Never the same take twice in a row.
  lastTake =
    (lastTake + 1 + Math.floor(Math.random() * (SOUND_TAKES - 1))) %
    SOUND_TAKES;
  const key = `${name}:${lastTake}`;
  const cached = buffers.get(key);
  if (cached) return cached;
  const samples = renderSound(name, ctx.sampleRate, lastTake);
  const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
  buffer.getChannelData(0).set(samples);
  buffers.set(key, buffer);
  return buffer;
};

/** Half way on the slider sounds about half as loud, hence the square. */
export const gainOf = (volume: number): number =>
  Math.min(1, Math.max(0, volume / 100)) ** 2;

const sound = async (name: SoundName): Promise<void> => {
  const level = gainOf(getDefaultStore().get(soundVolumeAtom));
  if (!(level > 0)) return;
  const ctx = getContext();
  if (ctx.state === "suspended") await ctx.resume();
  const source = ctx.createBufferSource();
  source.buffer = getBuffer(ctx, name);
  const gain = ctx.createGain();
  gain.gain.value = level;
  source.connect(gain);
  gain.connect(ctx.destination);
  source.start();
};

/** Only the last call within the debounce window plays; resolves at once. */
export const play = (name: SoundName): Promise<void> => {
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

/** What a move sounds like: the rarest thing about it wins. */
export const soundOfMove = (
  move: Pick<Move, "san" | "captured" | "promotion">
): SoundName => {
  if (move.promotion) return "promotion";
  if (/[+#]$/.test(move.san ?? "")) return "check";
  if (move.san?.startsWith("O-O")) return "castle";
  return move.captured ? "capture" : "move";
};

export const playSoundFromMove = (move: Move | null): Promise<void> =>
  move ? play(soundOfMove(move)) : playIllegalMoveSound();
