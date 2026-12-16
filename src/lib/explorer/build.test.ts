import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import {
  aggregateGames,
  type AggGame,
} from "../../../scripts/data/explorerAggregate";
import {
  gameFromParts,
  movetextToSan,
  scanPgnLines,
} from "../../../scripts/data/pgnScan";
import { positionKey } from "./key";

describe("pgn scanning", () => {
  it("strips comments, variations, numbers and annotations", () => {
    const text =
      "1. e4 { [%eval 0.2] [%clk 1:30:00] } 1... e5?! { Inaccuracy. } 2. Nf3 (2. f4 exf4) 2... Nc6 $1 3. Bb5 1-0";
    expect(movetextToSan(text)).toEqual(["e4", "e5", "Nf3", "Nc6", "Bb5"]);
    expect(movetextToSan("1.e4 e5 2.Nf3")).toEqual(["e4", "e5", "Nf3"]);
  });

  const tags = {
    Result: "1-0",
    WhiteElo: "2500",
    BlackElo: "2400",
    UTCDate: "2024.03.02",
    Variant: "Standard",
    White: "A",
    Black: "B",
  };
  const longMoves = Array.from(
    { length: 12 },
    (_, i) => `${i + 1}. Nf3 Nf6`
  ).join(" ");

  it("filters by rating, result, length, variant and start position", () => {
    expect(gameFromParts(tags, longMoves)?.year).toBe(2024);
    expect(
      gameFromParts({ ...tags, WhiteElo: "2100" }, longMoves)
    ).toBeUndefined();
    expect(
      gameFromParts({ ...tags, BlackElo: "3100" }, longMoves)
    ).toBeUndefined();
    expect(gameFromParts({ ...tags, Result: "*" }, longMoves)).toBeUndefined();
    expect(
      gameFromParts({ ...tags, Variant: "Chess960" }, longMoves)
    ).toBeUndefined();
    expect(
      gameFromParts({ ...tags, FEN: "8/8/8/8/8/8/8/K6k w - - 0 1" }, longMoves)
    ).toBeUndefined();
    expect(gameFromParts(tags, "1. e4 e5 2. Nf3 Nc6")).toBeUndefined();
    expect(
      gameFromParts(
        { ...tags, WhiteElo: undefined as unknown as string },
        longMoves
      )
    ).toBeUndefined();
  });

  it("walks a multi game PGN", async () => {
    const game = (result: string, elo: string) =>
      [
        '[Event "x"]',
        '[White "A"]',
        '[Black "B"]',
        `[Result "${result}"]`,
        `[WhiteElo "${elo}"]`,
        '[BlackElo "2300"]',
        "",
        `${longMoves} ${result}`,
        "",
      ].join("\n");
    const text = [
      game("1-0", "2400"),
      game("0-1", "1900"),
      game("1/2-1/2", "2600"),
    ].join("\n");
    async function* lines() {
      yield* text.split("\n");
    }
    const kept: number[] = [];
    const result = await scanPgnLines(lines(), (g) => kept.push(g.score));
    expect(result).toEqual({ seen: 3, kept: 2 });
    expect(kept).toEqual([1, 0.5]);
  });
});

describe("explorer aggregation", () => {
  const games: AggGame[] = [
    { moves: "e4 e5 Nf3 Nc6", result: 2, rating: 2500, year: 2024 },
    { moves: "e4 e5 Nf3 Nf6", result: 1, rating: 2400, year: 2025 },
    { moves: "e4 c5 Nf3 d6", result: 0, rating: 2600, year: 2023 },
    { moves: "d4 d5 c4 e6", result: 2, rating: 2300, year: 2022 },
    { moves: "e4 e5 Nf3 Nc6", result: 0, rating: 2450, year: 2026 },
    // Transposes into the same position as the first game after four plies.
    { moves: "Nf3 Nc6 e4 e5", result: 2, rating: 2500, year: 2021 },
    // A short game that is a prefix of other games.
    { moves: "e4 e5", result: 1, rating: 2350, year: 2020 },
    // Illegal move.
    { moves: "e4 e5 Ke3", result: 2, rating: 2500, year: 2024 },
  ];

  it("matches a game by game replay", () => {
    const { positions, illegal } = aggregateGames(games, 30);
    expect(illegal).toBe(1);
    // Brute force reference.
    const ref = new Map<string, Map<string, number[]>>();
    for (const g of games.slice(0, 7)) {
      const chess = new Chess();
      for (const san of g.moves.split(" ")) {
        const key = positionKey(chess.fen());
        const m = chess.move(san);
        const uci = m.from + m.to + (m.promotion ?? "");
        const moves = ref.get(key) ?? new Map<string, number[]>();
        ref.set(key, moves);
        const s = moves.get(uci) ?? [0, 0, 0, 0, 0, 0];
        moves.set(uci, s);
        s[0]++;
        if (g.result === 2) s[1]++;
        else if (g.result === 1) s[2]++;
        else s[3]++;
        s[4] += g.rating;
        s[5] = Math.max(s[5], g.year);
      }
    }
    expect(positions.size).toBe(ref.size);
    for (const [key, moves] of ref) {
      const got = positions.get(key);
      expect(got, key).toBeDefined();
      expect(new Map([...got!].map(([k, v]) => [k, [...v]]))).toEqual(moves);
    }
    const start = positions.get(positionKey(new Chess().fen()))!;
    expect(start.get("e2e4")?.[0]).toBe(5);
  });

  it("respects maxPly", () => {
    const { positions } = aggregateGames(games.slice(0, 3), 2);
    const total = [...positions.values()].reduce((s, m) => s + m.size, 0);
    // start: e4; after e4: e5, c5; after e4 e5 would need ply 3.
    expect(total).toBe(3);
  });

  it("counts identical games separately", () => {
    const same: AggGame[] = [
      { moves: "e4 e5", result: 2, rating: 2400, year: 2024 },
      { moves: "e4 e5", result: 0, rating: 2600, year: 2025 },
    ];
    const { positions } = aggregateGames(same, 30);
    const start = positions.get(positionKey(new Chess().fen()))!.get("e2e4")!;
    expect(start.slice(0, 4)).toEqual([2, 1, 0, 1]);
    expect(start[4]).toBe(5000);
  });
});
