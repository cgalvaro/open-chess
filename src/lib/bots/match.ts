// Ladder rules as pure functions over stored game results.
//
// Rules:
// - Every ladder game stands alone. Winning one game against the current bot
//   beats it and unlocks the next. Draws and losses unlock nothing: the
//   player simply meets the current bot again.
// - A per-bot record (wins, draws, losses) counts every stored game against
//   the bot, ladder and friendly alike.
// - Colours alternate game by game against each bot; the first game ever
//   against a bot is played with White.
// - Ladder state is derived from all stored ladder games (any device, any
//   order), never kept as a running counter. Games from the best-of-three
//   era are read the same way: a bot is beaten when any stored game against
//   it was won, so earlier progress stays and nothing is migrated.

import type { StoredRecord } from "@/lib/storage/types";
import { LADDER, LadderBot } from "./ladder";

export type PlayerColor = "white" | "black";
/** Result from the player's point of view. */
export type LadderResult = "win" | "draw" | "loss";

/** One finished ladder game (collection "ladderGames"). Immutable. */
export interface LadderGame {
  v: 1;
  botId: string;
  /** Bot Elo when the game was played (the roster may change later). */
  botElo: number;
  playerColor: PlayerColor;
  result: LadderResult;
  /** When the game ended (ISO). */
  at: string;
  /** How it ended, for example "checkmate", "resignation", "timeout". */
  reason?: string;
  /** Half moves played. */
  plies?: number;
  /** uid of the saved game (src/lib/storage/games.ts), if it was saved. */
  gameUid?: string;
}

export const resultPoints = (result: LadderResult): number =>
  result === "win" ? 1 : result === "draw" ? 0.5 : 0;

export interface GameRecord {
  wins: number;
  draws: number;
  losses: number;
  games: number;
}

export type BotStatus = "locked" | "current" | "beaten";

export interface BotLadderState {
  bot: LadderBot;
  status: BotStatus;
  /** True when the player may play this bot (current or beaten). */
  playable: boolean;
  /** All games against this bot. */
  record: GameRecord;
  /** Number of the next game against this bot (1 for the first). */
  gameNumber: number;
  /** Colour the player gets in the next game against this bot. */
  nextColor: PlayerColor;
  /** When the bot was first beaten, the end of the first won game (ISO). */
  beatenAt?: string;
}

export interface LadderState {
  bots: BotLadderState[];
  /** The bot to play next: the first one not yet beaten. */
  currentId?: string;
  /** Number of bots beaten. */
  beaten: number;
  /** True when every bot is beaten. */
  complete: boolean;
}

type GameInput = LadderGame | StoredRecord<LadderGame>;

const unwrap = (g: GameInput): { id: string; game: LadderGame } =>
  "data" in g && g.data && typeof g.data === "object"
    ? { id: g.id, game: g.data }
    : { id: "", game: g as LadderGame };

const timeOf = (iso: unknown) => {
  const t = typeof iso === "string" ? Date.parse(iso) : NaN;
  return Number.isNaN(t) ? 0 : t;
};

const isValidGame = (g: LadderGame | null | undefined): g is LadderGame =>
  !!g &&
  typeof g.botId === "string" &&
  (g.result === "win" || g.result === "draw" || g.result === "loss") &&
  (g.playerColor === "white" || g.playerColor === "black");

/** Games sorted by time, then id, so every device derives the same state. */
export const sortLadderGames = (games: readonly GameInput[]) =>
  games
    .map(unwrap)
    .filter(({ game }) => isValidGame(game))
    .sort(
      (a, b) =>
        timeOf(a.game.at) - timeOf(b.game.at) ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    );

/**
 * The ladder state from stored games (records or plain games, any order,
 * possibly merged from several devices). Games against unknown bot ids are
 * ignored.
 */
export const deriveLadderState = (
  games: readonly GameInput[],
  roster: readonly LadderBot[] = LADDER
): LadderState => {
  const perBot = new Map<
    string,
    Omit<BotLadderState, "bot" | "status" | "playable">
  >();
  for (const bot of roster) {
    perBot.set(bot.id, {
      record: { wins: 0, draws: 0, losses: 0, games: 0 },
      gameNumber: 1,
      nextColor: "white",
    });
  }

  for (const { game } of sortLadderGames(games)) {
    const s = perBot.get(game.botId);
    if (!s) continue;
    s.record.games++;
    if (game.result === "win") {
      s.record.wins++;
      s.beatenAt ??= game.at;
    } else if (game.result === "draw") s.record.draws++;
    else s.record.losses++;
    s.nextColor = game.playerColor === "white" ? "black" : "white";
    s.gameNumber = s.record.games + 1;
  }

  let currentId: string | undefined;
  let beaten = 0;
  let previousBeaten = true;
  const bots = roster.map((bot): BotLadderState => {
    const s = perBot.get(bot.id)!;
    const isBeaten = s.record.wins > 0;
    let status: BotStatus;
    if (isBeaten) status = "beaten";
    else if (previousBeaten && currentId === undefined) {
      status = "current";
      currentId = bot.id;
    } else status = "locked";
    if (isBeaten) beaten++;
    previousBeaten = isBeaten;
    return { bot, status, playable: status !== "locked", ...s };
  });

  return { bots, currentId, beaten, complete: beaten === roster.length };
};
