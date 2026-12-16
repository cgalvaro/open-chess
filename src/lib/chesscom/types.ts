import type { PortableGame } from "@/lib/storage/games";

/** Time classes chess.com reports for a game. */
export type ChessComTimeClass = "daily" | "rapid" | "blitz" | "bullet";

export interface ChessComRawPlayer {
  username: string;
  rating?: number;
  result?: string;
  title?: string;
}

/** One game as returned by /pub/player/{username}/games/{yyyy}/{mm}. */
export interface ChessComRawGame {
  url?: string;
  pgn?: string;
  time_control?: string;
  end_time?: number;
  rated?: boolean;
  time_class?: string;
  rules?: string;
  uuid?: string;
  white?: ChessComRawPlayer;
  black?: ChessComRawPlayer;
  eco?: string;
  accuracies?: { white?: number; black?: number };
}

export type ChessComOwnerResult = "win" | "loss" | "draw";
export type ChessComColor = "white" | "black";

/**
 * A chess.com game in the shape the app stores and syncs. It is a normal
 * portable game plus a few extra fields, so every existing screen can read
 * it and nothing needs to know about chess.com.
 */
export interface ChessComSavedGame extends PortableGame {
  source: "chesscom";
  url?: string;
  chessComUuid?: string;
  timeClass?: ChessComTimeClass;
  rated?: boolean;
  /** When the game ended, ISO string (UTC). */
  endTime?: string;
  eco?: string;
  ecoUrl?: string;
  /** Side the account owner played, when the username matched a player. */
  ownerColor?: ChessComColor;
  /** Result from the owner's point of view. */
  ownerResult?: ChessComOwnerResult;
  ownerRating?: number;
  opponentRating?: number;
  accuracies?: { white?: number; black?: number };
  ownerAccuracy?: number;
}

export type ChessComErrorCode =
  | "invalid-username"
  | "not-found"
  | "rate-limited"
  | "http"
  | "network"
  | "invalid-response";

export class ChessComError extends Error {
  readonly code: ChessComErrorCode;
  readonly status?: number;
  constructor(code: ChessComErrorCode, message: string, status?: number) {
    super(message);
    this.name = "ChessComError";
    this.code = code;
    this.status = status;
  }
}

export interface ChessComClientOptions {
  /** Injectable for tests. Defaults to the global fetch. */
  fetch?: typeof fetch;
  signal?: AbortSignal;
  /** Injectable so tests do not wait. */
  sleep?: (ms: number) => Promise<void>;
  /** Retries after a 429 or 5xx answer. Default 3. */
  maxRetries?: number;
}
