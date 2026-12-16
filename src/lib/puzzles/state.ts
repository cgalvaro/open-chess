import { Chess } from "chess.js";
import { parseUci, toUci, type UciMove } from "./san";
import type { Puzzle } from "./types";

/**
 * The puzzle state machine as pure functions. Nothing here mutates its input:
 * every step returns a new state.
 *
 * Flow: startPuzzle plays the opponent's first move. The solver then calls
 * applyUserMove with each move. A correct move is followed by the opponent's
 * scripted reply until the line ends. A wrong move leaves the position
 * unchanged and counts as a mistake; the solver may try again.
 */

export interface MoveSquares {
  from: string;
  to: string;
  uci: string;
}

export interface PuzzleState {
  puzzle: Puzzle;
  /** Current position. */
  fen: string;
  /** Index into puzzle.moves of the next move to be played. */
  step: number;
  /** The colour the solver plays. */
  userColor: "w" | "b";
  solved: boolean;
  /** Wrong moves so far. */
  mistakes: number;
  /** Hints requested so far. */
  hints: number;
  /** The last move played on the board, by either side. */
  lastMove?: MoveSquares;
}

export type UserMoveKind =
  /** Right move, the line continues. */
  | "correct"
  /** Right move and the puzzle is complete. */
  | "solved"
  /** Legal but not the solution. */
  | "wrong"
  /** Not a legal move here (or the puzzle is already solved). Nothing changes. */
  | "illegal";

export interface UserMoveResult {
  kind: UserMoveKind;
  state: PuzzleState;
  /** The solver's move in SAN, when it was played. */
  san?: string;
  /** The opponent's scripted reply, when one followed. */
  reply?: MoveSquares & { san: string };
  /** FEN after the solver's move and before the reply, for animation. */
  fenAfterUserMove?: string;
}

const squares = (uci: string): MoveSquares => {
  const m = parseUci(uci);
  return { from: m.from, to: m.to, uci };
};

const sameMove = (a: UciMove, b: UciMove) =>
  a.from === b.from &&
  a.to === b.to &&
  (a.promotion ?? "").toLowerCase() === (b.promotion ?? "").toLowerCase();

const normalizeInput = (move: string | UciMove): UciMove =>
  typeof move === "string"
    ? parseUci(move)
    : { ...move, promotion: move.promotion?.toLowerCase() };

/**
 * Applies the opponent's first move and returns the position the solver faces.
 * Throws when the puzzle data is not playable.
 */
export const startPuzzle = (puzzle: Puzzle): PuzzleState => {
  const chess = new Chess(puzzle.fen);
  const first = squares(puzzle.moves[0]);
  chess.move(parseUci(first.uci));
  return {
    puzzle,
    fen: chess.fen(),
    step: 1,
    userColor: chess.turn(),
    solved: false,
    mistakes: 0,
    hints: 0,
    lastMove: first,
  };
};

/** The solution move the solver should play next, or undefined when finished. */
export const expectedMove = (state: PuzzleState): MoveSquares | undefined =>
  state.solved || state.step >= state.puzzle.moves.length
    ? undefined
    : squares(state.puzzle.moves[state.step]);

/**
 * Checks and plays one move by the solver. Accepts UCI ("e2e4", "e7e8q") or
 * { from, to, promotion }. Any legal move that delivers checkmate counts as
 * correct and ends the puzzle, even when it differs from the stored solution.
 */
export const applyUserMove = (
  state: PuzzleState,
  input: string | UciMove
): UserMoveResult => {
  const expected = expectedMove(state);
  if (!expected) return { kind: "illegal", state };
  const move = normalizeInput(input);
  const chess = new Chess(state.fen);
  let played;
  try {
    played = chess.move(move);
  } catch {
    return { kind: "illegal", state };
  }
  const playedUci = toUci({
    from: played.from,
    to: played.to,
    promotion: played.promotion,
  });
  const isMate = chess.isCheckmate();
  const isAlternative =
    state.step === 1 &&
    state.puzzle.moves.length === 2 &&
    (state.puzzle.altMoves ?? []).some((alt) =>
      sameMove(parseUci(playedUci), parseUci(alt))
    );
  const matchesSolution =
    isAlternative || sameMove(parseUci(playedUci), parseUci(expected.uci));

  if (!matchesSolution && !isMate) {
    return {
      kind: "wrong",
      san: played.san,
      state: { ...state, mistakes: state.mistakes + 1 },
    };
  }

  const fenAfterUserMove = chess.fen();
  const userSquares = squares(playedUci);
  const nextStep = state.step + 1;
  if (isMate || nextStep >= state.puzzle.moves.length) {
    return {
      kind: "solved",
      san: played.san,
      fenAfterUserMove,
      state: {
        ...state,
        fen: fenAfterUserMove,
        step: Math.max(nextStep, state.puzzle.moves.length),
        solved: true,
        lastMove: userSquares,
      },
    };
  }

  const replyUci = state.puzzle.moves[nextStep];
  const replyMove = chess.move(parseUci(replyUci));
  const reply = { ...squares(replyUci), san: replyMove.san };
  const finishedAfterReply = nextStep + 1 >= state.puzzle.moves.length;
  return {
    kind: "correct",
    san: played.san,
    reply,
    fenAfterUserMove,
    state: {
      ...state,
      fen: chess.fen(),
      step: nextStep + 1,
      // A puzzle whose line ends on the opponent's reply is complete too.
      solved: finishedAfterReply,
      lastMove: reply,
    },
  };
};

/** Records a hint and returns the move to suggest. */
export const useHint = (
  state: PuzzleState
): { state: PuzzleState; move?: MoveSquares } => {
  const move = expectedMove(state);
  if (!move) return { state };
  return { state: { ...state, hints: state.hints + 1 }, move };
};

export const isSolved = (state: PuzzleState): boolean => state.solved;

/** True once the solver has played any wrong move. */
export const isFailed = (state: PuzzleState): boolean => state.mistakes > 0;

/** Solved without a wrong move and without hints. */
export const isClean = (state: PuzzleState): boolean =>
  state.solved && state.mistakes === 0 && state.hints === 0;

export type PuzzleOutcome = "in-progress" | "solved" | "failed";

/** "failed" as soon as a wrong move is made, "solved" only for a clean solve. */
export const puzzleOutcome = (state: PuzzleState): PuzzleOutcome =>
  state.mistakes > 0 ? "failed" : state.solved ? "solved" : "in-progress";

/**
 * Gives up: plays out the rest of the stored solution and returns the moves in
 * SAN, for a "show solution" screen. The state is marked solved with a mistake.
 */
export const revealSolution = (
  state: PuzzleState
): { state: PuzzleState; moves: { uci: string; san: string }[] } => {
  const chess = new Chess(state.fen);
  const moves: { uci: string; san: string }[] = [];
  for (let i = state.step; i < state.puzzle.moves.length; i++) {
    const uci = state.puzzle.moves[i];
    moves.push({ uci, san: chess.move(parseUci(uci)).san });
  }
  const last = state.puzzle.moves[state.puzzle.moves.length - 1];
  return {
    moves,
    state: {
      ...state,
      fen: chess.fen(),
      step: state.puzzle.moves.length,
      solved: true,
      mistakes: Math.max(1, state.mistakes),
      lastMove: squares(last),
    },
  };
};
