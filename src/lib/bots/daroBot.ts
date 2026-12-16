// Bot on the app's own engine (src/lib/engines/daro, the Rust build in a Web
// Worker). A 330 kB download, answers in milliseconds, calibrated from about
// 400 to 2350 on the engine scale (Stockfish UCI_Elo). The bot takes a
// chess.com rapid label and plays the Daro level that matches it
// (engineEloFor, scale.ts). Used for the lowest rungs of the ladder.

import {
  createDaroEngine,
  DARO_MAX_ELO,
  DARO_MIN_ELO,
  DaroEngine,
} from "@/lib/engines/daro";
import { playBotMove } from "./base";
import { engineEloFor } from "./scale";
import {
  BotAbortedError,
  BotCommonOptions,
  BotEngine,
  BotMoveRequest,
} from "./types";

export interface DaroBotOptions extends BotCommonOptions {
  id?: string;
  /**
   * Creates the engine. Default: the Web Worker client. Tests pass the
   * in-process engine of ./testing (createInlineDaroEngine).
   */
  createEngine?: () => DaroEngine;
  /** Thinking time at full strength. Default 1000 ms. */
  moveTimeMs?: number;
}

export class DaroBot implements BotEngine {
  readonly id: string;
  readonly kind = "daro" as const;
  private engine: DaroEngine | null = null;
  private loading: Promise<void> | null = null;

  constructor(private readonly options: DaroBotOptions = {}) {
    this.id = options.id ?? "daro";
  }

  load(onProgress?: Parameters<BotEngine["load"]>[0]): Promise<void> {
    if (!this.loading) {
      this.loading = (async () => {
        const engine = this.options.createEngine
          ? this.options.createEngine()
          : createDaroEngine();
        this.engine = engine;
        await engine.isReady();
        onProgress?.({ phase: "ready", loaded: 0, total: 0 });
      })();
      this.loading.catch(() => {
        this.loading = null;
      });
    } else if (onProgress) {
      this.loading.then(() =>
        onProgress({ phase: "ready", loaded: 0, total: 0 })
      );
    }
    return this.loading;
  }

  async getMove(request: BotMoveRequest) {
    await this.load();
    const engine = this.engine!;
    const elo = Math.min(
      DARO_MAX_ELO,
      Math.max(DARO_MIN_ELO, engineEloFor(request.elo))
    );
    const onAbort = () => engine.stop();
    request.signal?.addEventListener("abort", onAbort, { once: true });
    try {
      return await playBotMove(request, this.options, async ({ game, rng }) => {
        const result = await engine.getMove({
          ...(game.historyMatches
            ? { fen: game.startFen, moves: game.history }
            : { fen: game.fen }),
          elo,
          seed: Math.floor(rng() * 0x7fffffff),
          moveTimeMs: this.options.moveTimeMs,
        });
        if (!result.move) throw new Error("Daro found no move");
        return { uci: result.move };
      });
    } catch (error) {
      if (request.signal?.aborted) throw new BotAbortedError();
      throw error;
    } finally {
      request.signal?.removeEventListener("abort", onAbort);
    }
  }

  dispose(): void {
    this.engine?.terminate();
    this.engine = null;
    this.loading = null;
  }
}
