/** Opening explorer types and the compact chunk format. */

/** One move in a chunk: [uci, games, whiteWins, draws, blackWins, avgRating, lastYear]. */
export type ChunkMoveRow = [
  uci: string,
  games: number,
  white: number,
  draws: number,
  black: number,
  avgRating: number,
  lastYear: number,
];

/** A chunk file: position id (see positionId) to its moves, most played first. */
export type ChunkFile = Record<string, ChunkMoveRow[]>;

export interface ExplorerIndex {
  version: 1;
  builtAt: string;
  source: string;
  files: number;
  firstFile: string;
  lastFile: string;
  gamesSeen: number;
  /** Games that passed the filters, after removing duplicates. */
  gamesKept: number;
  filters: {
    minRating: number;
    maxRating: number;
    minPlies: number;
    maxPly: number;
    minGamesPerPosition: number;
  };
  positions: number;
  moves: number;
  /** The data is split into 2^bits chunks addressed by hash (see key.ts). */
  bits: number;
  chunks: number;
  bytes: number;
  maxChunkBytes: number;
}

/** Percentages that always add up to 100. */
export interface ResultSplit {
  white: number;
  draws: number;
  black: number;
}

export interface ExplorerMove {
  uci: string;
  san: string;
  games: number;
  whiteWins: number;
  draws: number;
  blackWins: number;
  /** Share of the position's games that played this move, 0 to 100, integer. */
  sharePct: number;
  /** Results as whole percentages that add up to 100. */
  resultPct: ResultSplit;
  /** Mean rating of the players in the games. */
  avgRating: number;
  /** Year of the most recent game. */
  lastYear: number;
}

export interface ExplorerPosition {
  /** Normalised position key. */
  key: string;
  /** Games that reached the position. */
  games: number;
  whiteWins: number;
  draws: number;
  blackWins: number;
  resultPct: ResultSplit;
  /** Sorted by games, most played first. */
  moves: ExplorerMove[];
}

/** A move in the user's own games, with results from the user's point of view. */
export interface UserExplorerMove {
  uci: string;
  san: string;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  sharePct: number;
  /** Results as whole percentages that add up to 100. */
  resultPct: { wins: number; draws: number; losses: number };
  /** True when the user played this move in at least one of those games. */
  byUser: boolean;
  /** How many of those games had the user playing this move. */
  userGames: number;
  /** ISO date (YYYY-MM-DD, or as saved) of the most recent game, if known. */
  lastDate?: string;
}

export interface UserExplorerPosition {
  key: string;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  resultPct: { wins: number; draws: number; losses: number };
  moves: UserExplorerMove[];
}
