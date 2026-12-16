// The committed Rust build (public/engines/daro/daro_bg.wasm) loaded in Node.
// Runs without a Rust toolchain: it only reads the committed binary. The
// comparisons with the former TypeScript engine are the frozen parity goldens
// (npm run parity -- b1a b1b b1c b1d); here the referee is chess.js.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Chess } from "chess.js";
import { beforeAll, describe, expect, it } from "vitest";
import { createDaroEngine, DaroWorkerLike } from "../client";
import { DaroBoard, moveToUci, search as searchWasm } from "./daro_wasm";
import {
  DaroWorkerInput,
  DaroWorkerOutput,
  handleDaroMessage,
} from "../protocol";
import { DARO_WASM_BUILD } from "./build";
import {
  daroWasmVersion,
  getDaroMoveWasm,
  loadDaroWasmSync,
  perftWasm,
} from "./loader";
import { DARO_WASM_PATH } from "./url";

const root = join(__dirname, "..", "..", "..", "..", "..");

/** Legal moves of chess.js in UCI, sorted. */
const chessJsMoves = (fen: string): string[] =>
  new Chess(fen)
    .moves({ verbose: true })
    .map((m) => m.from + m.to + (m.promotion ?? ""))
    .sort();

const fxPositions = (): string[] => {
  const data = JSON.parse(
    readFileSync(join(root, "parity", "fixtures", "positions.json"), "utf8")
  ) as { positions: { fen: string }[] };
  return data.positions.map((p) => p.fen);
};

beforeAll(() => {
  const bytes = readFileSync(join(root, "public", DARO_WASM_PATH));
  expect(bytes.length).toBe(DARO_WASM_BUILD.bytes);
  loadDaroWasmSync(bytes);
});

describe("Daro WebAssembly build", () => {
  it("is the crate version recorded in build.ts", () => {
    expect(daroWasmVersion()).toBe(DARO_WASM_BUILD.crate);
  });

  it("counts perft like the Chess Programming Wiki", () => {
    const start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const kiwipete =
      "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1";
    expect(perftWasm(start, 3)).toBe(8902);
    expect(perftWasm(kiwipete, 2)).toBe(2039);
    expect(perftWasm(kiwipete, 3)).toBe(97862);
  });

  it("plays legal moves below full strength on FX-POS (B1d; full gate against TS: npm run parity -- b1d)", () => {
    const fens = fxPositions().filter((_, i) => i % 20 === 0);
    expect(fens.length).toBeGreaterThanOrEqual(50);
    const levels = [400, 700, 1000, 1300, 1600];
    fens.forEach((fen, i) => {
      const elo = levels[i % levels.length];
      const result = getDaroMoveWasm({ fen, elo, seed: i });
      // Deterministic for a seed.
      expect({ ...getDaroMoveWasm({ fen, elo, seed: i }), timeMs: 0 }).toEqual({
        ...result,
        timeMs: 0,
      });
      // A finished game (also a draw by rule) has no move.
      const board = new DaroBoard(fen);
      const status = board.gameStatus();
      board.free();
      if (status !== "ongoing") {
        expect(result.move).toBeNull();
        return;
      }
      const chess = new Chess(fen);
      expect(() =>
        chess.move({
          from: result.move!.slice(0, 2),
          to: result.move!.slice(2, 4),
          promotion: result.move![4],
        })
      ).not.toThrow();
      expect(result.elo).toBe(elo);
    });
  });

  it("generates chess.js's legal moves on FX-POS (full gates: npm run parity -- b1a b1b)", () => {
    const fens = fxPositions().filter((_, i) => i % 25 === 0);
    for (const fen of fens) {
      const board = new DaroBoard(fen);
      expect(board.fen()).toBe(fen);
      expect(Array.from(board.legalMoves()).map(moveToUci).sort(), fen).toEqual(
        chessJsMoves(fen)
      );
      expect(Number.isInteger(board.evaluate())).toBe(true);
      board.free();
    }
    expect(() => new DaroBoard("not a fen")).toThrow();
  });

  it("searches to the requested depth with a legal best move (B1c; full gate: npm run parity -- b1c)", () => {
    const positions = fxPositions().filter((_, i) => i % 150 === 0);
    expect(positions.length).toBeGreaterThanOrEqual(20);
    for (const fen of positions) {
      const rs = JSON.parse(searchWasm(fen, [], 4, 20_000)) as {
        bestMove: string | null;
        depth: number;
        nodes: number;
        pv: string[];
        iterations: { depth: number }[];
      };
      const legal = chessJsMoves(fen);
      if (legal.length === 0) {
        expect(rs.bestMove).toBeNull();
        continue;
      }
      expect(legal, fen).toContain(rs.bestMove);
      expect(rs.pv[0]).toBe(rs.bestMove);
      expect(rs.depth).toBeGreaterThanOrEqual(1);
      expect(rs.depth).toBeLessThanOrEqual(4);
      expect(rs.iterations.map((it) => it.depth)).toEqual(
        Array.from({ length: rs.depth }, (_, i) => i + 1)
      );
      // The same search again gives the same answer (fresh table).
      expect(JSON.parse(searchWasm(fen, [], 4, 20_000))).toEqual(rs);
    }
    expect(() => searchWasm("not a fen", [], 2, 100)).toThrow();
  });

  it("plays full strength with the search", () => {
    // Mate in one, from both sides (the evaluation is from White's view).
    const white = getDaroMoveWasm({
      fen: "k7/8/1K6/8/8/8/8/7R w - - 0 1",
      nodes: 50_000,
    });
    expect(white).toMatchObject({
      move: "h1h8",
      evaluation: { mate: 1 },
      elo: 2350,
    });
    const black = getDaroMoveWasm({
      fen: "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2",
      nodes: 50_000,
    });
    expect(black).toMatchObject({ move: "d8h4", evaluation: { mate: -1 } });
    // Takes a hanging queen and reports the score from White's view.
    const hanging = getDaroMoveWasm({
      fen: "4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1",
      nodes: 50_000,
    });
    expect(hanging.move).toBe("d2d5");
    expect(hanging.pv[0]).toBe("d2d5");
    expect(hanging.depth).toBeGreaterThan(1);
    // A time limit stops the search (no node cap).
    const started = Date.now();
    const timed = getDaroMoveWasm({ moveTimeMs: 100 });
    expect(Date.now() - started).toBeLessThan(1000);
    expect(timed.depth).toBeGreaterThan(1);
    // Draws by rule are finished games.
    const draw = { fen: "4k3/8/8/8/8/8/8/4K3 w - - 0 1" };
    expect(getDaroMoveWasm(draw)).toMatchObject({
      move: null,
      evaluation: { cp: 0 },
    });
  });

  it("follows the request and result contract of protocol.ts", () => {
    const result = getDaroMoveWasm({ moves: ["e2e4"], elo: 800, seed: 3 });
    expect(result).toMatchObject({
      move: "b8c6",
      evaluation: { cp: 50 },
      depth: 2,
      nodes: 781,
      pv: ["b8c6"],
      elo: 800,
    });
    expect(typeof result.timeMs).toBe("number");
    // Without a seed the level still answers a legal move (random seed).
    const unseeded = getDaroMoveWasm({ moves: ["e2e4", "e7e5"], elo: 1 });
    expect(unseeded.elo).toBe(375);
    const chess = new Chess();
    chess.move("e4");
    chess.move("e5");
    expect(chessJsMoves(chess.fen())).toContain(unseeded.move);
    const mated = getDaroMoveWasm({
      moves: ["f2f3", "e7e5", "g2g4", "d8h4"],
    });
    expect(mated).toMatchObject({ move: null, evaluation: { mate: 0 } });
    expect(() => getDaroMoveWasm({ moves: ["e2e5"] })).toThrow(/Illegal move/);
  });

  it("serves the client through the worker protocol", async () => {
    const seen: DaroWorkerInput[] = [];
    const worker: DaroWorkerLike = {
      onmessage: null,
      onerror: null,
      terminate: () => undefined,
      postMessage(message) {
        seen.push(message);
        const out: DaroWorkerOutput = handleDaroMessage(
          message,
          getDaroMoveWasm
        );
        setTimeout(() => worker.onmessage?.({ data: out }), 0);
      },
    };
    const engine = createDaroEngine(() => worker, {
      wasmUrl: "/engines/daro/daro_bg.wasm",
    });
    await engine.isReady();
    const result = await engine.getMove({ moves: ["e2e4"], elo: 800, seed: 3 });
    expect(result.move).toBe("b8c6");
    expect(seen.every((m) => m.wasm.url === "/engines/daro/daro_bg.wasm")).toBe(
      true
    );
  });
});
