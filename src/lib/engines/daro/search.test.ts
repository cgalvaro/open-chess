// The full-strength search of the engine (the committed Rust build, loaded
// from disk). Native versions of these tests: rust/daro-core/tests/search.rs.
import { beforeAll, describe, expect, it } from "vitest";
import { DaroBoard, search } from "./wasm/daro_wasm";
import { getDaroMoveWasm as getDaroMove } from "./wasm/loader";
import { loadDaroWasmNode } from "./wasm/node";

beforeAll(() => loadDaroWasmNode());

const MATE = 30000;

const deliversMate = (fen: string, uci: string): boolean => {
  const pos = new DaroBoard(fen);
  pos.playUci(uci);
  const mate = pos.isCheckmate();
  pos.free();
  return mate;
};

interface SearchJson {
  bestMove: string | null;
  depth: number;
  score: number;
  mate: number | null;
  nodes: number;
}

const searchFen = (fen: string, depth?: number, nodes?: number): SearchJson =>
  JSON.parse(search(fen, [], depth, nodes)) as SearchJson;

const evaluate = (fen: string): number => {
  const pos = new DaroBoard(fen);
  const score = pos.evaluate();
  pos.free();
  return score;
};

const MATE_IN_ONE = [
  "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
  "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
  "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2",
  "k7/8/1K6/8/8/8/8/7R w - - 0 1",
  "k7/2P5/1K6/8/8/8/8/8 w - - 0 1",
];

// Mate in two, checked with Stockfish 17.
const MATE_IN_TWO: { fen: string; first: string }[] = [
  {
    fen: "r2qkb1r/pp2nppp/3p4/2pNN1B1/2BnP3/3P4/PPP2PPP/R2bK2R w KQkq - 1 1",
    first: "d5f6",
  },
  { fen: "1rb4r/pkPp3p/1b1P3n/1Q6/N3Pp2/8/P1P3PP/7K w - - 1 1", first: "b5d5" },
  {
    fen: "4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 1 1",
    first: "b3b8",
  },
  { fen: "6k1/pp4p1/2p5/2bp4/8/P5Pb/1P3rrP/2BRRN1K b - - 0 1", first: "g2g1" },
];

describe("search at full strength", () => {
  it("finds mate in one", () => {
    for (const fen of MATE_IN_ONE) {
      const result = getDaroMove({ fen, nodes: 200_000 });
      expect(result.move, fen).not.toBeNull();
      expect(deliversMate(fen, result.move!), fen).toBe(true);
      const whiteToMove = fen.split(" ")[1] === "w";
      expect(result.evaluation.mate).toBe(whiteToMove ? 1 : -1);
    }
  });

  it("finds mate in two", () => {
    for (const { fen, first } of MATE_IN_TWO) {
      const result = searchFen(fen, undefined, 2_000_000);
      expect(result.bestMove, fen).toBe(first);
      expect(result.mate, fen).toBe(2);
      expect(result.score).toBe(MATE - 3);
    }
  });

  it("wins material in a simple tactic", () => {
    // Knight fork of king and queen.
    const fen = "q3k3/8/8/3N4/8/8/8/4K3 w - - 0 1";
    expect(searchFen(fen, 5).bestMove).toBe("d5c7");
    // Takes a hanging queen.
    const hanging = "4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1";
    expect(getDaroMove({ fen: hanging, nodes: 50_000 }).move).toBe("d2d5");
  });

  it("respects node and time limits", () => {
    const start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const byNodes = searchFen(start, undefined, 20_000);
    expect(byNodes.nodes).toBeLessThan(25_000);
    expect(byNodes.bestMove).not.toBeNull();

    const started = Date.now();
    const byTime = getDaroMove({ moveTimeMs: 150 });
    expect(Date.now() - started).toBeLessThan(1000);
    expect(byTime.depth).toBeGreaterThan(1);
  });

  it("reports draws and finished games", () => {
    const mated = getDaroMove({ fen: "k7/1Q6/1K6/8/8/8/8/8 b - - 0 1" });
    expect(mated.move).toBeNull();
    expect(mated.evaluation).toEqual({ mate: 0 });
    const stalemate = getDaroMove({ fen: "k7/8/1Q6/8/8/8/8/7K b - - 0 1" });
    expect(stalemate.move).toBeNull();
    expect(stalemate.evaluation).toEqual({ cp: 0 });
  });

  it("reports evaluations from White's point of view", () => {
    // Black is a queen up, White to move and Black to move.
    const white = getDaroMove({
      fen: "4k3/8/8/3q4/8/8/8/4K3 w - - 0 1",
      nodes: 20_000,
    });
    const black = getDaroMove({
      fen: "4k3/8/8/3q4/8/8/8/4K3 b - - 0 1",
      nodes: 20_000,
    });
    expect(white.evaluation.cp).toBeLessThan(-500);
    expect(black.evaluation.cp).toBeLessThan(-500);
  });

  it("scores the start position near zero and symmetrically", () => {
    const start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    expect(Math.abs(evaluate(start))).toBeLessThan(30);
    const a =
      "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
    const mirrored =
      "rnbqkb1r/pppp1ppp/5n2/4p3/4P3/2N5/PPPP1PPP/R1BQKBNR b KQkq - 2 3";
    expect(evaluate(a)).toBe(evaluate(mirrored));
  });
});
