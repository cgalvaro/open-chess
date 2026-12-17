import { useEffect, useMemo, useState } from "react";
import { COLLECTIONS, subscribeGames, useRecords } from "@/lib/storage";
import { ratingEvents } from "@/lib/rating";
import type { CurrentRating } from "@/lib/rating";
import {
  attemptedIds,
  daySummary,
  dueCards,
  nextDueAt,
  puzzleCardsOf,
  puzzleRatingChangeSince,
  puzzleRatingHistory,
  replayPuzzleRating,
  type PuzzleRatingReplay,
  recommendPuzzleSession,
  type DaySummary,
  type MistakePuzzle,
  type MistakeSourceGame,
  type PuzzleAttempt,
  type PuzzleCard,
  type PuzzleSession,
} from "@/lib/puzzles";
import {
  loadSourceGames,
  mistakesFrom,
  ownerSideOf,
  puzzleAttempts,
} from "./data";
import { showableCards } from "./queue";
import { subscribeAccounts } from "@/sections/settings/accountsStore";

/** Re-reads the clock every minute so "due" counts move at midnight. */
const useNow = (): Date => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
};

export interface PuzzleProgress {
  loading: boolean;
  error: Error | null;
  rating: CurrentRating;
  /** Rating after each rated puzzle, oldest first, from the start rating. */
  history: number[];
  /** The replay behind `rating` and `history`. */
  replay: PuzzleRatingReplay;
  attempts: PuzzleAttempt[];
  attempted: Set<string>;
  cards: PuzzleCard[];
  due: PuzzleCard[];
  nextDue?: Date;
  today: DaySummary;
}

/** Everything stored about puzzles, live across tabs and sync. */
export const usePuzzleProgress = (): PuzzleProgress => {
  const now = useNow();
  const events = useRecords(ratingEvents);
  const attempts = useRecords(puzzleAttempts);
  const cards = useRecords<unknown>(COLLECTIONS.srsCards);

  return useMemo(() => {
    const cardList = puzzleCardsOf(cards.records.map((r) => r.data));
    const attemptList = attempts.records.map((r) => r.data);
    const replay = replayPuzzleRating(events.records);
    return {
      loading: events.loading || attempts.loading || cards.loading,
      error: events.error ?? attempts.error ?? cards.error,
      rating: replay.rating,
      history: puzzleRatingHistory(replay),
      replay,
      attempts: attemptList,
      attempted: attemptedIds(attemptList),
      cards: cardList,
      due: dueCards(cardList, now),
      nextDue: nextDueAt(cardList, now),
      today: daySummary(attemptList, now),
    };
  }, [events, attempts, cards, now]);
};

export interface MistakeSource {
  loading: boolean;
  error: Error | null;
  puzzles: MistakePuzzle[];
  /** Saved games with an engine review. */
  reviewedGames: number;
  /** Reviewed games where the owner's side is known. */
  ownedReviewedGames: number;
}

/** Puzzles from the owner's reviewed games, recomputed when games change. */
export const useMistakePuzzles = (): MistakeSource => {
  const [state, setState] = useState<{
    loading: boolean;
    error: Error | null;
    games: MistakeSourceGame[];
  }>({ loading: true, error: null, games: [] });

  useEffect(() => {
    let active = true;
    const load = () =>
      loadSourceGames()
        .then((games) => {
          if (active) setState({ loading: false, error: null, games });
        })
        .catch((error: unknown) => {
          if (active)
            setState((s) => ({
              ...s,
              loading: false,
              error: error instanceof Error ? error : new Error(String(error)),
            }));
        });
    load();
    const stop = subscribeGames(() => void load());
    // The owner's side depends on the saved usernames: recompute when they change.
    const stopAccounts = subscribeAccounts(() =>
      setState((s) => ({ ...s, games: s.games.slice() }))
    );
    return () => {
      active = false;
      stop();
      stopAccounts();
    };
  }, []);

  return useMemo(() => {
    const reviewed = state.games.filter((g) => !!g.eval?.positions?.length);
    return {
      loading: state.loading,
      error: state.error,
      puzzles: mistakesFrom(reviewed),
      reviewedGames: reviewed.length,
      ownedReviewedGames: reviewed.filter((g) => !!ownerSideOf(g)).length,
    };
  }, [state]);
};

/* ---------- small hooks for the Home page ---------- */

export type HomeState<T> =
  | { status: "loading" }
  | { status: "ready"; data: T }
  | { status: "error"; error: Error };

const wrap = <T>(
  loading: boolean,
  error: Error | null,
  data: () => T
): HomeState<T> =>
  loading
    ? { status: "loading" }
    : error
      ? { status: "error", error }
      : { status: "ready", data: data() };

/** Failed puzzles due for review now that can actually be shown. */
export const usePuzzleDueCount = (): HomeState<number> => {
  const p = usePuzzleProgress();
  const m = useMistakePuzzles();
  return wrap(
    p.loading || m.loading,
    p.error ?? m.error,
    () => showableCards(p.due, m.puzzles).length
  );
};

/** Clean solves and attempts today (local day). */
export const usePuzzlesToday = (): HomeState<DaySummary> => {
  const p = usePuzzleProgress();
  return wrap(p.loading, p.error, () => p.today);
};

export interface PuzzleRatingSummary {
  /** Rounded rating; 1000 until the first rated puzzle. */
  rating: number;
  provisional: boolean;
  /** Rated puzzles so far. */
  games: number;
  /** Rating after each rated puzzle, from 1000. Empty before the first one. */
  history: number[];
  /** Change over the last 30 days, when there is history. */
  delta30d?: number;
}

/** The puzzle rating with its history, for a StatTile and Sparkline. */
export const usePuzzleRatingSummary = (): HomeState<PuzzleRatingSummary> => {
  const p = usePuzzleProgress();
  return wrap(p.loading, p.error, () => {
    const rating = Math.round(p.rating.rating);
    const since = Date.now() - 30 * 86_400_000;
    const change = puzzleRatingChangeSince(p.replay, since) ?? 0;
    return {
      rating,
      provisional: p.rating.provisional,
      games: p.rating.games,
      history: p.history.map((r) => Math.round(r)),
      delta30d: p.rating.games > 0 ? Math.round(change) : undefined,
    };
  });
};

/** The next puzzle session to suggest: label, detail, count and link. */
export const useRecommendedPuzzleSession = (): HomeState<PuzzleSession> => {
  const p = usePuzzleProgress();
  const m = useMistakePuzzles();
  return wrap(p.loading || m.loading, p.error ?? m.error, () =>
    recommendPuzzleSession({
      due: showableCards(p.due, m.puzzles).length,
      newMistakes: m.puzzles.filter((x) => !p.attempted.has(x.id)).length,
      rating: Math.round(p.rating.rating),
      solvedToday: p.today.solved,
    })
  );
};
