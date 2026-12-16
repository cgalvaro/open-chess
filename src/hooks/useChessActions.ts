// Board actions on a chess.js atom (spec A09 section 5). Every action that
// changes the game writes a new Chess object, so jotai readers and the React
// Compiler see the change by identity; the current object is never mutated.
import { Chess, type Move } from "chess.js";
import { useStore, type PrimitiveAtom } from "jotai";
import { getGameFromPgn, setGameHeaders } from "@/lib/chess";
import { playMoveSound, playSoundFromMove } from "@/lib/sounds";
import type { Player } from "@/types/game";

export interface resetGameParams {
  fen?: string;
  white?: Player;
  black?: Player;
  noHeaders?: boolean;
}

/**
 * A new game equal to `source`: same headers, starting position, moves and
 * comments. A game without moves is rebuilt from its position and headers,
 * because chess.js would read the result token of its PGN as a move.
 */
const copyGame = (source: Chess): Chess => {
  if (source.history().length > 0) {
    const copy = new Chess();
    copy.loadPgn(source.pgn());
    return copy;
  }
  const copy = new Chess(source.fen());
  for (const [key, value] of Object.entries(source.getHeaders())) {
    if (typeof value === "string") copy.setHeader(key, value);
  }
  const comment = source.getComment();
  if (comment) copy.setComment(comment);
  return copy;
};

/** Takes every move back, keeping headers: the game's starting position. */
const rewind = (game: Chess): Chess => {
  while (game.undo()) {
    // keep undoing until the history is empty
  }
  return game;
};

export const useChessActions = (chessAtom: PrimitiveAtom<Chess>) => {
  const store = useStore();
  const current = () => store.get(chessAtom);
  const write = (game: Chess) => store.set(chessAtom, game);

  const setPgn = (pgn: string): void => {
    const game = new Chess();
    game.loadPgn(pgn);
    write(game);
  };

  const reset = (params?: resetGameParams): void => {
    const game = new Chess(params?.fen);
    if (!params?.noHeaders) setGameHeaders(game, params);
    write(game);
  };

  const playMove = (params: {
    from: string;
    to: string;
    promotion?: string;
    comment?: string;
  }): Move | null => {
    const game = copyGame(current());
    let move: Move | null;
    try {
      move = game.move({
        from: params.from,
        to: params.to,
        promotion: params.promotion,
      });
    } catch {
      move = null;
    }
    void playSoundFromMove(move);
    if (!move) return null;
    if (params.comment) game.setComment(params.comment);
    write(game);
    return move;
  };

  const undoMove = (): void => {
    const game = copyGame(current());
    const undone = game.undo();
    write(game);
    if (undone) void playSoundFromMove(undone);
  };

  const goToMove = (moveIdx: number, fullGame: Chess): void => {
    const moves = fullGame.history({ verbose: true });
    if (moveIdx < 0 || moveIdx > moves.length) return;
    const game = copyGame(fullGame);
    for (let i = moves.length; i > moveIdx; i -= 1) game.undo();
    write(game);
    const takenOff = moves[moveIdx];
    if (takenOff) void playSoundFromMove(takenOff);
    else void playMoveSound();
  };

  const resetToStartingPosition = (pgn?: string): void => {
    const game = pgn ? getGameFromPgn(pgn) : copyGame(current());
    write(rewind(game));
  };

  const addMoves = (moves: string[]): void => {
    const game = copyGame(current());
    let last: Move | undefined;
    for (const move of moves) last = game.move(move);
    write(game);
    if (last) void playSoundFromMove(last);
  };

  return {
    setPgn,
    reset,
    playMove,
    undoMove,
    goToMove,
    resetToStartingPosition,
    addMoves,
  };
};
