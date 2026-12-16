/** Diagram positions drawn beside the next step on Home. */
export const POSITIONS = {
  start: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
  /** Back-rank motif: White to play Rd8 mate. */
  backRank: "6k1/5ppp/8/8/8/1q6/5PPP/3R2K1 w - - 0 1",
  italian:
    "r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
  /** A quiet middlegame for the ladder. */
  middlegame:
    "r2q1rk1/pp2bppp/2n1pn2/3p4/2PP4/2N1PN2/PP3PPP/R2QKB1R w KQ - 0 9",
} as const;
