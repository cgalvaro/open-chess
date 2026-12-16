import { Chess, DEFAULT_POSITION } from "chess.js";
import { IllegalMoveError, InvalidFenError } from "./errors";
import { MoveInput, PromotionPiece, TreeMove } from "./types";

export const STARTING_FEN: string = DEFAULT_POSITION;

const UCI_REGEX = /^([a-h][1-8])([a-h][1-8])([qrbnQRBN])?$/;

/** Validates a FEN with chess.js and returns it as chess.js writes it. */
export const normalizeFen = (fen: string): string => {
  try {
    return new Chess(fen.trim()).fen();
  } catch (error) {
    throw new InvalidFenError(
      fen,
      error instanceof Error ? error.message : undefined
    );
  }
};

/** Half-moves since the standard game start, from the FEN move counters. */
export const plyFromFen = (fen: string): number => {
  const parts = fen.trim().split(/\s+/);
  const fullMove = Math.max(1, parseInt(parts[5] ?? "1", 10) || 1);
  return (fullMove - 1) * 2 + (parts[1] === "b" ? 1 : 0);
};

export const moveNumberOfPly = (ply: number): number => Math.ceil(ply / 2);

/** True when the move that produced this ply was played by white. */
export const isWhitePly = (ply: number): boolean => ply % 2 === 1;

export const isUciMove = (move: string): boolean => UCI_REGEX.test(move);

const describeInput = (input: MoveInput): string =>
  typeof input === "string"
    ? input
    : `${input.from}${input.to}${input.promotion ?? ""}`;

/**
 * Plays one move on a FEN with chess.js. Accepts SAN ("Nf3", "e8=Q"),
 * UCI ("g1f3", "e7e8q") or a { from, to, promotion } object.
 * Throws IllegalMoveError when the move is not legal.
 * A board passed in is left on the position after the move.
 */
export const applyMove = (
  fen: string,
  input: MoveInput,
  /** Optional reusable board, reloaded only when it is not already at fen. */
  board?: Chess
): { move: TreeMove; fen: string } => {
  let chess: Chess;
  try {
    if (board) {
      if (board.fen() !== fen) board.load(fen);
      chess = board;
    } else {
      chess = new Chess(fen);
    }
  } catch {
    throw new InvalidFenError(fen);
  }

  let arg: string | { from: string; to: string; promotion?: string };
  if (typeof input === "string") {
    const trimmed = input.trim();
    const uci = UCI_REGEX.exec(trimmed);
    arg = uci
      ? { from: uci[1], to: uci[2], promotion: uci[3]?.toLowerCase() }
      : trimmed;
  } else {
    arg = {
      from: input.from,
      to: input.to,
      promotion: input.promotion?.toLowerCase(),
    };
  }

  try {
    const played = chess.move(arg);
    const promotion = played.promotion as PromotionPiece | undefined;
    return {
      move: {
        san: played.san,
        uci: played.from + played.to + (promotion ?? ""),
        from: played.from,
        to: played.to,
        ...(promotion ? { promotion } : {}),
      },
      fen: played.after,
    };
  } catch {
    throw new IllegalMoveError(fen, describeInput(input));
  }
};
