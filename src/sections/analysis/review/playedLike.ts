/** Fewer own moves than this and the rating estimate is not meaningful. */
export const MIN_MOVES_FOR_ESTIMATE = 10;

/** Moves each side made, from the number of positions (start included). */
export function moveCounts(positionCount: number): {
  white: number;
  black: number;
} {
  const plies = Math.max(0, positionCount - 1);
  return { white: Math.ceil(plies / 2), black: Math.floor(plies / 2) };
}

/** The "Played like" line for one player. */
export function playedLikeText(
  moves: number,
  elo: number | undefined | null
): string {
  if (moves < MIN_MOVES_FOR_ESTIMATE) return "Too short to estimate";
  return elo ? `Played like ${Math.round(elo)}` : "Rating not estimated";
}
