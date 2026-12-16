import { atom } from "jotai";
import { Chess } from "chess.js";

/** The position on the puzzle board. */
export const puzzleGameAtom = atom(new Chess());

export interface PuzzleSessionStats {
  /** Puzzles finished this session. */
  done: number;
  /** Clean solves this session. */
  solved: number;
  /** Clean solves in a row. */
  streak: number;
  best: number;
}

/** Lives until the page reloads: the current sitting, not stored. */
export const puzzleSessionAtom = atom<PuzzleSessionStats>({
  done: 0,
  solved: 0,
  streak: 0,
  best: 0,
});
