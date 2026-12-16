// Strength checks of the human model on the engine (the committed Rust
// build, loaded from disk). The knob profile itself (monotone knobs,
// clamping) is tested natively in rust/daro-core/tests/human.rs.
import { beforeAll, describe, expect, it } from "vitest";
import {
  DARO_MAX_ELO,
  DARO_MIN_ELO,
  MATE_GUARD_ELO,
  type DaroMoveRequest,
  type DaroMoveResult,
} from "./protocol";
import {
  OPENINGS,
  START_FEN,
  addResult,
  daroPlayer,
  emptyScore,
  playGame,
} from "./match";
import { createRng } from "../../rng";
import { DaroBoard, search } from "./wasm/daro_wasm";
import { getDaroMoveWasm } from "./wasm/loader";
import { loadDaroWasmNode } from "./wasm/node";

beforeAll(() => loadDaroWasmNode());

/** Runs `fn` on a board for `fen` and frees it. */
const withBoard = <T>(fen: string, fn: (pos: DaroBoard) => T): T => {
  const pos = new DaroBoard(fen);
  try {
    return fn(pos);
  } finally {
    pos.free();
  }
};

const isLegal = (fen: string, uci: string): boolean =>
  withBoard(fen, (pos) => pos.parseUci(uci) !== undefined);

const matesAfter = (fen: string, uci: string): boolean =>
  withBoard(fen, (pos) => {
    pos.playUci(uci);
    return pos.isCheckmate();
  });

/** Score of a fresh search to `depth`, from the side to move. */
const searchScore = (fen: string, moves: string[], depth: number): number =>
  (JSON.parse(search(fen, moves, depth)) as { score: number }).score;

// Positions reached by random play from the start, a few plies deep.
const randomPositions = (count: number, seed: number): string[] => {
  const rng = createRng(seed);
  const out: string[] = [];
  while (out.length < count) {
    withBoard(START_FEN, (pos) => {
      const plies = 4 + Math.floor(rng() * 60);
      for (let i = 0; i < plies; i++) {
        const moves = pos.legalMoves();
        if (moves.length === 0 || pos.isDraw()) break;
        pos.makeMove(moves[Math.floor(rng() * moves.length)]);
      }
      if (pos.legalMoves().length > 0 && !pos.isDraw()) out.push(pos.fen());
    });
  }
  return out;
};

const LEVELS = [400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400];

const getDaroMove = (request: DaroMoveRequest): DaroMoveResult =>
  getDaroMoveWasm(request);

describe("strength levels", () => {
  it("never plays an illegal move at any level", () => {
    const fens = randomPositions(300, 99);
    fens.forEach((fen, i) => {
      const elo = LEVELS[i % LEVELS.length];
      const result = getDaroMove({ fen, elo, seed: i });
      expect(result.move, `${fen} at ${elo}`).not.toBeNull();
      expect(isLegal(fen, result.move!), `${fen} at ${elo}`).toBe(true);
    });
    // Full strength too, with a small node budget to keep the test fast.
    for (const fen of fens.slice(0, 40)) {
      const result = getDaroMove({ fen, elo: DARO_MAX_ELO, nodes: 3000 });
      expect(isLegal(fen, result.move!)).toBe(true);
    }
  }, 120_000);

  it("is deterministic for a given seed", () => {
    const fens = randomPositions(20, 5);
    for (const elo of [400, 800, 1200]) {
      const first = fens.map((fen) => getDaroMove({ fen, elo, seed: 42 }).move);
      const again = fens.map((fen) => getDaroMove({ fen, elo, seed: 42 }).move);
      expect(again).toEqual(first);
    }
    // Different seeds give some variety at low levels.
    const fen = fens[3];
    const moves = new Set(
      Array.from(
        { length: 20 },
        (_, seed) => getDaroMove({ fen, elo: 500, seed }).move
      )
    );
    expect(moves.size).toBeGreaterThan(1);
  }, 30_000);

  it("never misses mate in one from the guard level, sometimes below", () => {
    const fens = [
      "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
      "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
      "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2",
    ];
    let missedAtMin = 0;
    for (const fen of fens) {
      for (let seed = 0; seed < 30; seed++) {
        for (const elo of [MATE_GUARD_ELO, 900, 1300]) {
          const move = getDaroMove({ fen, elo, seed }).move!;
          expect(matesAfter(fen, move), `${fen} ${elo} ${seed}`).toBe(true);
        }
        const low = getDaroMove({ fen, elo: DARO_MIN_ELO, seed }).move!;
        if (!matesAfter(fen, low)) missedAtMin++;
      }
    }
    expect(missedAtMin).toBeGreaterThan(0);
    expect(missedAtMin).toBeLessThan(45);
  });

  it("hangs material at the lowest level much more often than higher up", () => {
    // Positions from games between mid-level bots, so they look like play.
    const fens: string[] = [];
    const white = daroPlayer(900, 1, undefined, getDaroMove);
    const black = daroPlayer(900, 2, undefined, getDaroMove);
    withBoard(START_FEN, (pos) => {
      const moves: string[] = [];
      for (let ply = 0; ply < 80 && fens.length < 40; ply++) {
        if (pos.legalMoves().length === 0 || pos.isDraw()) break;
        const move = (ply % 2 === 0 ? white : black)(moves) as string;
        pos.playUci(move);
        moves.push(move);
        if (ply >= 6 && pos.legalMoves().length > 0 && !pos.isDraw()) {
          fens.push(pos.fen());
        }
      }
    });
    const blunderRate = (elo: number): number => {
      let blunders = 0;
      fens.forEach((fen, i) => {
        const best = searchScore(fen, [], 3);
        const move = getDaroMove({ fen, elo, seed: i }).move!;
        const reply = searchScore(fen, [move], 2);
        // Score of the played move from the mover's view.
        if (best - -reply >= 200) blunders++;
      });
      return blunders / fens.length;
    };
    const low = blunderRate(DARO_MIN_ELO);
    const high = blunderRate(1300);
    expect(low).toBeGreaterThan(0.08);
    expect(low).toBeGreaterThan(high * 2);
  }, 120_000);

  it("prefers natural developing moves in the opening", () => {
    const counts = new Map<string, number>();
    for (let seed = 0; seed < 40; seed++) {
      const move = getDaroMove({ elo: 600, seed }).move!;
      counts.set(move, (counts.get(move) ?? 0) + 1);
    }
    const natural = ["e2e4", "d2d4", "g1f3", "b1c3", "c2c4", "e2e3", "d2d3"];
    const naturalCount = natural.reduce((n, m) => n + (counts.get(m) ?? 0), 0);
    expect(naturalCount).toBeGreaterThanOrEqual(30);
  });

  it("clamps the requested level to the scale", () => {
    const fen = randomPositions(1, 3)[0];
    expect(getDaroMove({ fen, elo: 100, seed: 1 }).elo).toBe(DARO_MIN_ELO);
    expect(getDaroMove({ fen, elo: 1234, seed: 1 }).elo).toBe(1234);
    const full = getDaroMove({ fen, elo: 5000, nodes: 2000 });
    expect(full.elo).toBe(DARO_MAX_ELO);
    // Full strength reports its principal variation, levels below only the move.
    expect(full.pv.length).toBeGreaterThanOrEqual(1);
    expect(getDaroMove({ fen, elo: 800, seed: 1 }).pv).toHaveLength(1);
  });

  it("lower levels lose to higher levels", async () => {
    const pairs: [number, number][] = [
      [400, 1000],
      [800, 1400],
    ];
    for (const [low, high] of pairs) {
      let score = emptyScore();
      for (let g = 0; g < 6; g++) {
        const opening = OPENINGS[g >> 1];
        const lowWhite = g % 2 === 0;
        const lowPlayer = daroPlayer(low, 100 + g, undefined, getDaroMove);
        const highPlayer = daroPlayer(high, 200 + g, undefined, getDaroMove);
        const game = await playGame(
          lowWhite ? lowPlayer : highPlayer,
          lowWhite ? highPlayer : lowPlayer,
          opening,
          240
        );
        expect(game.reason).not.toMatch(/illegal/);
        score = addResult(score, game.result, !lowWhite);
      }
      expect(score.score, `${low} vs ${high}`).toBeGreaterThanOrEqual(0.75);
    }
  }, 120_000);

  it("plays full games to the end without errors", async () => {
    const game = await playGame(
      daroPlayer(500, 7, undefined, getDaroMove),
      daroPlayer(500, 8, undefined, getDaroMove),
      [],
      400
    );
    expect(game.reason).not.toMatch(/illegal/);
    expect(game.moves.length).toBeGreaterThan(10);
    // Every move of the game replays legally.
    withBoard(START_FEN, (pos) => {
      for (const m of game.moves) pos.playUci(m);
    });
  });
});
