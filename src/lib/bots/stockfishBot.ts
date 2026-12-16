// Bot on Stockfish (the app's WASM build, through UciEngine) with
// UCI_LimitStrength and UCI_Elo. Searches by move time, not a fixed depth,
// so it answers quickly on phones. UCI_Elo starts at 1320, so this bot is for
// the top of the ladder. Its Elo is a chess.com rapid label like every bot's;
// UCI_Elo is engineEloFor(label) (scale.ts).

import { EngineName } from "@/types/enums";
import { playBotMove } from "./base";
import { chessComFor, engineEloFor } from "./scale";
import {
  BotAbortedError,
  BotCommonOptions,
  BotEngine,
  BotMoveRequest,
  ProgressListener,
} from "./types";

/** UCI_Elo range of Stockfish. */
export const STOCKFISH_MIN_UCI_ELO = 1320;
export const STOCKFISH_MAX_UCI_ELO = 3190;
/**
 * The same range as chess.com rapid labels, which the bot takes, rounded
 * inwards to tens (1020 to 2670 with the current map).
 */
export const STOCKFISH_MIN_ELO =
  Math.ceil(chessComFor(STOCKFISH_MIN_UCI_ELO) / 10) * 10;
export const STOCKFISH_MAX_ELO =
  Math.floor(chessComFor(STOCKFISH_MAX_UCI_ELO) / 10) * 10;

/** The part of UciEngine the bot uses, so tests can pass a fake. */
export interface StockfishLike {
  getEngineNextMove(
    fen: string,
    elo: number,
    depth?: number,
    options?: { moveTimeMs?: number; moves?: string[] }
  ): Promise<string | undefined>;
  stopAllCurrentJobs(): Promise<void>;
  shutdown(): void;
}

export interface StockfishBotOptions extends BotCommonOptions {
  id?: string;
  /** Search time per move. Default 300 ms. */
  moveTimeMs?: number;
  /** Creates the engine. Default: Stockfish 18 lite (WASM, one thread). */
  createEngine?: () => Promise<StockfishLike>;
}

const createDefaultEngine = async (): Promise<StockfishLike> => {
  const { createEngine } = await import("@/lib/uci");
  return createEngine(EngineName.Stockfish18Lite);
};

export class StockfishBot implements BotEngine {
  readonly id: string;
  readonly kind = "stockfish" as const;
  private engine: StockfishLike | null = null;
  private loading: Promise<StockfishLike> | null = null;
  private generation = 0;

  constructor(private readonly options: StockfishBotOptions = {}) {
    this.id = options.id ?? "stockfish";
  }

  private start(): Promise<StockfishLike> {
    if (!this.loading) {
      const generation = ++this.generation;
      const loading = (this.options.createEngine ?? createDefaultEngine)().then(
        (engine) => {
          // Disposed while starting: do not keep the engine alive.
          if (generation !== this.generation) {
            engine.shutdown();
            throw new BotAbortedError();
          }
          this.engine = engine;
          return engine;
        }
      );
      loading.catch(() => {
        if (this.loading === loading) this.loading = null;
      });
      this.loading = loading;
    }
    return this.loading;
  }

  async load(onProgress?: ProgressListener): Promise<void> {
    onProgress?.({ phase: "init", loaded: 0, total: 0 });
    await this.start();
    onProgress?.({ phase: "ready", loaded: 0, total: 0 });
  }

  async getMove(request: BotMoveRequest) {
    const engine = await this.start();
    const elo = Math.min(
      STOCKFISH_MAX_UCI_ELO,
      Math.max(STOCKFISH_MIN_UCI_ELO, engineEloFor(request.elo))
    );
    const onAbort = () => void engine.stopAllCurrentJobs();
    request.signal?.addEventListener("abort", onAbort, { once: true });
    try {
      return await playBotMove(request, this.options, async ({ game }) => {
        const move = await engine.getEngineNextMove(
          game.historyMatches ? game.startFen : game.fen,
          elo,
          undefined,
          {
            moveTimeMs: this.options.moveTimeMs ?? 300,
            moves: game.historyMatches ? [...game.history] : undefined,
          }
        );
        if (!move) throw new Error("Stockfish found no move");
        return { uci: move };
      });
    } catch (error) {
      if (request.signal?.aborted) throw new BotAbortedError();
      throw error;
    } finally {
      request.signal?.removeEventListener("abort", onAbort);
    }
  }

  dispose(): void {
    this.generation++;
    this.engine?.shutdown();
    this.engine = null;
    this.loading = null;
  }
}
