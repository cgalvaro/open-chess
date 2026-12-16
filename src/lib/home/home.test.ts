import { describe, expect, it } from "vitest";
import { chooseNext, NextInput, pickGameToReview } from "./nextAction";
import { localDay, trainingStreak } from "./streak";
import { sourceLabel, toHomeGame } from "./recentGames";
import type { GameSummary } from "@/sections/games/gameSummary";

const base: NextInput = {
  hasGameToReview: false,
  puzzlesDue: 0,
  lessonReviewsDue: 0,
  hasLesson: true,
  lessonDoneToday: false,
  puzzlesSolvedToday: 0,
  puzzleGoal: 10,
  hasLadderGame: true,
};

describe("chooseNext", () => {
  it("leads with an unreviewed game over everything", () => {
    expect(
      chooseNext({ ...base, hasGameToReview: true, puzzlesDue: 5 }).kind
    ).toBe("review-game");
  });
  it("then due puzzle retries, then lesson lines", () => {
    expect(
      chooseNext({ ...base, puzzlesDue: 2, lessonReviewsDue: 3 }).kind
    ).toBe("review-puzzles");
    expect(chooseNext({ ...base, lessonReviewsDue: 3 }).kind).toBe(
      "review-lessons"
    );
  });
  it("then the lesson, then puzzles, then the ladder", () => {
    expect(chooseNext(base).kind).toBe("lesson");
    expect(chooseNext({ ...base, lessonDoneToday: true }).kind).toBe("puzzles");
    expect(chooseNext({ ...base, hasLesson: false }).kind).toBe("puzzles");
    const done = chooseNext({
      ...base,
      lessonDoneToday: true,
      puzzlesSolvedToday: 10,
    });
    expect(done).toEqual({ kind: "ladder", doneForToday: true });
  });
  it("falls back to free play when the ladder is complete", () => {
    expect(
      chooseNext({
        ...base,
        hasLesson: false,
        puzzlesSolvedToday: 10,
        hasLadderGame: false,
      }).kind
    ).toBe("play");
  });
});

describe("pickGameToReview", () => {
  const now = new Date(2026, 11, 15);
  const g = (id: number, over = {}) => ({
    id,
    ownerKnown: true,
    finished: true,
    reviewed: false,
    at: new Date(2026, 11, 14),
    ...over,
  });
  it("takes the newest finished unreviewed game of the owner", () => {
    expect(
      pickGameToReview([g(1, { reviewed: true }), g(2), g(3)], now)?.id
    ).toBe(2);
  });
  it("skips games without a known owner, unfinished and stale ones", () => {
    expect(
      pickGameToReview(
        [
          g(1, { ownerKnown: false }),
          g(2, { finished: false }),
          g(3, { at: new Date(2026, 9, 1) }),
        ],
        now
      )
    ).toBeUndefined();
  });
});

describe("trainingStreak", () => {
  it("counts consecutive days ending today", () => {
    expect(
      trainingStreak(["2026-12-13", "2026-12-14", "2026-12-15"], "2026-12-15")
    ).toMatchObject({ current: 3, best: 3, trainedToday: true });
  });
  it("keeps the streak alive until the day is over", () => {
    expect(
      trainingStreak(["2026-12-13", "2026-12-14"], "2026-12-15")
    ).toMatchObject({ current: 2, trainedToday: false });
  });
  it("breaks after a missed day and remembers the best run", () => {
    expect(
      trainingStreak(
        ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-14"],
        "2026-12-15"
      )
    ).toMatchObject({ current: 1, best: 3 });
    expect(trainingStreak(["2026-12-10"], "2026-12-15").current).toBe(0);
  });
  it("crosses month and year ends and ignores bad ids and duplicates", () => {
    expect(
      trainingStreak(
        ["2025-12-31", "2026-01-01", "2026-01-01", "nope"],
        "2026-01-01"
      ).current
    ).toBe(2);
    expect(trainingStreak([], "2026-01-01")).toEqual({
      current: 0,
      best: 0,
      trainedToday: false,
      total: 0,
    });
  });
  it("formats the local day", () => {
    expect(localDay(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
});

const summary = (over: Partial<GameSummary> = {}): GameSummary => ({
  id: 1,
  opponent: { name: "White", rating: 700 },
  white: { name: "daro", rating: 800 },
  black: { name: "other", rating: 750 },
  opening: { name: "Italian Game" },
  movesNb: 30,
  dateLabel: "Today",
  reviewed: false,
  sortKey: 1,
  ...over,
});

describe("toHomeGame", () => {
  it("uses the stored owner colour of a chess.com game", () => {
    const h = toHomeGame(summary(), {
      source: "chesscom",
      timeClass: "rapid",
      ownerColor: "white",
      ownerResult: "win",
    });
    expect(h).toMatchObject({
      source: "chesscom",
      outcome: "win",
      title: "other",
      rating: 750,
      ownerKnown: true,
    });
    expect(sourceLabel(h)).toBe("chess.com rapid");
  });
  it("keeps both names when the owner is unknown", () => {
    const h = toHomeGame(summary(), { white: { name: "daro" } });
    expect(h.title).toBe("daro against other");
    expect(h.ownerKnown).toBe(false);
    expect(sourceLabel(h)).toBe("Imported");
  });
  it("tells games played here", () => {
    const h = toHomeGame(summary({ side: "w", outcome: "loss" }), {
      white: { name: "You" },
    });
    expect(sourceLabel(h)).toBe("Played here");
    expect(h.outcome).toBe("loss");
  });
});
