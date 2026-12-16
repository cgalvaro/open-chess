// The game in progress against a bot, as plain data. Pure functions only:
// storage lives in sessionStore.ts, React in useBotGame.ts. See docs/PLAY.md.

import { Chess, DEFAULT_POSITION } from "chess.js";
import type { LadderResult, PlayerColor } from "@/lib/bots";

/**
 * - ladder: the current opponent; counts for the match and the rating.
 * - friendly: a beaten opponent again; counts for the rating only.
 * - custom: any bot or Stockfish, any colour or position; not rated.
 */
export type PlayMode = "ladder" | "friendly" | "custom";

/** The engine that answers. A Maia bot may be swapped for Daro or Stockfish. */
export type EngineChoice = "daro" | "maia" | "stockfish";

export interface SessionEnd {
  result: LadderResult;
  /** "checkmate", "resignation", "stalemate", "threefold repetition", ... */
  reason: string;
  at: string;
}

/** What the end of the game produced, kept so a reload shows the same recap. */
export interface SessionOutcome {
  /** Local id of the saved game, for the Review link. */
  savedGameId?: number;
  ratingBefore?: number;
  ratingAfter?: number;
  /** "won" or "lost" when this game decided the ladder match. */
  matchOutcome?: "won" | "lost";
  newlyBeaten?: boolean;
  /** Results of the match after this game (open match only). */
  matchResults?: LadderResult[];
  playerScore?: number;
  botScore?: number;
}

export interface PlaySession {
  v: 1;
  /** Uid of the saved game and id of the ladder record: idempotence key. */
  uid: string;
  mode: PlayMode;
  /** Ladder bot behind the opponent (persona, repertoire). Missing for plain Stockfish. */
  botId?: string;
  /** Engine that plays the moves. */
  engine: EngineChoice;
  opponentName: string;
  opponentElo: number;
  playerColor: PlayerColor;
  playerName: string;
  /** Play rating when the game started, for the PGN header. */
  playerRating?: number;
  /** Set when the game did not start from the usual position. */
  startFen?: string;
  /** Moves from the start, in UCI. */
  moves: string[];
  /** Ladder games: the match and the game inside it. */
  matchNumber?: number;
  gameNumber?: number;
  startedAt: string;
  end?: SessionEnd;
  outcome?: SessionOutcome;
  /** True once the game, the rating and the activity are all stored. */
  finalized?: boolean;
}

/** Replays a session's moves. Unknown or illegal moves stop the replay. */
export const restoreGame = (
  session: Pick<PlaySession, "startFen" | "moves">
) => {
  const chess = new Chess(session.startFen || DEFAULT_POSITION);
  for (const uci of session.moves) {
    try {
      chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      });
    } catch {
      break;
    }
  }
  return chess;
};

/** The game's moves in UCI, from its starting position. */
export const uciMoves = (chess: Chess): string[] =>
  chess.history({ verbose: true }).map((m) => m.lan);

const sideOf = (color: PlayerColor) => (color === "white" ? "w" : "b");

/**
 * How the game ended, from the player's point of view, or undefined while it
 * goes on. Resignation is passed in; draws by rule come from chess.js.
 */
export const detectEnd = (
  chess: Chess,
  playerColor: PlayerColor,
  resigned = false,
  at: string = new Date().toISOString()
): SessionEnd | undefined => {
  if (resigned) return { result: "loss", reason: "resignation", at };
  if (chess.isCheckmate()) {
    const loser = chess.turn();
    return {
      result: loser === sideOf(playerColor) ? "loss" : "win",
      reason: "checkmate",
      at,
    };
  }
  const draw = (reason: string): SessionEnd => ({ result: "draw", reason, at });
  if (chess.isStalemate()) return draw("stalemate");
  if (chess.isInsufficientMaterial()) return draw("insufficient material");
  if (chess.isThreefoldRepetition()) return draw("threefold repetition");
  if (chess.isDraw()) return draw("fifty-move rule");
  return undefined;
};

/** "You won by checkmate", "Draw by stalemate", "You resigned". */
export const endSentence = (end: SessionEnd, opponentName: string): string => {
  if (end.result === "draw") return `Draw by ${end.reason}`;
  if (end.reason === "resignation") {
    return end.result === "loss" ? "You resigned" : `${opponentName} resigned`;
  }
  return end.result === "win"
    ? `You won by ${end.reason}`
    : `${opponentName} won by ${end.reason}`;
};

const pgnDate = (iso: string) => iso.slice(0, 10).replace(/-/g, ".");

/** PGN headers of a finished (or abandoned) game, in the usual order. */
export const pgnHeaders = (
  session: PlaySession,
  end: SessionEnd | undefined
): [string, string][] => {
  const player = { name: session.playerName, elo: session.playerRating };
  const bot = { name: session.opponentName, elo: session.opponentElo };
  const [white, black] =
    session.playerColor === "white" ? [player, bot] : [bot, player];

  let event = "Open Chess";
  let round = "-";
  if (session.mode === "ladder") {
    event = `Open Chess ladder, ${session.opponentName} match ${session.matchNumber ?? 1}`;
    round = `${session.matchNumber ?? 1}.${session.gameNumber ?? 1}`;
  } else if (session.mode === "friendly") {
    event = `Open Chess friendly game against ${session.opponentName}`;
  } else {
    event = "Open Chess custom game";
  }

  let result = "*";
  let termination: string | undefined;
  if (end) {
    const playerWhite = session.playerColor === "white";
    if (end.result === "draw") result = "1/2-1/2";
    else if ((end.result === "win") === playerWhite) result = "1-0";
    else result = "0-1";
    const winner = end.result === "win" ? player.name : bot.name;
    termination =
      end.result === "draw"
        ? `Draw by ${end.reason}`
        : `${winner} won by ${end.reason}`;
  }

  const headers: [string, string][] = [
    ["Event", event],
    ["Site", "Open Chess"],
    ["Date", pgnDate(session.startedAt)],
    ["Round", round],
    ["White", white.name],
    ["Black", black.name],
    ["Result", result],
  ];
  if (white.elo) headers.push(["WhiteElo", String(Math.round(white.elo))]);
  if (black.elo) headers.push(["BlackElo", String(Math.round(black.elo))]);
  if (termination) headers.push(["Termination", termination]);
  return headers;
};

/** The finished game as a chess.js game with its headers, ready to save. */
export const finishedGame = (session: PlaySession): Chess => {
  const chess = restoreGame(session);
  for (const [key, value] of pgnHeaders(session, session.end)) {
    chess.setHeader(key, value);
  }
  return chess;
};

/** A stable 32-bit seed per game and ply, so a reload replays the same choice. */
export const moveSeed = (uid: string, ply: number): number => {
  let h = 2166136261;
  for (let i = 0; i < uid.length; i++) {
    h ^= uid.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) + ply * 2654435761) >>> 0;
};

/**
 * True when a bot reply that just arrived may still be played: the request
 * was not cancelled, the game has not ended meanwhile (resigned while the bot
 * was thinking) and it was asked for the moves still on the board.
 */
export const botReplyApplies = (
  session: PlaySession | undefined,
  aborted: boolean,
  requestedMoves: readonly string[]
): boolean =>
  !aborted &&
  !!session &&
  !session.end &&
  session.moves.join(" ") === requestedMoves.join(" ");

/** Whose turn it is, as the player's colour name. */
export const turnColor = (chess: Chess): PlayerColor =>
  chess.turn() === "w" ? "white" : "black";

/** Accepts only well-formed stored sessions (older shapes are dropped). */
export const isPlaySession = (value: unknown): value is PlaySession => {
  if (!value || typeof value !== "object") return false;
  const s = value as Partial<PlaySession>;
  return (
    s.v === 1 &&
    typeof s.uid === "string" &&
    (s.mode === "ladder" || s.mode === "friendly" || s.mode === "custom") &&
    (s.playerColor === "white" || s.playerColor === "black") &&
    Array.isArray(s.moves) &&
    typeof s.opponentName === "string" &&
    typeof s.opponentElo === "number"
  );
};
