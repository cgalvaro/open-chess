// React hooks for the ladder UI. They re-render on any change to the stored
// games or rating events, including sync, import and other tabs.

import { useMemo } from "react";
import { CurrentRating, RatingPoint, ratingEvents } from "@/lib/rating";
import { useRecords } from "@/lib/storage/hooks";
import { deriveLadderState, LadderState } from "./match";
import { replayPlayRating } from "./playRating";
import { ladderGames } from "./record";

export interface LadderView {
  /** Derived state; the empty ladder (first bot current) while loading. */
  ladder: LadderState;
  loading: boolean;
  error: Error | null;
}

/** Ladder state: per bot locked, current or beaten, record and match. */
export const useLadderState = (): LadderView => {
  const { records, loading, error } = useRecords(ladderGames);
  const ladder = useMemo(() => deriveLadderState(records), [records]);
  return { ladder, loading, error };
};

export interface PlayRatingView {
  /** Current play rating (see playRating.ts; 1500 when there is no event). */
  rating: CurrentRating;
  /** Rating after each rated game, oldest first, for charts. */
  history: RatingPoint[];
  loading: boolean;
  error: Error | null;
}

/** The player's play rating (games against bots) and its history. */
export const usePlayRating = (): PlayRatingView => {
  const { records, loading, error } = useRecords(ratingEvents);
  const replay = useMemo(() => replayPlayRating(records), [records]);
  return { rating: replay.rating, history: replay.series, loading, error };
};
