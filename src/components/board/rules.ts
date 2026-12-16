import { Chess, type Move, type Square } from "chess.js";

/** `true`: both sides, a colour letter: that side, absent or false: nobody. */
export type CanPlay = boolean | "w" | "b" | undefined;

export interface MoveParams {
  from: string;
  to: string;
  promotion?: string;
}

/** Whether the user may pick up the piece with this code ("wP", "bK"). */
export const isPlayablePiece = (
  piece: string,
  rules: { interactive: boolean; canPlay: CanPlay; gameOver: boolean }
): boolean => {
  if (!rules.interactive || rules.gameOver) return false;
  if (rules.canPlay === true) return true;
  return !!rules.canPlay && rules.canPlay === piece[0];
};

/** Legal moves of the piece on `from` (none for an empty square). */
export const legalMovesFrom = (game: Chess, from: string): Move[] =>
  game.moves({ square: from as Square, verbose: true });

/** A pawn move to the last rank, with a legal promotion. */
export const isPromotionMove = (
  game: Chess,
  from: string,
  to: string
): boolean => {
  const piece = game.get(from as Square);
  if (!piece || piece.type !== "p") return false;
  return legalMovesFrom(game, from).some((m) => m.to === to && !!m.promotion);
};

/**
 * Plays the move on a copy of the game: the legal chess.js move, or null when
 * it is illegal. The game itself is never touched.
 */
export const validateMove = (game: Chess, params: MoveParams): Move | null => {
  try {
    return new Chess(game.fen()).move({
      from: params.from,
      to: params.to,
      promotion: params.promotion,
    });
  } catch {
    return null;
  }
};

/** The square of the king of the side to move, when it is in check. */
export const checkedKingSquare = (game: Chess): string | undefined => {
  if (!game.inCheck()) return undefined;
  const side = game.turn();
  for (const row of game.board()) {
    for (const cell of row) {
      if (cell && cell.type === "k" && cell.color === side) return cell.square;
    }
  }
  return undefined;
};

/** Screen reader text: the last move and whose turn it is, or the result. */
export const liveStatus = (game: Chess, lastSan?: string): string => {
  const prefix = lastSan ? `Last move ${lastSan}. ` : "";
  const turn = game.turn() === "w" ? "White" : "Black";
  if (game.isCheckmate()) {
    return `${prefix}Checkmate. ${turn === "White" ? "Black" : "White"} wins.`;
  }
  if (game.isDraw()) return `${prefix}Draw.`;
  return `${prefix}${turn} to move${game.inCheck() ? ", in check" : ""}.`;
};

/** A SAN move as from, to and promotion, read on a copy of the game. */
export const sanToParams = (game: Chess, san: string): MoveParams | null => {
  try {
    const m = new Chess(game.fen()).move(san);
    return { from: m.from, to: m.to, promotion: m.promotion };
  } catch {
    return null;
  }
};

/**
 * The position with `color` to move, for premoves: the opponent's turn is
 * handed over so the moves of the waiting side can be listed. En passant is
 * dropped (it belongs to the real turn). Null when the position is unusable.
 */
export const premoveGame = (game: Chess, color: "w" | "b"): Chess | null => {
  const parts = game.fen().split(" ");
  if (parts.length < 6) return null;
  parts[1] = color;
  parts[3] = "-";
  try {
    return new Chess(parts.join(" "));
  } catch {
    return null;
  }
};
