// Bot on Maia-2 (CSSLab, MIT), a neural network trained to predict the moves
// of human players of a given rating. It plays like a person of that rating,
// typical mistakes included. Maia-2 never saw the first 10 plies of a game,
// so those come from the opening book or the moves database (opening.ts).
// The model (93.2 MB) and the runtime (14.8 MB) are downloaded only when a
// Maia bot is loaded, then cached for offline use.

import { explorer } from "@/lib/explorer/lookup";
import { playBotMove } from "./base";
import { createMaiaClient, MaiaClient } from "./maia/client";
import { DEFAULT_SAMPLING, sampleMove, SamplingOptions } from "./maia/sampling";
import { OPENING_PLIES, OpeningExplorer } from "./opening";
import { engineEloFor } from "./scale";
import {
  BotCommonOptions,
  BotEngine,
  BotMoveRequest,
  ProgressListener,
} from "./types";

/**
 * Range of the ratings maiaRatingFor returns (Lichess scale). Maia-2 itself
 * buckets them (encoding.ts eloBucket): below 1100 is one bucket, 1100 to
 * 1999 one per 100 points, 2000 and up one bucket. Measured requests run
 * from 1100 to 2000 (docs/BOTS.md, "Elo scale"); bucket 0 was not measured.
 */
export const MAIA_MIN_RATING = 1100;
export const MAIA_MAX_RATING = 2000;

/**
 * Engine-scale Elo (Stockfish UCI_Elo; the bot converts its chess.com label
 * with engineEloFor first, scale.ts) to the Maia-2 rating requested, clamped to Maia's range. Measured (A15d) with
 * native Stockfish 17 at 100 ms per move, 200 games per request (a 40 game
 * run plus a 160 game run, +-46 to +-53 at 95%), sampling with the bots'
 * rule (docs/BOTS.md):
 * - request 1100: 1275, 1200: 1274, 1300: 1355, 1500: 1337
 * - request 1700: 1446, 1800: 1465, 1900: 1444, 2000: 1634
 * Maia-2 barely gets stronger with the requested rating from 1100 to 1900
 * (a line through those seven points, app = 1001 + 0.247 * maia, stays
 * within 34 points of each) and then jumps at 2000, the "2000 and up"
 * bucket. The map follows the line from 1272 (request 1100) to 1470
 * (request 1900) and steps to request 2000 from 1552, halfway to its
 * measured 1634. Maia-2 therefore reaches only about 1275 to 1635 on the
 * app's scale: below that, and above it, the ladder uses Daro.
 */
export const MAIA_ELO_MAP: readonly [appElo: number, maiaRating: number][] = [
  [1272, 1100],
  [1470, 1900],
  [1552, 2000],
];

export const maiaRatingFor = (appElo: number): number => {
  const map = MAIA_ELO_MAP;
  let rating: number;
  if (appElo <= map[0][0]) rating = map[0][1];
  else if (appElo >= map[map.length - 1][0]) rating = map[map.length - 1][1];
  else {
    let i = 1;
    while (map[i][0] < appElo) i++;
    const [x0, y0] = map[i - 1];
    const [x1, y1] = map[i];
    rating = y0 + ((appElo - x0) * (y1 - y0)) / (x1 - x0);
  }
  return Math.round(
    Math.min(MAIA_MAX_RATING, Math.max(MAIA_MIN_RATING, rating))
  );
};

export interface MaiaBotOptions extends BotCommonOptions {
  id?: string;
  /** Sampling rule knobs (see maia/sampling.ts). */
  sampling?: Partial<SamplingOptions>;
  /** Shared or fake client. Default: a new worker client for this bot. */
  client?: MaiaClient;
  /**
   * Moves database for opening plies the book does not cover. Default: the
   * shared explorer over public/explorer; null turns it off.
   */
  openingExplorer?: OpeningExplorer | null;
}

export class MaiaBot implements BotEngine {
  readonly id: string;
  readonly kind = "maia" as const;
  private client: MaiaClient | null;
  private readonly ownsClient: boolean;

  constructor(private readonly options: MaiaBotOptions = {}) {
    this.id = options.id ?? "maia";
    this.client = options.client ?? null;
    this.ownsClient = !options.client;
  }

  private getClient(): MaiaClient {
    this.client ??= createMaiaClient();
    return this.client;
  }

  load(onProgress?: ProgressListener): Promise<void> {
    return this.getClient().load(onProgress);
  }

  async getMove(request: BotMoveRequest) {
    const client = this.getClient();
    await client.load();
    const sampling = { ...DEFAULT_SAMPLING, ...this.options.sampling };
    const options = {
      ...this.options,
      openingPlies: OPENING_PLIES,
      openingExplorer:
        this.options.openingExplorer === undefined
          ? explorer
          : this.options.openingExplorer,
    };
    return playBotMove(request, options, async ({ game, rng }) => {
      const [prediction] = await client.predict([
        {
          fen: game.fen,
          eloSelf: maiaRatingFor(engineEloFor(request.elo)),
          eloOppo: maiaRatingFor(
            engineEloFor(request.opponentElo ?? request.elo)
          ),
        },
      ]);
      const uci = sampleMove(prediction.policy, rng, sampling);
      if (!uci) throw new Error("Maia returned no move");
      return { uci, topProbability: prediction.policy[0]?.p };
    });
  }

  dispose(): void {
    if (this.ownsClient) {
      this.client?.dispose();
      this.client = null;
    }
  }
}
