import { createHash } from "node:crypto";
import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { randomPositions, stubMaiaSession } from "../testing";
import {
  boardPlanes,
  eloBucket,
  encodeMaia2,
  MAIA2_INPUT_SIZE,
  MAIA2_MOVE_COUNT,
  maia2MoveIndex,
  maia2Moves,
  maskedPolicy,
  mirrorFen,
  mirrorMove,
  whiteWinProbability,
} from "./encoding";
import { predictBatch } from "./predict";
import reference from "./maia2.reference.json";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const plane = (planes: Float32Array, p: number) =>
  planes.slice(p * 64, (p + 1) * 64);
const sum = (a: ArrayLike<number>) => Array.from(a).reduce((s, x) => s + x, 0);

describe("Maia-2 move vocabulary", () => {
  it("has 1880 distinct moves", () => {
    const moves = maia2Moves();
    expect(moves).toHaveLength(MAIA2_MOVE_COUNT);
    expect(new Set(moves).size).toBe(MAIA2_MOVE_COUNT);
  });

  it("matches the CSSLab/maia2 list index for index", () => {
    const hash = createHash("sha256")
      .update(maia2Moves().join("\n"))
      .digest("hex");
    expect(reference.vocabularyCount).toBe(MAIA2_MOVE_COUNT);
    expect(hash).toBe(reference.vocabularySha256);
  });

  it("starts with the a1 queen moves from the top square down", () => {
    expect(maia2Moves().slice(0, 3)).toEqual(["a1h8", "a1a8", "a1g7"]);
    expect(maia2MoveIndex("e1g1")).toBeDefined();
    expect(maia2MoveIndex("e1c1")).toBeDefined();
    expect(maia2Moves().slice(-4)).toEqual([
      "h7g8q",
      "h7g8r",
      "h7g8b",
      "h7g8n",
    ]);
    expect(maia2MoveIndex("a2a1q")).toBeUndefined();
  });
});

describe("Elo buckets", () => {
  it("follow map_to_category", () => {
    const cases: [number, number][] = [
      [0, 0],
      [600, 0],
      [1099, 0],
      [1100, 1],
      [1199, 1],
      [1200, 2],
      [1550, 5],
      [1999, 9],
      [2000, 10],
      [2900, 10],
      [Number.NaN, 0],
    ];
    for (const [elo, bucket] of cases)
      expect(eloBucket(elo), `${elo}`).toBe(bucket);
  });
});

describe("mirroring", () => {
  it("mirrors moves and positions", () => {
    expect(mirrorMove("e7e5")).toBe("e2e4");
    expect(mirrorMove("h2h1q")).toBe("h7h8q");
    expect(
      mirrorFen("rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b Kq e3 0 1")
    ).toBe("rnbqkbnr/pppp1ppp/8/4p3/8/8/PPPPPPPP/RNBQKBNR w Qk e6 0 1");
    expect(mirrorFen(mirrorFen(START))).toBe(START);
  });

  it("gives chess.js the mirrored legal moves on 60 random positions", () => {
    for (const { fen } of randomPositions(60, 5)) {
      const mirrored = mirrorFen(fen);
      const a = new Chess(fen)
        .moves({ verbose: true })
        .map((m) => mirrorMove(m.from + m.to + (m.promotion ?? "")))
        .sort();
      const b = new Chess(mirrored)
        .moves({ verbose: true })
        .map((m) => m.from + m.to + (m.promotion ?? ""))
        .sort();
      expect(b, fen).toEqual(a);
    }
  });
});

describe("board planes", () => {
  it("encodes the start position", () => {
    const planes = boardPlanes(START);
    expect(planes).toHaveLength(MAIA2_INPUT_SIZE);
    expect(sum(plane(planes, 0))).toBe(8);
    expect(plane(planes, 0)[8 + 4]).toBe(1); // e2
    expect(plane(planes, 1)[1]).toBe(1); // b1 knight
    expect(plane(planes, 5)[4]).toBe(1); // e1 king
    expect(plane(planes, 11)[60]).toBe(1); // e8 king
    for (const p of [12, 13, 14, 15, 16])
      expect(sum(plane(planes, p))).toBe(64);
    expect(sum(plane(planes, 17))).toBe(0);
  });

  it("encodes castling rights, turn and en passant", () => {
    const planes = boardPlanes(
      "rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w Kq d6 0 3"
    );
    expect([13, 14, 15, 16].map((p) => sum(plane(planes, p)))).toEqual([
      64, 0, 0, 64,
    ]);
    expect(plane(planes, 17)[5 * 8 + 3]).toBe(1); // d6
    expect(sum(plane(planes, 17))).toBe(1);
    const black = boardPlanes("4k3/8/8/8/8/8/8/4K3 b - - 0 1");
    expect(sum(plane(black, 12))).toBe(0);
  });

  it("drops a castling right whose rook has left", () => {
    const planes = boardPlanes("4k3/8/8/8/8/8/8/R3K3 w KQ - 0 1");
    expect(sum(plane(planes, 13))).toBe(0);
    expect(sum(plane(planes, 14))).toBe(64);
  });
});

describe("encodeMaia2 and masking", () => {
  it("finds every legal move in the vocabulary on 200 random positions", () => {
    for (const { fen } of randomPositions(200, 11)) {
      const input = encodeMaia2(fen);
      const legal = new Chess(fen).moves().length;
      expect(input.legal).toHaveLength(legal);
      expect(input.mirrored).toBe(fen.split(" ")[1] === "b");
      expect(sum(plane(input.planes, 12))).toBe(64);
    }
  });

  it("softmaxes over legal moves only", () => {
    const input = encodeMaia2(START);
    const logits = new Float32Array(MAIA2_MOVE_COUNT).fill(50);
    for (const m of input.legal) logits[m.index] = 0;
    logits[maia2MoveIndex("e2e4")!] = Math.log(3);
    const policy = maskedPolicy(input, logits);
    expect(policy).toHaveLength(20);
    expect(policy[0]).toEqual({ uci: "e2e4", p: expect.closeTo(3 / 22, 6) });
    expect(sum(policy.map((m) => m.p))).toBeCloseTo(1, 9);
  });

  it("maps Black moves back, promotions and castling included", () => {
    const input = encodeMaia2(
      "r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R b KQkq - 6 8"
    );
    const ucis = input.legal.map((m) => m.uci);
    expect(ucis).toContain("e8g8");
    expect(ucis).toContain("e8c8");
    expect(input.legal.find((m) => m.uci === "e8g8")!.index).toBe(
      maia2MoveIndex("e1g1")
    );
    const promo = encodeMaia2("8/8/8/8/8/4k3/7p/1K6 b - - 0 60");
    expect(promo.legal.map((m) => m.uci)).toEqual(
      expect.arrayContaining(["h2h1q", "h2h1r", "h2h1b", "h2h1n"])
    );
  });

  it("gives no moves when the game is over", () => {
    const mate =
      "rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3";
    expect(encodeMaia2(mate).legal).toEqual([]);
  });

  it("turns the value into White's win probability", () => {
    expect(whiteWinProbability(1, false)).toBe(1);
    expect(whiteWinProbability(0.5, true)).toBeCloseTo(0.25, 9);
    expect(whiteWinProbability(-3, false)).toBe(0);
  });

  it("runs batches through a session", async () => {
    const session = stubMaiaSession();
    const fens = randomPositions(12, 3).map((p) => p.fen);
    const predictions = await predictBatch(
      session,
      fens.map((fen) => ({ fen, eloSelf: 1500, eloOppo: 1400 }))
    );
    expect(session.calls).toBe(1);
    predictions.forEach((p, i) => {
      expect(sum(p.policy.map((m) => m.p))).toBeCloseTo(1, 6);
      const legal = new Set(
        new Chess(fens[i]).moves({ verbose: true }).map((m) => m.lan)
      );
      for (const m of p.policy) expect(legal.has(m.uci)).toBe(true);
    });
  });
});
