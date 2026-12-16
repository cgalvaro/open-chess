// The two rating scales of the bots.
//
// - Labels (every Elo the ladder shows, the bot's `elo`, the player's play
//   rating, seeded from chess.com) are on the chess.com rapid scale.
// - Engines take the engine scale: Stockfish's UCI_Elo at 100 ms per move,
//   the scale the Daro levels and the Maia-2 map were calibrated on
//   (src/lib/engines/daro/README.md, docs/BOTS.md "Elo scale").
//
// CHESSCOM_ENGINE_MAP links them. It was measured by play quality: Daro
// levels played themselves (like a chess.com pairing of two equal ratings),
// every position was evaluated by native Stockfish at the review depth, and
// the players' average centipawn loss in playable positions was read on the
// review's chess.com-fitted scale (docs/BOTS.md, "Chess.com scale"). Twelve
// Daro levels (375 to 2000) and six Maia-2 requests were measured, 40 to 80
// games each; a line through four knots fits them with a spread of 80 (each
// point is good to about +-100). The review fit itself only covers chess.com
// 760 to 1180, so the ends are extrapolations, and above engine 2000 nothing
// was measured: the map keeps the offset there (slope 1).

/** Pairs of [chess.com rapid rating, engine-scale Elo], increasing. */
export const CHESSCOM_ENGINE_MAP: readonly [
  chessCom: number,
  engine: number,
][] = [
  [100, 375],
  [375, 600],
  [1000, 1300],
  [1480, 2000],
  [2680, 3200],
];

const interpolate = (
  map: readonly (readonly [number, number])[],
  x: number,
  from: 0 | 1
): number => {
  const to = from === 0 ? 1 : 0;
  // Past either end, the nearest segment's slope carries on.
  let i = 1;
  while (i < map.length - 1 && map[i][from] < x) i++;
  const a = map[i - 1];
  const b = map[i];
  return a[to] + ((x - a[from]) * (b[to] - a[to])) / (b[from] - a[from]);
};

/** Engine-scale Elo that plays like a chess.com rapid `rating`. */
export const engineEloFor = (chessComRating: number): number =>
  Math.round(interpolate(CHESSCOM_ENGINE_MAP, chessComRating, 0));

/** Chess.com rapid rating an engine-scale Elo plays like (the inverse). */
export const chessComFor = (engineElo: number): number =>
  Math.round(interpolate(CHESSCOM_ENGINE_MAP, engineElo, 1));
