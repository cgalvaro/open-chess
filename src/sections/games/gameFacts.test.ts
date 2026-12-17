import { describe, expect, it } from "vitest";
import {
  applyFilters,
  NO_FILTERS,
  summarize,
  timeClassFromControl,
  ListGame,
} from "./gameFacts";

const g = (over: Partial<ListGame>): ListGame =>
  ({
    id: 1,
    origin: "pgn",
    title: "x",
    dateLabel: "Today",
    finished: true,
    moves: 10,
    reviewed: false,
    ownerKnown: true,
    both: false,
    haystack: "x",
    ...over,
  }) as ListGame;

describe("timeClassFromControl", () => {
  it("classes by estimated duration", () => {
    expect(timeClassFromControl("60+0")).toBe("bullet");
    expect(timeClassFromControl("180+2")).toBe("blitz");
    expect(timeClassFromControl("600+0")).toBe("rapid");
    expect(timeClassFromControl("1800+0")).toBe("classical");
    expect(timeClassFromControl("1/86400")).toBe("daily");
    expect(timeClassFromControl("-")).toBeUndefined();
    expect(timeClassFromControl(undefined)).toBeUndefined();
  });
});

describe("filters and summary", () => {
  const games = [
    g({
      id: 1,
      outcome: "win",
      origin: "chesscom",
      accuracy: 80,
      reviewed: true,
    }),
    g({ id: 2, outcome: "loss", origin: "lichess", haystack: "sicilian" }),
    g({ id: 3, outcome: "draw", origin: "here", accuracy: 60, reviewed: true }),
    g({ id: 4, origin: "pgn", ownerKnown: false }),
  ];
  it("combines filters", () => {
    expect(applyFilters(games, NO_FILTERS)).toHaveLength(4);
    expect(applyFilters(games, { query: "", origin: "lichess" })).toHaveLength(
      1
    );
    expect(applyFilters(games, { query: "", review: "toReview" })).toHaveLength(
      2
    );
    expect(
      applyFilters(games, { query: "sicil", result: "loss" })
    ).toHaveLength(1);
    expect(
      applyFilters(games, { query: "", result: "win", origin: "here" })
    ).toHaveLength(0);
  });
  it("never invents figures", () => {
    const s = summarize(games);
    expect([s.win, s.draw, s.loss, s.total]).toEqual([1, 1, 1, 4]);
    expect(s.accuracy).toBe(70);
    expect(s.accuracyCount).toBe(2);
    expect(summarize([]).accuracy).toBeUndefined();
  });
});
