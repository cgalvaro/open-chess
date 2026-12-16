// The move pipeline every bot shares: resolve the game, answer forced moves
// and book moves directly, in the opening (openingPlies) fall back to the
// moves database, ask the engine otherwise, check legality, then wait the
// human thinking delay.

import { createRng, Rng } from "@/lib/rng";
import { getBookMove } from "./book";
import { getExplorerMove } from "./opening";
import {
  legalUciMoves,
  resolveGame,
  ResolvedGame,
  START_FEN,
} from "./position";
import { createThinkingModel, waitHumanDelay } from "./thinking";
import {
  BotAbortedError,
  BotCommonOptions,
  BotGameOverError,
  BotMoveRequest,
  BotMoveResult,
  MoveSource,
} from "./types";

export const DEFAULT_BOOK_MAX_PLY = 12;

export interface EngineChoice {
  uci: string;
  /** Probability of the most likely move, if the engine knows it. */
  topProbability?: number;
}

export interface EngineContext {
  game: ResolvedGame;
  legal: string[];
  rng: Rng;
  request: BotMoveRequest;
}

const throwIfAborted = (signal?: AbortSignal) => {
  if (signal?.aborted) throw new BotAbortedError();
};

export const seedFor = (seed: number | undefined): number =>
  seed ?? Math.floor(Math.random() * 0x100000000);

export const playBotMove = async (
  request: BotMoveRequest,
  options: BotCommonOptions,
  engineMove: (context: EngineContext) => Promise<EngineChoice>
): Promise<BotMoveResult> => {
  const startedAt = performance.now();
  throwIfAborted(request.signal);
  const game = resolveGame(request.fen, request.history, request.startFen);
  const legal = legalUciMoves(game.fen);
  if (legal.length === 0) throw new BotGameOverError();
  const rng = createRng(seedFor(request.seed));

  let source: MoveSource;
  let choice: EngineChoice;
  const inOpening = game.ply < (options.openingPlies ?? 0);
  const bookMove =
    legal.length > 1 &&
    game.historyMatches &&
    game.startFen === START_FEN &&
    (inOpening || game.ply <= (options.bookMaxPly ?? DEFAULT_BOOK_MAX_PLY))
      ? getBookMove(game.history, options.repertoire, rng)
      : null;
  const explorerMove =
    legal.length > 1 &&
    inOpening &&
    options.openingExplorer &&
    !(bookMove && legal.includes(bookMove))
      ? await getExplorerMove(
          options.openingExplorer,
          game.fen,
          request.elo,
          legal,
          rng
        )
      : null;
  throwIfAborted(request.signal);
  if (legal.length === 1) {
    source = "forced";
    choice = { uci: legal[0], topProbability: 1 };
  } else if (bookMove && legal.includes(bookMove)) {
    source = "book";
    choice = { uci: bookMove };
  } else if (explorerMove) {
    source = "explorer";
    choice = { uci: explorerMove };
  } else {
    source = "engine";
    choice = await engineMove({ game, legal, rng, request });
    throwIfAborted(request.signal);
    if (!legal.includes(choice.uci)) {
      throw new Error(`Engine returned an illegal move: ${choice.uci}`);
    }
  }

  const thinking = options.thinking ?? createThinkingModel();
  const thinkMs = await waitHumanDelay(
    thinking,
    {
      fen: game.fen,
      source,
      ply: game.ply,
      topProbability: choice.topProbability,
      rng,
    },
    startedAt,
    request.signal
  );
  return { uci: choice.uci, thinkMs, source };
};
