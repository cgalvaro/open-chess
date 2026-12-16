// Test helpers for the bots: varied positions and fake engines. Not used by
// the app. Node only: the Daro helpers load the committed Rust build from
// disk.

import { Chess } from "chess.js";
import type { DaroEngine } from "@/lib/engines/daro";
import { DaroBoard, moveToUci } from "@/lib/engines/daro/wasm/daro_wasm";
import { getDaroMoveWasm } from "@/lib/engines/daro/wasm/loader";
import { loadDaroWasmNode } from "@/lib/engines/daro/wasm/node";
import { createRng } from "@/lib/rng";
import type { MaiaClient } from "./maia/client";
import {
  MAIA2_INPUT_SIZE,
  MAIA2_MOVE_COUNT,
  MovePolicy,
} from "./maia/encoding";
import { Maia2Session, predictBatch } from "./maia/predict";
import { legalUciMoves, parseUci } from "./position";
import type { StockfishLike } from "./stockfishBot";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

/** Hand-made positions covering promotion, en passant and castling. */
export const SPECIAL_FENS: readonly string[] = [
  "8/P7/8/8/8/8/6k1/4K3 w - - 0 60",
  "4k3/8/8/8/8/8/p5K1/8 b - - 0 60",
  "1r2k3/P7/8/8/8/8/6K1/8 w - - 0 60",
  "8/8/8/8/8/8/1p4k1/R3K3 b - - 0 70",
  "rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3",
  "rnbqkbnr/pppp1ppp/8/8/3PpP2/8/PPP1P1PP/RNBQKBNR b KQkq f3 0 3",
  "r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 6 8",
  "r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R b KQkq - 6 8",
  "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 3",
  "k7/8/8/8/8/8/8/K6R w - - 0 50",
];

/** Capture flag of a packed Daro move (bits 17 and up hold the flags). */
const FLAG_CAPTURE = 1;
const isCapture = (move: number): boolean =>
  ((move >> 17) & FLAG_CAPTURE) !== 0;

/** The Daro engine in process (blocks the thread while searching). */
export const createInlineDaroEngine = (): DaroEngine => {
  loadDaroWasmNode();
  return {
    isReady: async () => undefined,
    getMove: async (params) => getDaroMoveWasm(params),
    stop: () => undefined,
    terminate: () => undefined,
  };
};

export interface TestPosition {
  fen: string;
  /** UCI moves from the start position, when the position came from one. */
  history?: string[];
}

/**
 * Random positions from random playouts (2 to 80 plies, both colours to
 * move) plus the special positions. Never a finished game.
 */
export const randomPositions = (count: number, seed = 1): TestPosition[] => {
  loadDaroWasmNode();
  const rng = createRng(seed);
  const out: TestPosition[] = SPECIAL_FENS.map((fen) => ({ fen }));
  while (out.length < count) {
    // Daro's board is much faster than chess.js for random playouts.
    const pos = new DaroBoard(START);
    try {
      const plies = 2 + Math.floor(rng() * 79);
      const history: string[] = [];
      for (let i = 0; i < plies && !pos.isGameOver(); i++) {
        const moves = Array.from(pos.legalMoves());
        // Prefer captures a little so material comes off and endgames appear.
        const captures = moves.filter(isCapture);
        const pool = captures.length && rng() < 0.4 ? captures : moves;
        const m = pool[Math.floor(rng() * pool.length)];
        history.push(moveToUci(m));
        pos.makeMove(m);
      }
      if (pos.isGameOver()) continue;
      out.push({ fen: pos.fen(), history });
    } finally {
      pos.free();
    }
  }
  return out.slice(0, count);
};

/** A fake Stockfish that plays a random legal move (or the first capture). */
export const fakeStockfish = (
  seed = 7
): StockfishLike & {
  calls: { fen: string; elo: number; moveTimeMs?: number; moves?: string[] }[];
} => {
  const rng = createRng(seed);
  const calls: {
    fen: string;
    elo: number;
    moveTimeMs?: number;
    moves?: string[];
  }[] = [];
  return {
    calls,
    getEngineNextMove: async (fen, elo, _depth, options = {}) => {
      calls.push({ fen, elo, ...options });
      const chess = new Chess(fen);
      for (const m of options.moves ?? []) chess.move(parseUci(m));
      const legal = legalUciMoves(chess.fen());
      return legal.length ? legal[Math.floor(rng() * legal.length)] : undefined;
    },
    stopAllCurrentJobs: async () => undefined,
    shutdown: () => undefined,
  };
};

/**
 * A stub Maia session: deterministic pseudo logits from the input, so the
 * whole pipeline (encoding, masking, sampling) runs without the model.
 */
export const stubMaiaSession = (): Maia2Session & { calls: number } => {
  const session = {
    calls: 0,
    run: async (
      boards: Float32Array,
      eloSelf: BigInt64Array,
      _eloOppo: BigInt64Array,
      batch: number
    ) => {
      session.calls++;
      const logitsMove = new Float32Array(batch * MAIA2_MOVE_COUNT);
      for (let b = 0; b < batch; b++) {
        let h = 2166136261 ^ Number(eloSelf[b]);
        for (let i = 0; i < MAIA2_INPUT_SIZE; i++) {
          if (boards[b * MAIA2_INPUT_SIZE + i]) h = Math.imul(h ^ i, 16777619);
        }
        const rng = createRng(h >>> 0);
        for (let i = 0; i < MAIA2_MOVE_COUNT; i++)
          logitsMove[b * MAIA2_MOVE_COUNT + i] = rng() * 6;
      }
      return { logitsMove, logitsValue: new Float32Array(batch) };
    },
  };
  return session;
};

/** A Maia client over any session (stub or the real model in Node). */
export const sessionMaiaClient = (
  session: Maia2Session
): MaiaClient & { queries: { fen: string; eloSelf: number }[] } => {
  const queries: { fen: string; eloSelf: number }[] = [];
  let loaded = false;
  return {
    queries,
    load: async (onProgress) => {
      loaded = true;
      onProgress?.({ phase: "ready", loaded: 0, total: 0 });
    },
    predict: async (q) => {
      if (!loaded) throw new Error("Maia is not loaded");
      queries.push(...q);
      return predictBatch(session, q);
    },
    dispose: () => {
      loaded = false;
    },
  };
};

export const policyMass = (policy: MovePolicy[]) =>
  policy.reduce((s, m) => s + m.p, 0);
