import type { Puzzle, PuzzleIndex, PuzzleRecord } from "./types";

/** Counters appended again when a stored FEN is restored. */
const FEN_COUNTERS = " 0 1";

/** Drops the halfmove clock and move number, which puzzles do not need. */
export const shortenFen = (fen: string): string =>
  fen.trim().split(/\s+/).slice(0, 4).join(" ");

export const restoreFen = (fen4: string): string => fen4 + FEN_COUNTERS;

export const decodeRecord = (
  record: PuzzleRecord,
  index: PuzzleIndex
): Puzzle => ({
  id: record[0],
  fen: restoreFen(record[1]),
  moves: record[2].split(" "),
  rating: record[3],
  themes: record[4].map((i) => index.themes[i].key),
  openingTags: record[5].map((i) => index.openings[i].key),
});

export const decodeBand = (
  records: PuzzleRecord[],
  index: PuzzleIndex
): Puzzle[] => records.map((record) => decodeRecord(record, index));
