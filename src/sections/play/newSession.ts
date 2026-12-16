// Building a new game session from what the owner chose, and the engine that
// plays it. The builders are pure (uid and time are passed in) and tested.

import { Chess } from "chess.js";
import {
  BotEngine,
  BotLadderState,
  createLadderBot,
  getLadderBot,
  LadderBot,
  PlayerColor,
  STOCKFISH_MAX_ELO,
  STOCKFISH_MIN_ELO,
  StockfishBot,
} from "@/lib/bots";
import { EngineChoice, PlaySession } from "./session";

/** Lowest Elo the Stockfish bot really plays at. */
export const STOCKFISH_FLOOR = STOCKFISH_MIN_ELO;

export interface PlayerInfo {
  name: string;
  rating?: number;
}

/** The bot a request names cannot be played (unknown or still locked): an expected state, not a fault. */
export class BotUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BotUnavailableError";
  }
}

/** The playable ladder state of a bot, or a BotUnavailableError. Pure; runs before any offer to resign a game. */
export const requirePlayableBot = (
  bots: BotLadderState[],
  botId: string
): BotLadderState => {
  const state = bots.find((b) => b.bot.id === botId);
  if (!state) {
    throw new BotUnavailableError("There is no opponent with that name.");
  }
  if (!state.playable) {
    throw new BotUnavailableError(
      `${state.bot.name} is still locked. Win the match before to unlock.`
    );
  }
  return state;
};

/** A ladder game (current bot) or a friendly one (a beaten bot). */
export const ladderSession = (
  state: BotLadderState,
  player: PlayerInfo,
  uid: string,
  now: string
): PlaySession => {
  const { bot } = state;
  const ladder = state.status === "current";
  return {
    v: 1,
    uid,
    mode: ladder ? "ladder" : "friendly",
    botId: bot.id,
    engine: bot.engine,
    opponentName: bot.name,
    opponentElo: bot.elo,
    playerColor: state.nextColor,
    playerName: player.name,
    playerRating: player.rating,
    moves: [],
    ...(ladder
      ? {
          matchNumber: state.match.number,
          gameNumber: state.match.results.length + 1,
        }
      : {}),
    startedAt: now,
  };
};

export interface CustomSetup {
  /** A ladder bot id, or "stockfish". */
  opponent: string;
  /** Stockfish strength (ignored for bots, which play at their own Elo). */
  elo?: number;
  color: PlayerColor | "random";
  /** Starting position, already checked. */
  fen?: string;
}

/** Reads a FEN or a PGN typed by the owner; throws with a readable message. */
export const parseStartPosition = (input: string): string | undefined => {
  const text = input.trim();
  if (!text) return undefined;
  const chess = new Chess();
  if (text.startsWith("[") || /^1\.\s*\S/.test(text)) {
    chess.loadPgn(text);
  } else {
    chess.load(text);
  }
  if (chess.isGameOver()) throw new Error("The game is already over there.");
  return chess.fen();
};

export const clampStockfishElo = (elo: number | undefined) =>
  Math.round(
    Math.min(STOCKFISH_MAX_ELO, Math.max(STOCKFISH_FLOOR, elo ?? 1500))
  );

/** A custom game: any bot or Stockfish, any colour and position, not rated. */
export const customSession = (
  setup: CustomSetup,
  player: PlayerInfo,
  uid: string,
  now: string,
  random: () => number = Math.random
): PlaySession => {
  const bot = getLadderBot(setup.opponent);
  const color: PlayerColor =
    setup.color === "random"
      ? random() < 0.5
        ? "white"
        : "black"
      : setup.color;
  const elo = bot ? bot.elo : clampStockfishElo(setup.elo);
  return {
    v: 1,
    uid,
    mode: "custom",
    ...(bot ? { botId: bot.id } : {}),
    engine: bot ? bot.engine : "stockfish",
    opponentName: bot ? bot.name : `Stockfish ${elo}`,
    opponentElo: elo,
    playerColor: color,
    playerName: player.name,
    playerRating: player.rating,
    ...(setup.fen ? { startFen: setup.fen } : {}),
    moves: [],
    startedAt: now,
  };
};

/** Engines that can stand in for a bot when Maia is not downloaded. */
export const substituteEngines = (elo: number): EngineChoice[] =>
  elo >= STOCKFISH_FLOOR ? ["daro", "stockfish"] : ["daro"];

export const ENGINE_NAMES: Record<EngineChoice, string> = {
  daro: "Daro",
  maia: "Maia",
  stockfish: "Stockfish",
};

/** The engine for a session: the bot's own, or the chosen stand-in. */
export const createOpponent = (session: PlaySession): BotEngine => {
  const bot: LadderBot | undefined = session.botId
    ? getLadderBot(session.botId)
    : undefined;
  if (bot) {
    return createLadderBot(
      session.engine === bot.engine ? bot : { ...bot, engine: session.engine }
    );
  }
  return new StockfishBot({ id: "stockfish", moveTimeMs: 300 });
};
