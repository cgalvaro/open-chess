// Human-feeling thinking delays for bot moves.
//
// Rules (all bounded by minMs and maxMs):
// - Forced move (only one legal move): about 0.3 to 0.6 s.
// - Book move: about 0.4 to 1.2 s, a little longer as the opening goes on.
// - Engine move: a base of 0.8 s, plus time for complexity (more legal moves,
//   captures and checks available, being in check) and less when the choice
//   is obvious (one move carries most of the probability, or a recapture).
//   The result is spread by a random factor of 0.7 to 1.4 and scaled by pace.
// Compute time already spent counts towards the delay, so a slow engine
// never adds a second wait on top.
//
// Tests inject a model with instant sleep (instantThinking), so they run
// without real timers.

import { Chess } from "chess.js";
import type { Rng } from "@/lib/rng";
import { BotAbortedError, MoveSource } from "./types";

export interface ThinkContext {
  fen: string;
  source: MoveSource;
  ply: number;
  /** Probability of the most likely move, when the engine knows it. */
  topProbability?: number;
  rng: Rng;
}

export interface ThinkingModel {
  /** Total delay in ms the move should appear to take. */
  delayFor(context: ThinkContext): number;
  /** Waits ms; rejects with BotAbortedError when the signal aborts. */
  sleep(ms: number, signal?: AbortSignal): Promise<void>;
}

export interface ThinkingOptions {
  /** Multiplies every delay; below 1 plays faster. Default 1. */
  pace?: number;
  minMs?: number;
  maxMs?: number;
}

export const realSleep = (ms: number, signal?: AbortSignal): Promise<void> =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new BotAbortedError());
    if (ms <= 0) return resolve();
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new BotAbortedError());
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });

/** Complexity in [0, 1] from the position: options, tactics, check. */
export const positionComplexity = (fen: string): number => {
  const chess = new Chess(fen);
  const moves = chess.moves({ verbose: true });
  const captures = moves.filter((m) => m.captured).length;
  const checks = moves.filter((m) => m.san.includes("+")).length;
  const breadth = Math.min(1, Math.log2(1 + moves.length) / 5.5);
  const tactics = Math.min(1, (captures + 2 * checks) / 12);
  const check = chess.inCheck() ? 0.15 : 0;
  return Math.min(1, 0.55 * breadth + 0.35 * tactics + check);
};

export const humanDelayMs = (
  context: ThinkContext,
  options: ThinkingOptions = {}
): number => {
  const pace = options.pace ?? 1;
  const minMs = options.minMs ?? 250;
  const maxMs = options.maxMs ?? 7000;
  const r = context.rng();
  let ms: number;
  if (context.source === "forced") {
    ms = 300 + 300 * r;
  } else if (context.source === "book" || context.source === "explorer") {
    ms = 400 + 50 * Math.min(context.ply, 12) + 300 * r;
  } else {
    const complexity = positionComplexity(context.fen);
    const obvious = context.topProbability ?? 0.4;
    ms = 800 + 3200 * complexity;
    if (obvious > 0.75) ms *= 0.45;
    else if (obvious > 0.5) ms *= 0.75;
    if (context.ply < 16) ms *= 0.8;
    ms *= 0.7 + 0.7 * r;
  }
  return Math.round(Math.min(maxMs, Math.max(minMs, ms * pace)));
};

export const createThinkingModel = (
  options: ThinkingOptions = {},
  sleep: ThinkingModel["sleep"] = realSleep
): ThinkingModel => ({
  delayFor: (context) => humanDelayMs(context, options),
  sleep,
});

/** For tests and instant play: computes delays but never waits. */
export const instantThinking = (options: ThinkingOptions = {}): ThinkingModel =>
  createThinkingModel(options, async (_ms, signal) => {
    if (signal?.aborted) throw new BotAbortedError();
  });

/**
 * Waits until the move has taken the delay the model asks for, counting the
 * compute time already spent. Returns the total time.
 */
export const waitHumanDelay = async (
  model: ThinkingModel,
  context: ThinkContext,
  startedAt: number,
  signal?: AbortSignal,
  now: () => number = () => performance.now()
): Promise<number> => {
  const target = model.delayFor(context);
  const spent = now() - startedAt;
  await model.sleep(Math.max(0, target - spent), signal);
  return Math.max(target, Math.round(spent));
};
