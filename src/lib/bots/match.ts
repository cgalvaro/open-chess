// Ladder match rules as pure functions over stored game results.
//
// Rules:
// - The player meets each bot in best-of-three matches. Draws count half.
// - Within the first three games a match ends as soon as one side has 2
//   points, or after game three when the scores differ.
// - Tied after three games (1.5 to 1.5): one more game, again and again,
//   until a game is decisive (the decider is replayed).
// - Winning a match beats the bot and unlocks the next one. Losing a match
//   starts a new match against the same bot.
// - Colours alternate game by game against each bot; the first game ever
//   against a bot is played with White.
// - Ladder state is derived from all stored ladder games (any device, any
//   order), never kept as a running counter.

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

export type MatchOutcome = "won" | "lost";

export interface MatchState {
  /** 1 for the first match against this bot. */
  number: number;
  results: LadderResult[];
  playerScore: number;
  botScore: number;
  /** "decider" once the match was tied after three games. */
  phase: "regular" | "decider";
  /** Set when the match is over. */
  outcome?: MatchOutcome;
}

const emptyMatch = (number: number): MatchState => ({
  number,
  results: [],
  playerScore: 0,
  botScore: 0,
  phase: "regular",
});

/** Outcome of a match from its results so far, or undefined if still open. */
export const matchOutcome = (
  results: readonly LadderResult[]
): MatchOutcome | undefined => {
  let player = 0;
  let bot = 0;
  for (let i = 0; i < results.length; i++) {
    const p = resultPoints(results[i]);
    player += p;
    bot += 1 - p;
    const games = i + 1;
    if (games <= 3) {
      if (player >= 2 && player > bot) return "won";
      if (bot >= 2 && bot > player) return "lost";
      if (games === 3 && player !== bot) return player > bot ? "won" : "lost";
    } else if (player !== bot) {
      return player > bot ? "won" : "lost";
    }
  }
  return undefined;
};

/** Adds one game to an open match and returns the new match state. */
export const addToMatch = (
  match: MatchState,
  result: LadderResult
): MatchState => {
  const results = [...match.results, result];
  const p = resultPoints(result);
  const playerScore = match.playerScore + p;
  const botScore = match.botScore + (1 - p);
  const outcome = matchOutcome(results);
  return {
    number: match.number,
    results,
    playerScore,
    botScore,
    phase:
      results.length > 3 || (results.length === 3 && !outcome)
        ? "decider"
        : "regular",
    outcome,
  };
};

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
  matchesWon: number;
  matchesLost: number;
  /** The match in progress, or a fresh one when the last match ended. */
  match: MatchState;
  /** Colour the player gets in the next game against this bot. */
  nextColor: PlayerColor;
  /** When the bot was first beaten (ISO). */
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
      matchesWon: 0,
      matchesLost: 0,
      match: emptyMatch(1),
      nextColor: "white",
    });
  }

  for (const { game } of sortLadderGames(games)) {
    const s = perBot.get(game.botId);
    if (!s) continue;
    s.record.games++;
    if (game.result === "win") s.record.wins++;
    else if (game.result === "draw") s.record.draws++;
    else s.record.losses++;
    s.nextColor = game.playerColor === "white" ? "black" : "white";
    const match = addToMatch(s.match, game.result);
    if (match.outcome === "won") {
      s.matchesWon++;
      s.beatenAt ??= game.at;
      s.match = emptyMatch(match.number + 1);
    } else if (match.outcome === "lost") {
      s.matchesLost++;
      s.match = emptyMatch(match.number + 1);
    } else {
      s.match = match;
    }
  }

  let currentId: string | undefined;
  let beaten = 0;
  let previousBeaten = true;
  const bots = roster.map((bot): BotLadderState => {
    const s = perBot.get(bot.id)!;
    const isBeaten = s.matchesWon > 0;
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

/** "1.5 to 0.5", for a status line. */
export const formatMatchScore = (
  match: Pick<MatchState, "playerScore" | "botScore">
) => `${formatPoints(match.playerScore)} to ${formatPoints(match.botScore)}`;

const formatPoints = (x: number) =>
  Number.isInteger(x) ? String(x) : `${Math.floor(x)}.5`;
