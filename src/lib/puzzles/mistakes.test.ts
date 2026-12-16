import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import { MoveClassification, EngineName } from "@/types/enums";
import type { GameEval, PositionEval } from "@/types/eval";
import {
  applyUserMove,
  extractGameMistakes,
  extractMistakePuzzles,
  hashKey,
  isMistakePuzzle,
  isMistakePuzzleId,
  startPuzzle,
  type MistakeSourceGame,
} from "./index";

// 1.e4 e5 2.Qh5 Nc6 3.Bc4 Nf6?? 4.Qxf7#
const PGN = `[White "Mila"]
[Black "You"]
[Result "1-0"]

1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0`;

const level = (pv: string[] = ["a2a3"]): PositionEval => ({
  lines: [{ pv, cp: 0, depth: 16, multiPv: 1 }],
  moveClassification: MoveClassification.Best,
});

const evalFor = (
  over: Partial<Record<number, PositionEval>> = {}
): GameEval => {
  const positions: PositionEval[] = Array.from({ length: 8 }, () => level());
  // Position after 3.Bc4 (index 5): the engine wants 3...g6, 3...Qe7 is as good.
  positions[5] = {
    bestMove: "g7g6",
    lines: [
      { pv: ["g7g6", "h5f3", "g8f6"], cp: 0, depth: 16, multiPv: 1 },
      { pv: ["d8e7", "b1c3"], cp: 10, depth: 16, multiPv: 2 },
      { pv: ["g8h6", "d2d4"], cp: 150, depth: 16, multiPv: 3 },
    ],
    moveClassification: MoveClassification.Best,
  };
  // After 3...Nf6?? White mates in one.
  positions[6] = {
    bestMove: "h5f7",
    lines: [{ pv: ["h5f7"], mate: 1, depth: 16, multiPv: 1 }],
    moveClassification: MoveClassification.Blunder,
  };
  positions[7] = { lines: [{ pv: [], mate: 0, depth: 0, multiPv: 1 }] };
  Object.assign(positions, over);
  return {
    positions,
    accuracy: { white: 90, black: 40 },
    settings: {
      engine: EngineName.Stockfish18Lite,
      depth: 16,
      multiPv: 3,
      date: "2026-12-14",
    },
  };
};

const game = (over: Partial<MistakeSourceGame> = {}): MistakeSourceGame => ({
  id: 7,
  uid: "g-7",
  pgn: PGN,
  white: { name: "Mila" },
  black: { name: "You" },
  date: "2026.12.14",
  eval: evalFor(),
  ...over,
});

const sideOf = (g: MistakeSourceGame) =>
  g.black.name === "You" ? "b" : g.white.name === "You" ? "w" : undefined;

describe("extractGameMistakes", () => {
  it("turns the owner's blunder into a puzzle that starts one move earlier", () => {
    const [p, ...rest] = extractGameMistakes(game(), { sideOf });
    expect(rest).toHaveLength(0);
    expect(p.source).toBe("mine");
    expect(p.ply).toBe(5);
    expect(p.classification).toBe("blunder");
    expect(p.playedSan).toBe("Nf6");
    expect(p.bestSan).toBe("g6");
    expect(p.moves).toEqual(["f1c4", "g7g6"]);
    expect(p.altMoves).toEqual(["d8e7"]);
    expect(p.continuation).toEqual(["h5f3", "g8f6"]);
    expect(p.opponent).toBe("Mila");
    expect(p.ownerSide).toBe("b");
    expect(p.gameId).toBe(7);
    expect(p.winBest).toBe(50);
    expect(p.winPlayed).toBe(0);
    expect(isMistakePuzzle(p)).toBe(true);
    expect(isMistakePuzzleId(p.id)).toBe(true);

    // The puzzle position is the one before 3.Bc4, Black to solve after it.
    const chess = new Chess(p.fen);
    expect(chess.turn()).toBe("w");
    const state = startPuzzle(p);
    expect(state.userColor).toBe("b");
    expect(applyUserMove(state, "g7g6").kind).toBe("solved");
    expect(applyUserMove(state, "d8e7").kind).toBe("solved");
    expect(applyUserMove(state, "g8f6").kind).toBe("wrong");
  });

  it("needs a known side and a review", () => {
    expect(extractGameMistakes(game(), { sideOf: () => undefined })).toEqual(
      []
    );
    expect(extractGameMistakes(game({ eval: undefined }), { sideOf })).toEqual(
      []
    );
  });

  it("ignores the opponent's mistakes", () => {
    const g = game({ white: { name: "You" }, black: { name: "Mila" } });
    expect(extractGameMistakes(g, { sideOf })).toEqual([]);
  });

  it("skips small swings and moves equal to the best move", () => {
    const small = evalFor({
      6: {
        lines: [{ pv: ["h5f7"], cp: 60, depth: 16, multiPv: 1 }],
        moveClassification: MoveClassification.Mistake,
      },
    });
    expect(extractGameMistakes(game({ eval: small }), { sideOf })).toEqual([]);
    const same = evalFor();
    same.positions[5] = { ...same.positions[5], bestMove: "g8f6" };
    expect(extractGameMistakes(game({ eval: same }), { sideOf })).toEqual([]);
  });

  it("tags a best line that mates", () => {
    const mating = evalFor();
    mating.positions[5] = {
      bestMove: "g7g6",
      lines: [{ pv: ["g7g6"], mate: -3, depth: 16, multiPv: 1 }],
      moveClassification: MoveClassification.Best,
    };
    const [p] = extractGameMistakes(game({ eval: mating }), { sideOf });
    expect(p.themes).toEqual(["mateIn3"]);
  });

  it("survives a broken PGN", () => {
    expect(
      extractGameMistakes(game({ pgn: "1. e4 e5 2. Ke9" }), { sideOf })
    ).toEqual([]);
  });
});

describe("extractMistakePuzzles", () => {
  it("keeps one puzzle per position and best move, from the first game", () => {
    const list = extractMistakePuzzles(
      [game({ id: 9, uid: "g-9" }), game({ id: 7 })],
      { sideOf }
    );
    expect(list).toHaveLength(1);
    expect(list[0].gameId).toBe(9);
  });

  it("makes stable short ids", () => {
    expect(hashKey("abc")).toBe(hashKey("abc"));
    expect(hashKey("abc")).not.toBe(hashKey("abd"));
  });
});
