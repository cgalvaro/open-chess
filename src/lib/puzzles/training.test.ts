import { describe, expect, it } from "vitest";
import { mergeRecordSets, type StoredRecord } from "@/lib/storage";
import type { RatingEvent } from "@/lib/rating";
import {
  activityHasKind,
  applyUserMove,
  attemptedIds,
  calendarDaysUntil,
  dueLabel,
  daySummary,
  DEFAULT_PUZZLE_QUERY,
  dueCards,
  isDisplayTheme,
  isDue,
  localDateKey,
  mergeActivityDay,
  nextDueAt,
  OPENING_FAMILIES,
  openingFamily,
  parsePuzzleQuery,
  PUZZLE_THEMES,
  puzzleCardId,
  puzzleCardsOf,
  puzzleHref,
  puzzleQueryToParams,
  puzzleRating,
  puzzleRatingEvent,
  puzzleRatingHistory,
  recommendPuzzleSession,
  schedulePuzzleCard,
  startPuzzle,
  targetRating,
  TRAINING_THEME_GROUPS,
  type PuzzleAttempt,
  type PuzzleCard,
} from "./index";

const record = <T>(
  collection: string,
  id: string,
  data: T,
  updatedAt = "2026-12-01T10:00:00.000Z",
  deviceId = "a"
): StoredRecord<T> => ({ collection, id, data, updatedAt, deviceId });

describe("puzzle rating", () => {
  it("starts at 1000 with a calm deviation", () => {
    const r = puzzleRating([]);
    expect(r.rating).toBe(1000);
    expect(r.deviation).toBe(200);
    expect(r.provisional).toBe(true);
    expect(puzzleRatingHistory([])).toEqual([]);
  });

  it("goes up after a solve and down after a failure, by capped steps", () => {
    const at = "2026-12-01T10:00:00.000Z";
    const up = puzzleRatingEvent(
      puzzleRating([]),
      { id: "p1", rating: 1000 },
      true,
      at
    );
    expect(up.after.rating).toBeGreaterThan(1020);
    expect(up.after.rating).toBeLessThanOrEqual(1032);
    expect(up.event.kind).toBe("puzzle");
    expect(up.event.ref).toBe("p1");
    const down = puzzleRatingEvent(
      puzzleRating([]),
      { id: "p2", rating: 1000 },
      false,
      at
    );
    expect(down.after.rating).toBeLessThan(980);
    expect(down.after.rating).toBeGreaterThanOrEqual(968);
  });

  it("folds stored events and draws a history that starts at 1000", () => {
    const events: RatingEvent[] = [];
    let current = puzzleRating([]);
    for (let i = 0; i < 3; i++) {
      const { event } = puzzleRatingEvent(
        current,
        { id: `p${i}`, rating: 900 },
        i !== 1,
        `2026-12-0${i + 1}T10:00:00.000Z`
      );
      events.push(event);
      current = puzzleRating(events);
    }
    const history = puzzleRatingHistory(events);
    expect(history).toHaveLength(4);
    expect(history[0]).toBe(1000);
    expect(history[3]).toBeCloseTo(current.rating, 6);
    expect(current.games).toBe(3);
  });

  it("ignores play events", () => {
    const { event } = puzzleRatingEvent(
      puzzleRating([]),
      { id: "p", rating: 1200 },
      true,
      "2026-12-01T10:00:00.000Z"
    );
    expect(puzzleRating([{ ...event, kind: "play" }]).games).toBe(0);
  });

  it("offsets the target rating and never goes below 600", () => {
    expect(targetRating(1000, "normal")).toBe(1000);
    expect(targetRating(1000, "easier")).toBe(800);
    expect(targetRating(1000, "harder")).toBe(1200);
    expect(targetRating(700, "easier")).toBe(600);
  });
});

describe("puzzle retry schedule", () => {
  const base = { puzzleId: "abc", source: "lichess" as const, rating: 900 };
  const day = (d: number) => new Date(2026, 11, d, 15, 0, 0);

  it("creates a card due tomorrow at local midnight after a failure", () => {
    const card = schedulePuzzleCard(
      undefined,
      { ...base, solved: false },
      day(1)
    );
    expect(card).toBeDefined();
    expect(card!.box).toBe(1);
    expect(new Date(card!.due).getTime()).toBe(new Date(2026, 11, 2).getTime());
    expect(card!.lapses).toBe(1);
    expect(isDue(card!, day(1))).toBe(false);
    expect(isDue(card!, new Date(2026, 11, 2, 0, 0, 1))).toBe(true);
  });

  it("does nothing for a clean solve without a card", () => {
    expect(
      schedulePuzzleCard(undefined, { ...base, solved: true }, day(1))
    ).toBeUndefined();
  });

  it("expands 1, 3, 7, 16 days on clean reviews, then retires", () => {
    let now = day(1);
    let card = schedulePuzzleCard(undefined, { ...base, solved: false }, now)!;
    const gaps: number[] = [];
    for (let i = 0; i < 4; i++) {
      now = new Date(Date.parse(card.due) + 9 * 3600_000);
      const next = schedulePuzzleCard(card, { ...base, solved: true }, now)!;
      if (next.retired) {
        card = next;
        break;
      }
      gaps.push(
        Math.round(
          (Date.parse(next.due) -
            new Date(
              now.getFullYear(),
              now.getMonth(),
              now.getDate()
            ).getTime()) /
            86_400_000
        )
      );
      card = next;
    }
    expect(gaps).toEqual([3, 7, 16]);
    expect(card.retired).toBe(true);
    expect(isDue(card, new Date(2030, 0, 1))).toBe(false);
  });

  it("sends a card back to the first box on a failed review", () => {
    const first = schedulePuzzleCard(
      undefined,
      { ...base, solved: false },
      day(1)
    )!;
    const promoted = schedulePuzzleCard(
      first,
      { ...base, solved: true },
      day(2)
    )!;
    expect(promoted.box).toBe(2);
    const failed = schedulePuzzleCard(
      promoted,
      { ...base, solved: false },
      day(6)
    )!;
    expect(failed.box).toBe(1);
    expect(failed.lapses).toBe(2);
    expect(failed.reviews).toBe(2);
  });

  it("does not move a card that is not due yet", () => {
    const first = schedulePuzzleCard(
      undefined,
      { ...base, solved: false },
      day(1)
    )!;
    expect(schedulePuzzleCard(first, { ...base, solved: true }, day(1))).toBe(
      first
    );
  });

  it("lists due puzzle cards and skips other card kinds", () => {
    const a = schedulePuzzleCard(
      undefined,
      { ...base, puzzleId: "a", solved: false },
      day(1)
    )!;
    const b = schedulePuzzleCard(
      undefined,
      { ...base, puzzleId: "b", solved: false },
      day(3)
    )!;
    const cards = puzzleCardsOf([
      a,
      b,
      { kind: "lessonLine", box: 1, due: a.due },
      null,
    ]);
    expect(cards).toHaveLength(2);
    expect(dueCards(cards, day(2)).map((c) => c.puzzleId)).toEqual(["a"]);
    expect(dueCards(cards, day(10)).map((c) => c.puzzleId)).toEqual(["a", "b"]);
    expect(nextDueAt(cards, day(2))?.getTime()).toBe(
      new Date(2026, 11, 4).getTime()
    );
    expect(puzzleCardId("a")).toBe("puzzle:a");
  });

  it("merges two devices' cards with latest wins", () => {
    const one: PuzzleCard = schedulePuzzleCard(
      undefined,
      { ...base, solved: false },
      day(1)
    )!;
    const two = schedulePuzzleCard(one, { ...base, solved: true }, day(2))!;
    const merged = mergeRecordSets(
      [
        record(
          "srsCards",
          puzzleCardId("abc"),
          one,
          "2026-12-01T10:00:00.000Z",
          "a"
        ),
      ],
      [
        record(
          "srsCards",
          puzzleCardId("abc"),
          two,
          "2026-12-02T10:00:00.000Z",
          "b"
        ),
      ]
    );
    expect(merged).toHaveLength(1);
    expect((merged[0].data as PuzzleCard).box).toBe(2);
  });
});

describe("attempts and activity", () => {
  const attempt = (over: Partial<PuzzleAttempt>): PuzzleAttempt => ({
    v: 1,
    puzzleId: "x",
    source: "lichess",
    rating: 900,
    solved: true,
    first: true,
    mode: "mixed",
    ms: 5000,
    at: new Date(2026, 11, 15, 10).toISOString(),
    ...over,
  });

  it("collects attempted ids from records and plain data", () => {
    const ids = attemptedIds([
      record("puzzleAttempts", "1", attempt({ puzzleId: "a" })),
      attempt({ puzzleId: "b" }),
    ]);
    expect([...ids].sort()).toEqual(["a", "b"]);
  });

  it("counts today's attempts and clean solves on the local day", () => {
    const now = new Date(2026, 11, 15, 22);
    const summary = daySummary(
      [
        attempt({}),
        attempt({ solved: false }),
        attempt({ at: new Date(2026, 11, 14, 23).toISOString() }),
        attempt({ at: "not a date" }),
      ],
      now
    );
    expect(summary).toEqual({ attempted: 2, solved: 1 });
  });

  it("union of attempts from two devices loses nothing", () => {
    const merged = mergeRecordSets(
      [record("puzzleAttempts", "id-a", attempt({ puzzleId: "a" }))],
      [
        record(
          "puzzleAttempts",
          "id-b",
          attempt({ puzzleId: "b" }),
          undefined,
          "b"
        ),
      ]
    );
    expect(attemptedIds(merged).size).toBe(2);
  });

  it("keeps other features' fields when it marks a day", () => {
    expect(localDateKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    const merged = mergeActivityDay(
      { v: 1, date: "2026-12-15", kinds: ["lessons"], lessons: 2 },
      "2026-12-15",
      "puzzles"
    );
    expect(merged.kinds).toEqual(["lessons", "puzzles"]);
    expect(merged.lessons).toBe(2);
    expect(activityHasKind(merged, "puzzles")).toBe(true);
    expect(activityHasKind(undefined, "puzzles")).toBe(false);
    expect(mergeActivityDay(null, "2026-12-15", "puzzles")).toEqual({
      v: 1,
      date: "2026-12-15",
      kinds: ["puzzles"],
    });
  });
});

describe("puzzle query", () => {
  it("reads defaults and valid values", () => {
    expect(parsePuzzleQuery({})).toEqual(DEFAULT_PUZZLE_QUERY);
    expect(
      parsePuzzleQuery({ theme: "fork", level: "easier", opening: "italian" })
    ).toEqual({
      mode: "mixed",
      theme: "fork",
      opening: "italian",
      level: "easier",
    });
    expect(parsePuzzleQuery({ mode: ["review"] }).mode).toBe("review");
  });

  it("drops unknown values and filters outside mixed mode", () => {
    expect(parsePuzzleQuery({ mode: "x", level: "hardest" })).toEqual(
      DEFAULT_PUZZLE_QUERY
    );
    expect(parsePuzzleQuery({ theme: "<script>" }).theme).toBeUndefined();
    expect(
      parsePuzzleQuery({ mode: "mine", theme: "fork" }).theme
    ).toBeUndefined();
  });

  it("writes only what differs from the defaults", () => {
    expect(puzzleQueryToParams(DEFAULT_PUZZLE_QUERY)).toEqual({});
    expect(puzzleHref({ theme: "mateIn1", level: "harder" })).toBe(
      "/puzzles?theme=mateIn1&level=harder"
    );
    expect(puzzleHref({ mode: "review" })).toBe("/puzzles?mode=review");
    const q = parsePuzzleQuery({
      theme: "pin",
      opening: "french",
      level: "easier",
    });
    expect(parsePuzzleQuery(puzzleQueryToParams(q))).toEqual(q);
  });
});

describe("training catalogue", () => {
  it("names and describes every theme it offers", () => {
    for (const group of TRAINING_THEME_GROUPS) {
      for (const key of group.themes) {
        expect(PUZZLE_THEMES[key], key).toBeDefined();
        expect(PUZZLE_THEMES[key].description.length).toBeGreaterThan(10);
      }
    }
    expect(isDisplayTheme("fork")).toBe(true);
    expect(isDisplayTheme("short")).toBe(false);
  });

  it("has unique opening family keys", () => {
    const keys = OPENING_FAMILIES.map((f) => f.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(openingFamily("italian")?.tags).toEqual(["Italian_Game"]);
    expect(openingFamily("nope")).toBeUndefined();
  });
});

describe("recommended session", () => {
  it("puts due reviews first, then own mistakes, then mixed", () => {
    expect(
      recommendPuzzleSession({
        due: 3,
        newMistakes: 4,
        rating: 950,
        solvedToday: 0,
      })
    ).toMatchObject({ kind: "review", count: 3, href: "/puzzles?mode=review" });
    expect(
      recommendPuzzleSession({
        due: 0,
        newMistakes: 4,
        rating: 950,
        solvedToday: 0,
      })
    ).toMatchObject({ kind: "mine", count: 4, href: "/puzzles?mode=mine" });
    const mixed = recommendPuzzleSession({
      due: 0,
      newMistakes: 0,
      rating: 950,
      solvedToday: 4,
    });
    expect(mixed).toMatchObject({ kind: "mixed", count: 6, href: "/puzzles" });
    expect(mixed.label).toBe("Solve 6 puzzles near 950");
  });
});

describe("alternative first moves", () => {
  it("accepts an engine-equal move when the solution is one move", () => {
    const state = startPuzzle({
      id: "mine-x",
      fen: "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
      moves: ["g1f3", "b8c6"],
      altMoves: ["d7d6"],
      rating: 0,
      themes: [],
      openingTags: [],
    });
    expect(applyUserMove(state, "d7d6").kind).toBe("solved");
    expect(applyUserMove(state, "b8c6").kind).toBe("solved");
    expect(applyUserMove(state, "a7a6").kind).toBe("wrong");
  });
});

describe("due labels", () => {
  it("counts calendar days, not 24 hour blocks", () => {
    const now = new Date(2026, 11, 15, 23, 30);
    expect(calendarDaysUntil(new Date(2026, 11, 16, 0, 0), now)).toBe(1);
    expect(dueLabel(new Date(2026, 11, 16), now)).toBe("tomorrow");
    expect(dueLabel(new Date(2026, 11, 18), now)).toBe("in 3 days");
    expect(dueLabel(new Date(2026, 11, 15, 1), now)).toBe("today");
  });
});
