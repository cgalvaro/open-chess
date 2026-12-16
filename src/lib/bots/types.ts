// The common bot interface. Every engine (Maia, Stockfish, Daro) takes a
// position and a target Elo and returns one legal move.

import type { Repertoire } from "./book";
import type { OpeningExplorer } from "./opening";
import type { ThinkingModel } from "./thinking";

export type BotEngineKind = "daro" | "maia" | "stockfish";

export interface LoadProgress {
  /** What is happening, for a status line. */
  phase: "download" | "cache" | "init" | "ready";
  /** Bytes received so far (download and cache phases). */
  loaded: number;
  /** Total bytes when known, otherwise 0. */
  total: number;
}

export type ProgressListener = (progress: LoadProgress) => void;

export interface BotMoveRequest {
  /** Current position. */
  fen: string;
  /** UCI moves from the start of the game (startFen) to fen. */
  history?: readonly string[];
  /** Start of the game. Default: the standard start position. */
  startFen?: string;
  /** Target strength on the app's scale (Stockfish UCI_Elo scale). */
  elo: number;
  /** Rating of the human opponent, used by Maia. Default: elo. */
  opponentElo?: number;
  /** Makes the choice reproducible, for example hash(game id) + ply. */
  seed?: number;
  /** Rejects the request with a BotAbortedError when aborted. */
  signal?: AbortSignal;
}

export type MoveSource = "book" | "explorer" | "engine" | "forced";

export interface BotMoveResult {
  /** The chosen move in UCI, for example "e7e8q". */
  uci: string;
  /** Time spent before answering, thinking delay included (ms). */
  thinkMs: number;
  /** Where the move came from: book, moves database, engine or forced. */
  source: MoveSource;
}

export interface BotEngine {
  readonly id: string;
  readonly kind: BotEngineKind;
  /** Downloads and starts the engine. Safe to call more than once. */
  load(onProgress?: ProgressListener): Promise<void>;
  /** Plays one move. Throws BotGameOverError when there is no legal move. */
  getMove(request: BotMoveRequest): Promise<BotMoveResult>;
  /** Stops workers and frees memory. The bot can be loaded again. */
  dispose(): void;
}

/** Options shared by all bot implementations. */
export interface BotCommonOptions {
  /** Opening lines this bot likes. Default: none (engine from move one). */
  repertoire?: Repertoire;
  /** Last ply (inclusive) at which the book is used. Default 12. */
  bookMaxPly?: number;
  /**
   * Opening rule: while fewer than this many plies have been played, the
   * move always comes from the book (whatever bookMaxPly says) or, when the
   * book has none, from openingExplorer; the engine only plays when both
   * have nothing. Default 0 (off). Maia bots use OPENING_PLIES (10).
   */
  openingPlies?: number;
  /** Moves database for the opening rule. Default: none. */
  openingExplorer?: OpeningExplorer | null;
  /** Human thinking delay. Default: the standard model with real timers. */
  thinking?: ThinkingModel;
}

export class BotGameOverError extends Error {
  constructor() {
    super("The game is over: no legal move");
    this.name = "BotGameOverError";
  }
}

export class BotAbortedError extends Error {
  constructor() {
    super("Bot move aborted");
    this.name = "BotAbortedError";
  }
}
