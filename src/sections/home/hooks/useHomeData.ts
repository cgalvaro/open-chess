import { useRepertoireDue } from "@/sections/repertoire";
import { Chess } from "chess.js";
import { useEffect, useMemo, useState } from "react";
import type { UiIconName } from "@/components/ui";
import { chooseNext, NextKind, pickGameToReview } from "@/lib/home/nextAction";
import { HomeGame, SourceFields, toHomeGame } from "@/lib/home/recentGames";
import { localDay, Streak, trainingStreak } from "@/lib/home/streak";
import { replayPlayRating } from "@/lib/bots/playRating";
import { ratingEvents } from "@/lib/rating";
import { COLLECTIONS, useRecords } from "@/lib/storage";
import {
  getChessComStatus,
  subscribeChessComStatus,
} from "@/sections/appServices/chessComSync";
import { useGameSummaries } from "@/sections/games/useGameSummaries";
import { lessonPlanRow } from "../planLesson";
import { useContinueLesson, useDueLessonReviews } from "@/sections/learn";
import {
  ladderGameHref,
  useLadderOverview,
  useNextLadderGame,
} from "@/sections/ladder/hooks";
import { needsSeed, ratedGameCount, readSeed } from "@/sections/ladder/seed";
import {
  DAILY_PUZZLE_GOAL,
  useRecommendedPuzzleSession,
  usePuzzleDueCount,
  usePuzzleRatingSummary,
  usePuzzlesToday,
} from "@/sections/puzzles";
import { analysisHref } from "@/sections/games/GamesTable";
import { POSITIONS } from "../positions";
import { useKeyMoment } from "./useKeyMoment";
import { BlockState, failed, loading, ready } from "./types";

export interface NextAction {
  kind: NextKind;
  /** The lead heading. */
  title: string;
  /** One or two sentences on what it gives you. */
  description: string;
  /** Button label, a verb phrase. */
  label: string;
  href: string;
  icon: UiIconName;
  /** Position drawn beside it, and from which side. */
  fen: string;
  orientation: "white" | "black";
  /** A game to review: its result and source, for the facts line. */
  game?: HomeGame;
  /** Lesson and puzzles are done today, so this is the bonus. */
  doneForToday: boolean;
}

export type PlanState = "todo" | "due" | "done" | "going";

export interface PlanRow {
  kind: "puzzles" | "lesson" | "repertoire" | "ladder";
  icon: UiIconName;
  title: string;
  meta: string;
  state: PlanState;
  /** The word on the right: "Done", "4 to retry", "In progress". */
  chip: string;
  href: string;
  /** The bot this row is about: its own mark replaces the icon. */
  botId?: string;
}

export interface RatingStat {
  value: number;
  delta30d?: number;
  history: number[];
  note: string;
  /** The rating is still settling: show it with a "?". */
  provisional?: boolean;
}

export interface RatingsSummary {
  /** Undefined until the first estimate exists. */
  play?: RatingStat;
  puzzle?: RatingStat;
}

export interface StreakSummary extends Streak {
  /** Local days with a record, for the week strip. */
  trainedDates: string[];
}

const DAY = 86_400_000;

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

const finalFen = (pgn: string | undefined): string | undefined => {
  if (!pgn) return undefined;
  try {
    const chess = new Chess();
    chess.loadPgn(pgn);
    return chess.fen();
  } catch {
    return undefined;
  }
};

const resultWord = (g: HomeGame) =>
  g.outcome === "win"
    ? "You won"
    : g.outcome === "loss"
      ? "You lost"
      : g.outcome === "draw"
        ? "You drew"
        : "Played";

/** The local day, re-read every minute so the plan turns over at midnight. */
const useToday = () => {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
};

export interface HomeData {
  today: Date | null;
  recent: BlockState<HomeGame[]>;
  /** Games saved on this device, all sources. */
  gameCount: number;
  next: BlockState<NextAction>;
  plan: BlockState<PlanRow[]>;
  ratings: BlockState<RatingsSummary>;
  streak: BlockState<StreakSummary>;
  ladder: ReturnType<typeof useLadderOverview>;
  keyMoment: ReturnType<typeof useKeyMoment>;
  /** Nothing has been done in the app yet: show how to start. */
  firstRun: boolean;
  /** Clean puzzle solves today against the daily goal. */
  puzzlesDay: BlockState<{ solved: number; goal: number }>;
  /** The linked chess.com account, from what the last sync stored. */
  chessCom: { linked: boolean; username?: string; rapid?: number };
}

/** The linked chess.com account and its last known rapid rating (read from this device only). */
const useChessCom = (): HomeData["chessCom"] => {
  const [c, setC] = useState<HomeData["chessCom"]>({ linked: false });
  useEffect(() => {
    const read = (s: ReturnType<typeof getChessComStatus>) =>
      setC({
        linked: !!s.username,
        username: s.username,
        rapid: s.ratings?.rapid,
      });
    read(getChessComStatus());
    return subscribeChessComStatus(read);
  }, []);
  return c;
};

/** Everything Home shows, read once so each store is subscribed to once. */
export const useHomeData = (): HomeData => {
  const today = useToday();
  const summaries = useGameSummaries();
  const puzzleDue = usePuzzleDueCount();
  const puzzlesToday = usePuzzlesToday();
  const puzzleSession = useRecommendedPuzzleSession();
  const puzzleRating = usePuzzleRatingSummary();
  const lesson = useContinueLesson();
  const lessonReviews = useDueLessonReviews();
  const ladder = useLadderOverview();
  const nextGame = useNextLadderGame();
  const events = useRecords(ratingEvents);
  const activity = useRecords<{ kinds?: string[] }>(COLLECTIONS.activity);

  const chessCom = useChessCom();
  const todayId = today ? localDay(today) : undefined;

  const recent = useMemo((): BlockState<HomeGame[]> => {
    if (!summaries.loaded) return loading();
    const raw = new Map(summaries.games.map((g) => [g.id, g]));
    return ready(
      summaries.summaries.map((s) =>
        toHomeGame(s, raw.get(s.id) as unknown as SourceFields | undefined)
      )
    );
  }, [summaries.summaries, summaries.games, summaries.loaded]);

  const keyMoment = useKeyMoment(
    recent.status === "ready" ? recent.data : [],
    summaries
  );

  const streak = useMemo((): BlockState<StreakSummary> => {
    if (activity.loading || !todayId) return loading();
    if (activity.error) return failed(activity.error);
    const days = activity.records
      .filter((r) => r.data && (r.data.kinds?.length ?? 0) > 0)
      .map((r) => r.id);
    return ready({ ...trainingStreak(days, todayId), trainedDates: days });
  }, [activity, todayId]);

  const lessonDoneToday = useMemo(
    () =>
      !!todayId &&
      activity.records.some(
        (r) => r.id === todayId && r.data?.kinds?.includes("lessons")
      ),
    [activity.records, todayId]
  );

  const ratings = useMemo((): BlockState<RatingsSummary> => {
    if (events.loading || puzzleRating.status === "loading") return loading();
    if (events.error) return failed(events.error);
    if (puzzleRating.status === "error") return failed(puzzleRating.error);
    const out: RatingsSummary = {};
    if (!needsSeed(events.records)) {
      const { rating, series } = replayPlayRating(events.records);
      const cutoff = Date.now() - 30 * DAY;
      const before = [...series]
        .reverse()
        .find((p) => Date.parse(p.at) < cutoff);
      const games = ratedGameCount(events.records);
      const seed = readSeed(events.records);
      out.play = {
        value: Math.round(rating.rating),
        delta30d:
          games > 0 && series.length > 1
            ? Math.round(rating.rating - (before?.rating ?? series[0].rating))
            : undefined,
        provisional: rating.provisional,
        history: series.map((p) => Math.round(p.rating)),
        note:
          games === 0
            ? seed?.origin === "chesscom"
              ? `Started from your chess.com ${seed.timeClass ?? "rapid"} rating`
              : `Started at ${seed?.rating ?? Math.round(rating.rating)}`
            : `${plural(games, "game", "games")} against bots${rating.provisional ? ", still settling" : ""}`,
      };
    }
    const p = puzzleRating.data;
    if (p.games > 0) {
      out.puzzle = {
        value: p.rating,
        delta30d: p.delta30d,
        provisional: p.provisional,
        history: p.history,
        note: `${plural(p.games, "puzzle", "puzzles")} rated${p.provisional ? ", still settling" : ""}`,
      };
    }
    return ready(out);
  }, [events, puzzleRating]);

  const toReview = useMemo(
    () =>
      recent.status === "ready"
        ? pickGameToReview(recent.data, today ?? new Date())
        : undefined,
    [recent, today]
  );

  const next = useMemo((): BlockState<NextAction> => {
    if (
      recent.status === "loading" ||
      puzzleDue.status === "loading" ||
      puzzlesToday.status === "loading" ||
      puzzleSession.status === "loading" ||
      lesson.loading ||
      lessonReviews.loading ||
      nextGame.loading ||
      activity.loading ||
      !today
    )
      return loading();
    if (puzzleDue.status === "error") return failed(puzzleDue.error);
    if (puzzlesToday.status === "error") return failed(puzzlesToday.error);
    if (puzzleSession.status === "error") return failed(puzzleSession.error);

    const choice = chooseNext({
      hasGameToReview: !!toReview,
      puzzlesDue: puzzleDue.data,
      lessonReviewsDue: lessonReviews.count,
      hasLesson: !!lesson.item,
      lessonDoneToday,
      puzzlesSolvedToday: puzzlesToday.data.solved,
      puzzleGoal: DAILY_PUZZLE_GOAL,
      hasLadderGame: !!nextGame.next,
    });
    const lead = choice.doneForToday
      ? "Today's lesson and puzzles are done. "
      : "";
    const base = { kind: choice.kind, doneForToday: choice.doneForToday };

    switch (choice.kind) {
      case "review-game": {
        const g = toReview!;
        const pgn = summaries.games.find((x) => x.id === g.id)?.pgn;
        return ready({
          ...base,
          title: `Review your game against ${g.title}`,
          description: `${resultWord(g)} ${g.dateLabel === "Today" || g.dateLabel === "Yesterday" ? g.dateLabel.toLowerCase() : `on ${g.dateLabel}`}. The engine finds the move that decided it, and you can retry it as a puzzle.`,
          label: "Review game",
          href: analysisHref(g.id),
          icon: "analysis",
          fen: finalFen(pgn) ?? POSITIONS.start,
          orientation: g.side === "b" ? "black" : "white",
          game: g,
        });
      }
      case "review-puzzles":
        return ready({
          ...base,
          title: `${plural(puzzleDue.status === "ready" ? puzzleDue.data : 0, "puzzle", "puzzles")} to retry`,
          description:
            "You missed these before. Solving them again a few days later is what makes them stick.",
          label: "Retry puzzles",
          href: "/puzzles?mode=review",
          icon: "puzzle",
          fen: POSITIONS.backRank,
          orientation: "white",
        });
      case "review-lessons":
        return ready({
          ...base,
          title: `${plural(lessonReviews.count, "lesson line", "lesson lines")} to review`,
          description:
            "Play the moves from memory. Lines you know come back later, the ones you miss come back sooner.",
          label: "Review lines",
          href: lessonReviews.href,
          icon: "learn",
          fen: POSITIONS.italian,
          orientation: "white",
        });
      case "lesson": {
        const item = lesson.item!;
        return ready({
          ...base,
          title: item.first
            ? "Start with your first lesson"
            : item.kind === "continue"
              ? `Continue ${item.lesson.title}`
              : item.lesson.title,
          description: item.first
            ? `${item.course.title}, lesson 1 of ${item.lesson.total}. A few minutes on the board, with the reason for every move in plain words.`
            : item.step
              ? `${item.course.title}. You stopped at step ${item.step.ordinal} of ${item.step.total}.`
              : `${item.course.title}, lesson ${item.lesson.index + 1} of ${item.lesson.total}.`,
          label: item.label,
          href: item.href,
          icon: "learn",
          fen: POSITIONS.italian,
          orientation: "white",
        });
      }
      case "puzzles": {
        const s = puzzleSession.data;
        return ready({
          ...base,
          title: s.label,
          description: `${lead}${s.detail}`,
          label: "Start puzzles",
          href: s.href,
          icon: "puzzle",
          fen: POSITIONS.backRank,
          orientation: "white",
        });
      }
      case "ladder": {
        const n = nextGame.next!;
        return ready({
          ...base,
          title: n.resume
            ? `Resume against ${n.resume.opponentName}`
            : `Play game ${n.gameNumber} against ${n.bot.name}`,
          description:
            `${lead}${n.resume ? `${plural(n.resume.moves, "move", "moves")} played so far.` : `You have ${n.color} in this one.`}`.trim(),
          label: n.resume
            ? `Resume against ${n.resume.opponentName}`
            : "Play game",
          href: n.href,
          icon: "ladder",
          fen: POSITIONS.middlegame,
          orientation: n.color,
        });
      }
      default:
        return ready({
          ...base,
          title: "Play a game",
          description: `${lead}Pick a bot or set up your own game.`,
          label: "Play",
          href: "/play",
          icon: "ladder",
          fen: POSITIONS.start,
          orientation: "white",
        });
    }
  }, [
    recent,
    puzzleDue,
    puzzlesToday,
    puzzleSession,
    lesson,
    lessonReviews,
    nextGame,
    activity.loading,
    today,
    toReview,
    lessonDoneToday,
    summaries.games,
  ]);

  const repertoire = useRepertoireDue();
  const plan = useMemo((): BlockState<PlanRow[]> => {
    if (
      puzzlesToday.status === "loading" ||
      puzzleDue.status === "loading" ||
      puzzleSession.status === "loading" ||
      lesson.loading ||
      lessonReviews.loading ||
      nextGame.loading
    )
      return loading();
    if (puzzlesToday.status === "error") return failed(puzzlesToday.error);
    if (puzzleDue.status === "error") return failed(puzzleDue.error);
    if (puzzleSession.status === "error") return failed(puzzleSession.error);

    const rows: PlanRow[] = [];
    const solved = puzzlesToday.data.solved;
    const due = puzzleDue.data;
    rows.push({
      kind: "puzzles",
      icon: "puzzle",
      title: puzzleSession.data.label.replace(/\s+near\s+\d+\s*$/i, ""),
      meta: `${puzzleSession.data.label.match(/near\s+(\d+)/i) ? `Near ${puzzleSession.data.label.match(/near\s+(\d+)/i)![1]}, ` : ""}${solved} of ${DAILY_PUZZLE_GOAL} solved today`,
      state: due > 0 ? "due" : solved >= DAILY_PUZZLE_GOAL ? "done" : "todo",
      chip:
        due > 0
          ? `${due} to retry`
          : solved >= DAILY_PUZZLE_GOAL
            ? "Done"
            : "To do",
      href: puzzleSession.data.href,
    });

    if (lesson.item) {
      const l = lesson.item;
      const row = lessonPlanRow({
        title: l.lesson.title,
        where: l.step
          ? `${l.course.title}, step ${l.step.ordinal} of ${l.step.total}`
          : `${l.course.title}, lesson ${l.lesson.index + 1} of ${l.lesson.total}`,
        kind: l.kind,
        reviews: lessonReviews.count,
        doneToday: lessonDoneToday,
      });
      rows.push({
        kind: "lesson",
        icon: "learn",
        title: row.title,
        meta: row.meta,
        state: row.state,
        chip: row.chip,
        href: row.review ? lessonReviews.href : l.href,
      });
    } else {
      rows.push({
        kind: "lesson",
        icon: "learn",
        title: "Every lesson is done",
        meta:
          lessonReviews.count > 0
            ? `${plural(lessonReviews.count, "line", "lines")} to review`
            : "New lessons will appear here",
        state: lessonReviews.count > 0 ? "due" : "done",
        chip: lessonReviews.count > 0 ? "To review" : "Done",
        href: lessonReviews.count > 0 ? lessonReviews.href : "/learn",
      });
    }

    // Only for an owner who has prepared something.
    if (repertoire.total > 0) {
      const todo = repertoire.due + repertoire.fresh;
      rows.push({
        kind: "repertoire",
        icon: "book",
        title:
          repertoire.due > 0
            ? `Review ${plural(repertoire.due, "opening move", "opening moves")}`
            : repertoire.fresh > 0
              ? "Learn new opening moves"
              : "Opening moves reviewed",
        meta:
          repertoire.fresh > 0
            ? `${repertoire.fresh} of ${repertoire.total} never trained`
            : `${plural(repertoire.total, "move", "moves")} in your repertoire`,
        state: repertoire.due > 0 ? "due" : todo > 0 ? "todo" : "done",
        chip: repertoire.due > 0 ? "To review" : todo > 0 ? "To do" : "Done",
        href: repertoire.href,
      });
    }

    const n = nextGame.next;
    rows.push(
      n
        ? {
            kind: "ladder",
            icon: "ladder",
            title: n.resume
              ? `Resume against ${n.resume.opponentName}`
              : `Play ${n.bot.name}`,
            meta: n.resume
              ? `${plural(n.resume.moves, "move", "moves")} played`
              : `Game ${n.gameNumber}, you have ${n.color}`,
            state: n.resume ? "going" : "todo",
            chip: n.resume ? "In progress" : "To do",
            href: n.href,
            botId: n.bot.id,
          }
        : {
            kind: "ladder",
            icon: "ladder",
            title: "Play a game",
            meta: nextGame.complete
              ? "You beat every bot on the ladder"
              : "Choose a bot or set up your own game",
            state: "todo",
            chip: "Free play",
            href: "/play",
          }
    );
    return ready(rows);
  }, [
    puzzlesToday,
    puzzleDue,
    puzzleSession,
    lesson,
    lessonReviews,
    nextGame,
    lessonDoneToday,
    repertoire,
  ]);

  const firstRun =
    recent.status === "ready" &&
    recent.data.length === 0 &&
    ratings.status === "ready" &&
    !ratings.data.play &&
    !ratings.data.puzzle &&
    streak.status === "ready" &&
    streak.data.total === 0;

  return {
    today,
    recent,
    gameCount: summaries.summaries.length,
    next,
    plan,
    ratings,
    streak,
    ladder,
    keyMoment,
    firstRun,
    puzzlesDay:
      puzzlesToday.status === "ready"
        ? ready({
            solved: puzzlesToday.data.solved,
            goal: DAILY_PUZZLE_GOAL,
          })
        : puzzlesToday.status === "error"
          ? failed(puzzlesToday.error)
          : loading(),
    chessCom,
  };
};

export { ladderGameHref };
