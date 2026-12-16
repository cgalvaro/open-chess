import { Chess } from "chess.js";

/**
 * Where "Open in analysis" goes for a Lichess puzzle: the position the solver
 * faces, which is the puzzle's FEN after the opponent's first move. Falls back
 * to the stored FEN when that move cannot be played.
 */
export const puzzleAnalysisLink = (puzzle: {
  fen: string;
  moves: readonly string[];
}): { pathname: string; query: { fen: string } } => {
  let fen = puzzle.fen;
  const first = puzzle.moves[0];
  if (first) {
    try {
      const chess = new Chess(puzzle.fen);
      chess.move({
        from: first.slice(0, 2),
        to: first.slice(2, 4),
        promotion: first.slice(4, 5) || undefined,
      });
      fen = chess.fen();
    } catch {
      // Keep the stored position.
    }
  }
  return { pathname: "/analysis", query: { fen } };
};
