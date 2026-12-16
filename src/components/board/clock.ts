import type { Chess } from "chess.js";

export interface ClockParts {
  hours: number;
  minutes: number;
  seconds: number;
  /** The fraction digits read as a whole number (".05" is 5). */
  tenths: number;
}

/** Reads `[%clk H:MM:SS]` or `[%clk H:MM:SS.f]` out of a PGN comment. */
export const parseClockComment = (comment: string): ClockParts | undefined => {
  const m = /\[%clk\s+(\d+):(\d+):(\d+)(?:\.(\d+))?\]/.exec(comment);
  if (!m) return undefined;
  return {
    hours: Number(m[1]),
    minutes: Number(m[2]),
    seconds: Number(m[3]),
    tenths: m[4] === undefined ? 0 : Number(m[4]),
  };
};

/**
 * The clock of one side. On its own turn the comment on the position before
 * the opponent's last move (its own previous move) applies; on the other
 * side's turn the comment on the current position.
 */
export const clockFor = (
  game: Chess,
  color: string
): ClockParts | undefined => {
  let fen: string;
  if (game.turn() === color) {
    const history = game.history({ verbose: true });
    const last = history[history.length - 1];
    if (!last) return undefined;
    fen = last.before;
  } else {
    fen = game.fen();
  }
  const comment = game.getComments().find((c) => c.fen === fen)?.comment;
  return comment ? parseClockComment(comment) : undefined;
};
