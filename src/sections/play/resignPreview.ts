import { BOT_RATING_DEVIATION, playRatingEvent } from "@/lib/bots";
import type { CurrentRating } from "@/lib/rating";
import type { PlayMode } from "./session";

/**
 * What a resignation would do to the play rating, using the same maths as a
 * recorded loss (play rating rules, at most PLAY_MAX_CHANGE points). Custom games are not rated: no number.
 */
export const resignRatingChange = (
  mode: PlayMode,
  current: CurrentRating,
  opponentElo: number,
  at?: string
): number | undefined => {
  if (mode === "custom") return undefined;
  const { event } = playRatingEvent(current, {
    opponent: { rating: opponentElo, deviation: BOT_RATING_DEVIATION },
    score: 0,
    at,
  });
  return (
    Math.round(event.before.rating + event.delta.rating) -
    Math.round(event.before.rating)
  );
};

/** "You'd lose about 250 points", or the not-rated sentence. */
export const resignRatingLine = (
  change: number | undefined,
  mode: PlayMode
): string => {
  if (mode === "custom" || change === undefined) return "Not rated.";
  const points = Math.abs(change);
  if (points === 0) return "Your rating would barely change.";
  return `You'd lose about ${points} ${points === 1 ? "point" : "points"}.`;
};
