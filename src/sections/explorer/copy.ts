/**
 * "N of your games reached this position": the noun after "of your" stays
 * plural, also for one game ("1 of your games").
 */
export const reachedPositionTail = (): string =>
  " of your games reached this position";

/** The whole sentence, for labels and tests. */
export const reachedPositionText = (games: number): string =>
  `${games}${reachedPositionTail()}`;
