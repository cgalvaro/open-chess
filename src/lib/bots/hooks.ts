// React hooks for the ladder UI. They re-render on any change to the stored
// games or rating events, including sync, import and other tabs.

import { useMemo } from "react";
import {
  CurrentRating,
  foldRatings,
  RatingPoint,
  ratingEvents,
  ratingSeries,
} from "@/lib/rating";
import { useRecords } from "@/lib/storage/hooks";
import { deriveLadderState, LadderState } from "./match";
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
  /** Current play rating (1500 provisional when there is no game yet). */
  rating: CurrentRating;
  /** Rating after each rated game, oldest first, for charts. */
  history: RatingPoint[];
  loading: boolean;
  error: Error | null;
}

/** The player's play rating (games against bots) and its history. */
export const usePlayRating = (): PlayRatingView => {
  const { records, loading, error } = useRecords(ratingEvents);
  const rating = useMemo(() => foldRatings(records, "play"), [records]);
  const history = useMemo(() => ratingSeries(records, "play"), [records]);
  return { rating, history, loading, error };
};
