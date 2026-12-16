/** Puzzle data types and the compact on disk format. */

/** A puzzle as the app uses it. */
export interface Puzzle {
  id: string;
  /** Position before the opponent's first move. */
  fen: string;
  /**
   * Solution line in UCI. The first move is played by the opponent and
   * creates the puzzle; the solver's first move is the second one.
   */
  moves: string[];
  rating: number;
  themes: string[];
  /** Lichess opening tags, for example "Sicilian_Defense". */
  openingTags: string[];
  /**
   * Other UCI moves accepted as the solver's first move, for puzzles made
   * from the owner's games where the engine rated several moves the same.
   * Only used when the solution is a single solver move.
   */
  altMoves?: string[];
}

/** One record in a band file: [id, fen4, moves, rating, themeIdx[], openingIdx[]]. */
export type PuzzleRecord = [
  id: string,
  fen4: string,
  moves: string,
  rating: number,
  themes: number[],
  openings: number[],
];

export interface PuzzleCount {
  key: string;
  count: number;
}

export interface PuzzleBandInfo {
  /** Lower rating bound of the band, for example 1200 for 1200..1299. */
  start: number;
  count: number;
  /** File name inside public/puzzles. */
  file: string;
}

export interface PuzzleIndex {
  version: 1;
  builtAt: string;
  source: string;
  total: number;
  bandSize: number;
  bands: PuzzleBandInfo[];
  /** Theme keys in index order, with counts. Band records refer to them by position. */
  themes: PuzzleCount[];
  /** Opening tags in index order, with counts. */
  openings: PuzzleCount[];
  filters: Record<string, number | string>;
}
