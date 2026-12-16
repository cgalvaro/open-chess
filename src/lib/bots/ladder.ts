// The bot ladder: ten named opponents from 600 to 2200, weakest first.
//
// Every Elo is a chess.com rapid rating (the scale of the player's play
// rating, which starts from their chess.com rapid rating). Each bot converts
// its label to the engine scale it was calibrated on (scale.ts, measured in
// docs/BOTS.md "Chess.com scale").
//
// Engines by range:
// - Daro (the app's own engine) for the lowest rungs. It answers instantly
//   and covers any label from about 100 to 1700.
// - Maia-2 for the human middle: it plays the moves real players play,
//   typical mistakes included. Measured, it only reaches about chess.com 975
//   to 1230 whatever rating it is asked for (docs/BOTS.md), so its three
//   rungs sit there and Ines and Nadia are Daro.
// - Stockfish with UCI_LimitStrength for the top; its floor (UCI_Elo 1320)
//   is chess.com 1020.
//
// Personalities are real parameters: the engine, the Elo, the opening
// repertoire and how long the bot stays in book, the sampling temperature
// (Maia), the search time (Stockfish and Daro) and the thinking pace.

import type { Repertoire } from "./book";
import { DaroBot } from "./daroBot";
import { createMaiaClient, MaiaClient } from "./maia/client";
import type { SamplingOptions } from "./maia/sampling";
import { MaiaBot } from "./maiaBot";
import { StockfishBot } from "./stockfishBot";
import { createThinkingModel, ThinkingModel } from "./thinking";
import type { BotEngine, BotEngineKind } from "./types";

export interface LadderBot {
  /** Stable id, stored with every game. Never rename. */
  id: string;
  name: string;
  /** Chess.com rapid rating; also the opponent rating for Glicko-2. */
  elo: number;
  engine: BotEngineKind;
  /** One line about who this is. */
  description: string;
  /** The habit the player has to exploit or survive to beat this bot. */
  habit: string;
  repertoire: Repertoire;
  /** Last ply played from the book. Weaker bots leave theory sooner. */
  bookMaxPly: number;
  /** Multiplies the thinking delay: below 1 plays faster. */
  pace: number;
  /** Maia only: sampling knobs (temperature above 1 is more erratic). */
  sampling?: Partial<SamplingOptions>;
  /** Stockfish and Daro: search time per move in ms. */
  moveTimeMs?: number;
}

const ROSTER: LadderBot[] = [
  {
    id: "pip",
    name: "Pip",
    elo: 600,
    engine: "daro",
    description: "Just learned how the pieces move and loves an early queen.",
    habit:
      "Brings the queen out on move two and leaves pieces hanging; develop with tempo and take what is free.",
    repertoire: {
      white: { "wayward-queen": 8, "scholars-try": 6 },
      black: { philidor: 3, scandinavian: 2 },
      otherLines: 0.1,
    },
    bookMaxPly: 4,
    pace: 0.6,
  },
  {
    id: "mara",
    name: "Mara",
    elo: 800,
    engine: "daro",
    description:
      "Plays the Italian every game and attacks f7 whenever she can.",
    habit:
      "Rushes Ng5 at f7 and forgets her own back rank; defend f7 calmly and punish the loose pieces.",
    repertoire: {
      white: { italian: 4, "fried-liver": 6 },
      black: { "italian-two-knights": 4, "fried-liver": 3, philidor: 2 },
    },
    bookMaxPly: 6,
    pace: 0.7,
  },
  {
    id: "theo",
    name: "Theo",
    elo: 900,
    engine: "daro",
    description: "Sets up the London System and waits for you to overreach.",
    habit:
      "Passive and solid, but blind to two-move tactics; open the position and look for forks.",
    repertoire: {
      white: { london: 6, "london-nf6": 6 },
      black: { "caro-advance": 3, "caro-classical": 3, slav: 4 },
    },
    bookMaxPly: 10,
    pace: 0.9,
  },
  {
    id: "ines",
    name: "Ines",
    elo: 1000,
    engine: "daro",
    description:
      "A club gambiteer who would rather be a pawn down and attacking.",
    habit:
      "Gives material for the initiative and lashes out when the attack stalls; accept, consolidate and trade queens.",
    repertoire: {
      white: { "kings-gambit": 6, vienna: 4, "fried-liver": 3 },
      black: { scandinavian: 6, dutch: 4 },
    },
    bookMaxPly: 8,
    pace: 0.8,
  },
  {
    id: "bruno",
    name: "Bruno",
    elo: 1050,
    engine: "maia",
    description:
      "A careful defender who trades pieces and heads for the endgame.",
    habit:
      "Happy with a draw and rarely takes risks; keep pieces on and press for a long time.",
    repertoire: {
      white: { qgd: 4, slav: 4, london: 3 },
      black: { "caro-classical": 6, "caro-advance": 4, slav: 5 },
    },
    bookMaxPly: 10,
    pace: 1.1,
    sampling: { temperature: 0.85 },
  },
  {
    id: "lucia",
    name: "Lucia",
    elo: 1125,
    engine: "maia",
    description: "Plays the Dragon and throws her pawns at your king.",
    habit:
      "Attacks on the side where you castled and neglects the centre; strike back in the middle.",
    repertoire: {
      white: { "closed-sicilian": 3, "four-knights": 3, scotch: 4 },
      black: { dragon: 8, najdorf: 3, "kings-indian": 5 },
    },
    bookMaxPly: 12,
    pace: 1,
    sampling: { temperature: 1.05 },
  },
  {
    id: "viktor",
    name: "Viktor",
    elo: 1200,
    engine: "maia",
    description: "A positional player from the Queen's Gambit school.",
    habit:
      "Squeezes small advantages and outplays you slowly; avoid passive moves and keep your pawn structure healthy.",
    repertoire: {
      white: { qgd: 6, qga: 3, english: 3 },
      black: { "french-advance": 4, "french-winawer": 3, qgd: 6, nimzo: 4 },
    },
    bookMaxPly: 14,
    pace: 1.2,
    sampling: { temperature: 0.9 },
  },
  {
    id: "nadia",
    name: "Nadia",
    elo: 1500,
    engine: "daro",
    description:
      "A strong tournament player with the Ruy Lopez and the Najdorf.",
    habit:
      "Knows her theory and plays the mainstream moves fast; leave the book early and make her think.",
    repertoire: {
      white: { "ruy-lopez": 8, "ruy-berlin": 3, "sicilian-classical": 2 },
      black: { najdorf: 8, "ruy-lopez": 3, "queens-indian": 4, grunfeld: 3 },
    },
    bookMaxPly: 16,
    pace: 1.1,
  },
  {
    id: "kasper",
    name: "Kasper",
    elo: 1800,
    engine: "stockfish",
    description: "A calculating machine that prefers flank openings.",
    habit:
      "Rarely blunders and converts every extra pawn; play for safe, closed positions and do not hand over material.",
    repertoire: {
      white: { english: 6, reti: 6, "english-symmetrical": 3 },
      black: { "kings-indian": 6, grunfeld: 3, "sicilian-classical": 4 },
    },
    bookMaxPly: 12,
    pace: 1,
    moveTimeMs: 250,
  },
  {
    id: "sable",
    name: "Sable",
    elo: 2200,
    engine: "stockfish",
    description: "The final boss: sharp, accurate and very hard to trick.",
    habit:
      "Punishes every loose move; you need accurate defence and the patience to wait for a rare mistake.",
    repertoire: {
      white: { najdorf: 5, "ruy-lopez": 4, qgd: 4, dragon: 3 },
      black: { najdorf: 8, grunfeld: 5, nimzo: 4 },
    },
    bookMaxPly: 14,
    pace: 1,
    moveTimeMs: 400,
  },
];

export const LADDER: readonly LadderBot[] = Object.freeze(ROSTER);

export const getLadderBot = (id: string): LadderBot | undefined =>
  LADDER.find((b) => b.id === id);

/** Index of a bot on the ladder, -1 when unknown. */
export const ladderIndex = (id: string): number =>
  LADDER.findIndex((b) => b.id === id);

let sharedMaia: MaiaClient | null = null;

/**
 * One Maia client (one worker and one copy of the model) shared by every
 * Maia bot, so switching opponent does not download or load the model again.
 */
export const getSharedMaiaClient = (): MaiaClient => {
  sharedMaia ??= createMaiaClient();
  return sharedMaia;
};

/** Frees the shared Maia worker and model memory. */
export const disposeSharedMaiaClient = (): void => {
  sharedMaia?.dispose();
  sharedMaia = null;
};

export interface CreateBotOptions {
  /** Thinking delay model. Default: the standard model at the bot's pace. */
  thinking?: ThinkingModel;
  /** Maia client. Default: the shared worker client. */
  maiaClient?: MaiaClient;
  /** Overrides for tests: engine factories passed to the bot classes. */
  daro?: ConstructorParameters<typeof DaroBot>[0];
  stockfish?: ConstructorParameters<typeof StockfishBot>[0];
}

/**
 * Builds the engine for a ladder bot. Call load() when the bot is selected
 * (Maia downloads its model then), getMove() with { elo: bot.elo } for each
 * move, and dispose() when leaving the game.
 */
export const createLadderBot = (
  bot: LadderBot,
  options: CreateBotOptions = {}
): BotEngine => {
  const common = {
    id: bot.id,
    repertoire: bot.repertoire,
    bookMaxPly: bot.bookMaxPly,
    thinking: options.thinking ?? createThinkingModel({ pace: bot.pace }),
  };
  switch (bot.engine) {
    case "daro":
      return new DaroBot({
        ...common,
        moveTimeMs: bot.moveTimeMs,
        ...options.daro,
      });
    case "maia":
      return new MaiaBot({
        ...common,
        sampling: bot.sampling,
        client: options.maiaClient ?? getSharedMaiaClient(),
      });
    case "stockfish":
      return new StockfishBot({
        ...common,
        moveTimeMs: bot.moveTimeMs,
        ...options.stockfish,
      });
  }
};
