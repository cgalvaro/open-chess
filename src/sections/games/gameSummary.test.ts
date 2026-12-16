import { describe, expect, it } from "vitest";
import { Game } from "@/types/game";
import { GameEval } from "@/types/eval";
import { EngineName, MoveClassification } from "@/types/enums";
import {
  countFullMoves,
  formatGameDate,
  gameSubtitle,
  getOpening,
  getOutcome,
  getOwnerSide,
  summarizeGame,
} from "./gameSummary";
import { findKeyMoment } from "./keyMoment";

const game = (over: Partial<Game> = {}): Game => ({
  id: 1,
  pgn: '[Event "x"]\n[White "You"]\n[Black "Stockfish"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 1-0',
  white: { name: "You" },
  black: { name: "Stockfish", rating: 1400 },
  result: "1-0",
  date: "2026.12.13",
  ...over,
});

describe("owner side and outcome", () => {
  it("recognises You and imported usernames", () => {
    expect(getOwnerSide(game())).toBe("w");
    expect(
      getOwnerSide(
        game({ white: { name: "magnus" }, black: { name: "daro_chess" } }),
        ["Daro_Chess"]
      )
    ).toBe("b");
    expect(
      getOwnerSide(game({ white: { name: "A" }, black: { name: "B" } }))
    ).toBeUndefined();
  });

  it("maps results to the owner's outcome", () => {
    expect(getOutcome("1-0", "w")).toBe("win");
    expect(getOutcome("1-0", "b")).toBe("loss");
    expect(getOutcome("0-1", "b")).toBe("win");
    expect(getOutcome("1/2-1/2", "w")).toBe("draw");
    expect(getOutcome("*", "w")).toBeUndefined();
  });
});

describe("pgn helpers", () => {
  it("counts full moves, ignoring comments, variations and results", () => {
    expect(countFullMoves(game().pgn)).toBe(3);
    expect(
      countFullMoves(
        "1. e4 {good} e5 (1... c5 2. Nf3 (2. c3)) 2. Nf3 $1 Nc6 3. Bb5 *"
      )
    ).toBe(3);
    expect(countFullMoves("")).toBe(0);
  });

  it("reads the opening from headers or chess.com ECOUrl", () => {
    expect(
      getOpening({ pgn: '[ECO "C54"]\n[Opening "Italian Game"]\n\n1. e4' })
    ).toEqual({ eco: "C54", name: "Italian Game" });
    expect(
      getOpening({
        pgn: '[ECO "B12"]\n[ECOUrl "https://www.chess.com/openings/Caro-Kann-Defense-Advance-Variation-3...Bf5"]',
      })
    ).toEqual({ eco: "B12", name: "Caro Kann Defense Advance Variation" });
    expect(getOpening({ pgn: "1. e4" })).toEqual({
      eco: undefined,
      name: undefined,
    });
  });
});

describe("dates and summaries", () => {
  const today = new Date(2026, 11, 15);
  it("formats relative dates", () => {
    expect(formatGameDate(new Date(2026, 11, 15), today)).toBe("Today");
    expect(formatGameDate(new Date(2026, 11, 14), today)).toBe("Yesterday");
    expect(formatGameDate(new Date(2026, 11, 13), today)).toBe("13 Dec");
    expect(formatGameDate(new Date(2025, 0, 2), today)).toBe("2 Jan 2025");
    expect(formatGameDate(undefined, today)).toBe("Date unknown");
  });

  it("summarises a game from the owner's side", () => {
    const s = summarizeGame(game(), [], today);
    expect(s.outcome).toBe("win");
    expect(s.opponent.name).toBe("Stockfish");
    expect(s.reviewed).toBe(false);
    expect(gameSubtitle(s)).toBe("Won · 13 Dec · 3 moves");
  });
});

describe("key moment", () => {
  const line = (cp: number) => ({ pv: ["e2e4"], cp, depth: 12, multiPv: 1 });
  const evalOf = (cps: number[], best?: string[]): GameEval => ({
    positions: cps.map((cp, i) => ({
      lines: [line(cp)],
      bestMove: best?.[i],
      moveClassification: i === 4 ? MoveClassification.Blunder : undefined,
    })),
    accuracy: { white: 80, black: 70 },
    settings: {
      engine: EngineName.Stockfish18Lite,
      depth: 12,
      multiPv: 3,
      date: "",
    },
  });

  it("finds the owner's biggest drop and writes a headline", () => {
    // 1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5: White's 3rd move (ply 4) drops from +300 to -400.
    const g = game({
      eval: evalOf([20, 30, 25, 30, 300, -400, -380], [
        undefined,
        undefined,
        undefined,
        undefined,
        "f1b5",
      ] as string[]),
    });
    const km = findKeyMoment(g, "w");
    expect(km?.san).toBe("Bc4");
    expect(km?.moveLabel).toBe("3.");
    expect(km?.headline).toBe(
      "3.Bc4 turned a winning position into a losing one."
    );
    expect(km?.bestSan).toBe("Bb5");
    expect(km?.detail).toMatch(
      /^Winning chances went from \d+% to \d+%\. Better was 3\.Bb5\.$/
    );
  });

  it("returns nothing for a clean game or without a review", () => {
    expect(findKeyMoment(game())).toBeUndefined();
    expect(
      findKeyMoment(game({ eval: evalOf([20, 25, 20, 25, 20, 25, 20]) }), "w")
    ).toBeUndefined();
  });
});
