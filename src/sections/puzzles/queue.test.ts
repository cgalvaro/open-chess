import { describe, expect, it } from "vitest";
import type { PuzzleCard } from "@/lib/puzzles";
import { reviewQueue, showableCards, tabBadge, triedAllText } from "./queue";

const card = (
  puzzleId: string,
  source: PuzzleCard["source"],
  due: string
): PuzzleCard => ({
  v: 1,
  kind: "puzzle",
  puzzleId,
  source,
  rating: 1500,
  box: 1,
  due,
  lapses: 1,
  reviews: 1,
  lastReviewedAt: "2026-12-01T00:00:00.000Z",
});

const now = new Date("2026-12-16T12:00:00.000Z");

describe("review queue", () => {
  it("leaves out a mine card whose position is gone", () => {
    const cards = [
      card("mine-orphan", "mine", "2026-12-10T00:00:00.000Z"),
      card("mine-live", "mine", "2026-12-20T00:00:00.000Z"),
      card("abc12", "lichess", "2026-12-12T00:00:00.000Z"),
    ];
    const mistakes = [{ id: "mine-live" }];
    expect(showableCards(cards, mistakes).map((c) => c.puzzleId)).toEqual([
      "mine-live",
      "abc12",
    ]);
    const q = reviewQueue(cards, mistakes, now);
    expect(q.due.map((c) => c.puzzleId)).toEqual(["abc12"]);
    expect(q.nextDue?.toISOString()).toBe("2026-12-20T00:00:00.000Z");
  });

  it("counts nothing due when the only due card is orphaned", () => {
    const q = reviewQueue(
      [card("mine-orphan", "mine", "2026-12-10T00:00:00.000Z")],
      [],
      now
    );
    expect(q.due).toHaveLength(0);
    expect(q.cards).toHaveLength(0);
  });
});

describe("puzzle copy", () => {
  it("pluralises the tried-all sentence", () => {
    expect(triedAllText(1)).toMatch(/the one position/);
    expect(triedAllText(1)).not.toMatch(/all 1/);
    expect(triedAllText(3)).toMatch(/all 3 positions/);
  });

  it("drops a zero badge and says what it counts", () => {
    expect(tabBadge(0, "due")).toBeUndefined();
    expect(tabBadge(undefined, "new")).toBeUndefined();
    expect(tabBadge(2, "due")).toEqual({ text: "2", label: "2 due" });
  });
});
