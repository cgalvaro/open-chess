import type { GameEval } from "./eval";

export interface Player {
  name: string;
  rating?: number;
  avatarUrl?: string;
  title?: string;
}

/** A saved game. The storage layer adds its own bookkeeping fields on top. */
export interface Game {
  id: number;
  pgn: string;
  event?: string;
  site?: string;
  date?: string;
  round?: string;
  white: Player;
  black: Player;
  result?: string;
  eval?: GameEval;
  termination?: string;
  timeControl?: string;
}

/** A game listed in the import dialog (its id is a string, unlike Game.id). */
export interface LoadedGame {
  id: string;
  pgn: string;
  white: Player;
  black: Player;
  date?: string;
  result?: string;
  timeControl?: string;
  url?: string;
  movesNb?: number;
}
