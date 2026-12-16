// Parity of the Daro board, evaluation, search and human model (B1a to B1d
// of docs/RUST_MIGRATION.md) through the Rust build (the committed
// WebAssembly binary: DaroBoard, search, scoreRootMoves, get_move,
// humanTrace and gaussians in src/lib/engines/daro/wasm/daro_wasm.js).
//
// The goldens were recorded from the TypeScript engine (board.ts, eval.ts,
// search.ts, human.ts, engine.ts and rng.ts), which B1f removed together with
// the .old adapters: the b1a to b1d goldens are frozen (see
// docs/cleanroom/README.md). They stay valid because the WASM build answers
// them identically; they can no longer be re-recorded.
import { join } from "node:path";
import { Chess } from "chess.js";
import type { DaroMoveResult } from "@/lib/engines/daro/protocol";
import { createRng, Rng } from "@/lib/rng";
import {
  DaroBoard,
  gaussians as gaussiansWasm,
  humanTrace as humanTraceWasm,
  moveToUci as moveToUciWasm,
  scoreRootMoves as scoreRootMovesWasm,
  search as searchWasm,
} from "@/lib/engines/daro/wasm/daro_wasm";
import { getDaroMoveWasm } from "@/lib/engines/daro/wasm/loader";
import { loadDaroWasmNode } from "@/lib/engines/daro/wasm/node";
import { FIXTURES, readJson } from "./common";

export const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

/** What the reports need from a board. Moves are packed integers. */
export interface BoardHandle {
  fen(): string;
  hashLo(): number;
  hashHi(): number;
  legal(): number[];
  generate(noisyOnly: boolean): number[];
  makeMove(move: number): boolean;
  unmakeMove(): void;
  makeNull(): void;
  unmakeNull(): void;
  parseUci(uci: string): number | null;
  playUci(uci: string): void;
  perft(depth: number): number;
  status(): string;
  inCheck(): boolean;
  isCheckmate(): boolean;
  isStalemate(): boolean;
  isDraw(): boolean;
  isGameOver(): boolean;
  insufficient(): boolean;
  threefold(): boolean;
  isRepetition(): boolean;
  repetitionCount(): number;
  fifty(): boolean;
  evaluate(): number;
  material(): number;
  phase(): number;
  free(): void;
}

export interface Engine {
  name: "wasm";
  /** Throws on an invalid FEN. */
  open(fen: string): BoardHandle;
  moveToUci(move: number): string;
}

const loadWasm = loadDaroWasmNode;

export const wasmEngine: Engine = {
  name: "wasm",
  moveToUci: (m) => {
    loadWasm();
    return moveToUciWasm(m);
  },
  open(fen) {
    loadWasm();
    const b = new DaroBoard(fen);
    return {
      fen: () => b.fen(),
      hashLo: () => b.hashLo(),
      hashHi: () => b.hashHi(),
      legal: () => Array.from(b.legalMoves()),
      generate: (noisyOnly) => Array.from(b.generate(noisyOnly)),
      makeMove: (m) => b.makeMove(m),
      unmakeMove: () => b.unmakeMove(),
      makeNull: () => b.makeNull(),
      unmakeNull: () => b.unmakeNull(),
      parseUci: (u) => b.parseUci(u) ?? null,
      playUci: (u) => void b.playUci(u),
      perft: (d) => b.perft(d),
      status: () => b.gameStatus(),
      inCheck: () => b.inCheck(),
      isCheckmate: () => b.isCheckmate(),
      isStalemate: () => b.isStalemate(),
      isDraw: () => b.isDraw(),
      isGameOver: () => b.isGameOver(),
      insufficient: () => b.isInsufficientMaterial(),
      threefold: () => b.isThreefoldRepetition(),
      isRepetition: () => b.isRepetition(),
      repetitionCount: () => b.repetitionCount(),
      fifty: () => b.isFiftyMoves(),
      evaluate: () => b.evaluate(),
      material: () => b.materialBalance(),
      phase: () => b.gamePhase(),
      free: () => b.free(),
    };
  },
};

// ---- fixtures ---------------------------------------------------------------

export interface FxPosition {
  fen: string;
  moves?: string[];
  src: string;
}

export const fxPositions = (): FxPosition[] =>
  readJson<{ positions: FxPosition[] }>(join(FIXTURES, "positions.json")).positions;

interface FxGame {
  id: string;
  fens: string[];
  uci: string[];
}

const fxGames = (): FxGame[] => readJson<{ games: FxGame[] }>(join(FIXTURES, "games.json")).games;

/** FNV-1a over the UTF-16 units of the parts, as 8 hex digits. */
const digest = (parts: (string | number | boolean)[]): string => {
  let h = 0x811c9dc5;
  for (const part of parts) {
    const text = `${part};`;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
  }
  return h.toString(16).padStart(8, "0");
};

const openFx = (engine: Engine, p: { fen: string; moves?: string[] }): BoardHandle => {
  const b = engine.open(p.fen);
  for (const m of p.moves ?? []) b.playUci(m);
  return b;
};

// ---- B1a ----------------------------------------------------------------------

/** The standard perft positions of board.test.ts, to the same depths. */
export const PERFT_CASES: { name: string; fen: string; depth: number }[] = [
  { name: "start position", fen: START_FEN, depth: 4 },
  {
    name: "Kiwipete (position 2)",
    fen: "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
    depth: 4,
  },
  { name: "position 3", fen: "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", depth: 5 },
  {
    name: "position 4",
    fen: "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1",
    depth: 4,
  },
  {
    name: "position 4 mirrored",
    fen: "r2q1rk1/pP1p2pp/Q4n2/bbp1p3/Np6/1B3NBn/pPPP1PPP/R3K2R b KQ - 0 1",
    depth: 4,
  },
  {
    name: "position 5",
    fen: "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8",
    depth: 3,
  },
  {
    name: "position 6",
    fen: "r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10",
    depth: 3,
  },
];

/** FEN inputs beyond FX-POS: what the parser keeps, fixes or rejects. */
export const FEN_CASES: string[] = [
  START_FEN,
  "  rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR   w KQkq -  ",
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1 extra",
  "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1",
  "rnbqkbnr/ppp1pppp/8/8/3pP3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 3",
  "rnbqkbnr/ppp1pppp/8/8/3pP3/8/PPPP1PPP/RNBQKBNR b KQkq e3x 0 3",
  "rnbqkbnr/ppp1pppp/8/8/3pP3/8/PPPP1PPP/RNBQKBNR b KQkq z9 0 3",
  "r3k2r/8/8/8/8/8/8/R3K2R w KQkqXYZ - 0 1",
  "r3k2r/8/8/8/8/8/8/1R2K2R w KQkq - 0 1",
  "r3k2r/8/8/8/8/8/8/R3K2R w - - 007 +12",
  "r3k2r/8/8/8/8/8/8/R3K2R w - - 0 0",
  "r3k2r/8/8/8/8/8/8/R3K2R w - - -5 -3",
  "r3k2r/8/8/8/8/8/8/R3K2R w - - abc xyz",
  "r3k2r/8/8/8/8/8/8/R3K2R w - - 1e2 0x10",
  "r3k2r/8/8/8/8/8/8/R3K2R b - -",
  "4k3/8/8/8/8/8/8/4K3 w - - 0 1",
  "8/8/8/8/8/8/8/8 w - - 0 1",
  "4k3/8/8/8/8/8/8/8 w - - 0 1",
  "not a fen",
  "4k3/8/8/8/8/8/8/4K3 x - - 0 1",
  "4k3/8/8/8/8/8/4K3 w - - 0 1",
  "4k3/8/8/8/8/8/8/4K4 w - - 0 1",
  "4k3/8/8/8/8/8/8/4K2 w - - 0 1",
  "4k3/8/8/8/8/8/8/4K9 w - - 0 1",
  "4k3/8/8/8/8/8/8/4X3 w - - 0 1",
  "4k3/8/8/8/8/8/8/4K3 w",
  "",
];

/** UCI inputs, each read in the position of its FEN. */
export const UCI_CASES: { fen: string; uci: string[] }[] = [
  {
    fen: START_FEN,
    uci: ["e2e4", "E2E4", " e2e4 ", "e2e4x", "e2e4p", "e2e4k", "e2e4q", "e2e5", "e2", "z2e4", "e2e4é", "g1f3", "g1h3n"],
  },
  {
    fen: "r3k2r/1P6/8/8/8/8/8/R3K2R w KQkq - 0 1",
    uci: ["e1g1", "e1h1", "e1c1", "e1a1", "b7a8n", "b7a8", "b7b8q", "b7b8r", "b7b8b", "b7b8n", "b7b8k", "b7b8p", "b7b8", "e1e3"],
  },
  {
    fen: "4k3/8/8/8/3p4/8/4P3/4K3 w - - 0 1",
    uci: ["e2e4", "e2e3"],
  },
  { fen: "4k3/8/8/8/3pP3/8/8/4K3 b - e3 0 1", uci: ["d4e3", "d4d3", "e8d8"] },
];

const boardReport = (engine: Engine, b: BoardHandle) => {
  const legal = b.legal();
  const uci = legal.map(engine.moveToUci);
  const pseudo = b.generate(false);
  const noisy = b.generate(true);
  const before = [b.hashLo(), b.hashHi(), b.fen()];
  const children: (string | number)[] = [];
  let uciRoundTrip = 0;
  for (let i = 0; i < legal.length; i++) {
    if (b.parseUci(uci[i]) !== legal[i]) uciRoundTrip++;
    if (!b.makeMove(legal[i])) children.push("illegal");
    else {
      children.push(b.hashLo(), b.hashHi(), b.inCheck() ? 1 : 0);
      b.unmakeMove();
    }
  }
  const restored = [b.hashLo(), b.hashHi(), b.fen()].join(" ") === before.join(" ");
  b.makeNull();
  const nul = [b.hashLo(), b.hashHi(), b.fen()];
  b.unmakeNull();
  const nullRestored = [b.hashLo(), b.hashHi(), b.fen()].join(" ") === before.join(" ");
  const fen = b.fen();
  const again = engine.open(fen);
  const fenRoundTrip = again.fen() === fen && again.hashLo() === b.hashLo() && again.hashHi() === b.hashHi();
  again.free();
  const flags = [b.inCheck(), b.isCheckmate(), b.isStalemate(), b.insufficient(), b.threefold(), b.isRepetition(), b.fifty(), b.isDraw(), b.isGameOver()];
  return [
    fen,
    b.hashLo(),
    b.hashHi(),
    legal.length,
    digest(legal.flatMap((m, i) => [m, uci[i]])),
    pseudo.length,
    digest(pseudo),
    noisy.length,
    digest(noisy),
    digest(children),
    nul[0],
    nul[1],
    digest([nul[2]]),
    b.status(),
    flags.map((f) => (f ? 1 : 0)).join(""),
    b.repetitionCount(),
    `${uciRoundTrip} ${restored} ${nullRestored} ${fenRoundTrip}`,
  ];
};

/** Field names of one entry of `positions` in the b1a report. */
export const B1A_POSITION_FIELDS = [
  "src",
  "fen",
  "hashLo",
  "hashHi",
  "legalCount",
  "legalDigest (packed and UCI, in generation order)",
  "pseudoCount",
  "pseudoDigest",
  "noisyCount",
  "noisyDigest",
  "childrenDigest (hashLo, hashHi, check after each legal move)",
  "nullHashLo",
  "nullHashHi",
  "nullFenDigest",
  "status",
  "flags (inCheck checkmate stalemate insufficient threefold isRepetition fifty draw gameOver)",
  "repetitionCount",
  "checks (UCI round-trip failures, unmake restores, unmakeNull restores, FEN round trip)",
  "perft1",
  "perft2",
  "perft3",
];

export const b1aReport = (engine: Engine) => {
  const perft: Record<string, number[]> = {};
  for (const c of PERFT_CASES) {
    const b = engine.open(c.fen);
    perft[c.name] = [];
    for (let d = 1; d <= c.depth; d++) perft[c.name].push(b.perft(d));
    const fresh = engine.open(c.fen);
    perft[`${c.name} fen after`] = [b.fen() === fresh.fen() ? 1 : 0];
    fresh.free();
    b.free();
  }

  const positions = fxPositions().map((p) => {
    const b = openFx(engine, p);
    const report = [p.src, ...boardReport(engine, b), ...[1, 2, 3].map((d) => b.perft(d))];
    b.free();
    return report;
  });

  // Every FX-GAMES game move by move: incremental keys, repetition and
  // status along real games, then unmade back to the start.
  const games = fxGames().map((g) => {
    const b = engine.open(g.fens[0]);
    const start = [b.hashLo(), b.hashHi(), b.fen()].join(" ");
    const plies: (string | number | boolean)[][] = [];
    for (const m of g.uci) {
      b.playUci(m);
      plies.push([b.hashLo(), b.hashHi(), b.status(), b.repetitionCount(), b.isRepetition()]);
    }
    for (let i = 0; i < g.uci.length; i++) b.unmakeMove();
    const back = [b.hashLo(), b.hashHi(), b.fen()].join(" ") === start;
    b.free();
    return { id: g.id, plies: digest(plies.flat()), last: plies[plies.length - 1] ?? null, back };
  });

  // Repetition and the fifty-move rule along constructed move sequences.
  const shuffle = ["g1f3", "g8f6", "f3g1", "f6g8"];
  const sequences = [
    { fen: START_FEN, moves: [...shuffle, ...shuffle, ...shuffle] },
    { fen: "8/8/4k3/8/8/3K4/8/7R w - - 97 80", moves: ["h1h2", "e6e5", "h2h1", "e5e6", "h1h2"] },
    { fen: "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1", moves: ["e1d1", "e8d8", "d1e1", "d8e8", "e2e4", "e8d8", "e1d1", "d8e8", "d1e1"] },
  ].map((s) => {
    const b = engine.open(s.fen);
    const steps = s.moves.map((m) => {
      b.playUci(m);
      const step: (string | number | boolean)[] = [m, b.hashLo(), b.hashHi(), b.repetitionCount(), b.isRepetition(), b.threefold(), b.status()];
      b.makeNull();
      step.push(b.hashLo(), b.hashHi(), b.isRepetition(), b.repetitionCount());
      b.unmakeNull();
      return step;
    });
    b.free();
    return steps;
  });

  const fens = FEN_CASES.map((input) => {
    try {
      const b = engine.open(input);
      const out = [b.fen(), b.hashLo(), b.hashHi()];
      b.free();
      return { input, out };
    } catch {
      return { input, out: "error" };
    }
  });

  const uci = UCI_CASES.map((c) => {
    const b = engine.open(c.fen);
    const out = c.uci.map((u) => b.parseUci(u));
    b.free();
    return { fen: c.fen, out };
  });

  return { perft, positionFields: B1A_POSITION_FIELDS, positions, games, sequences, fens, uci };
};

// ---- B1b ----------------------------------------------------------------------

/** [score, score after a null move (other side to move), material, phase]. */
export const b1bReport = (engine: Engine) => {
  const positions = fxPositions().map((p) => {
    const b = openFx(engine, p);
    const score = b.evaluate();
    const material = b.material();
    const phase = b.phase();
    b.makeNull();
    const other = b.evaluate();
    b.unmakeNull();
    b.free();
    return [score, other, material, phase];
  });
  return { count: positions.length, positions };
};

// ---- legality fuzz (fuzz.test.ts) through any engine --------------------------

const chessJsMoves = (chess: Chess): string[] =>
  chess
    .moves({ verbose: true })
    .map((m) => m.from + m.to + (m.promotion ?? ""))
    .sort();

const fenWithoutEp = (fen: string): string => {
  const parts = fen.split(" ");
  parts[3] = "-";
  return parts.join(" ");
};

/**
 * The two fuzzes of src/lib/engines/daro/fuzz.test.ts with the same seeds,
 * against chess.js. Returns the mismatches (empty when it agrees) and the
 * number of positions checked.
 */
export const legalityFuzz = (engine: Engine): { positions: number; fenPositions: number; mismatches: string[] } => {
  const mismatches: string[] = [];
  const check = (ok: boolean, what: string, fen: string) => {
    if (!ok && mismatches.length < 20) mismatches.push(`${what} at ${fen}`);
  };
  const rng = createRng(12345);
  let positions = 0;
  for (let game = 0; game < 80; game++) {
    const chess = new Chess();
    const pos = engine.open(START_FEN);
    for (let ply = 0; ply < 200; ply++) {
      positions++;
      const fen = chess.fen();
      const expected = chessJsMoves(chess);
      const actual = pos.legal().map(engine.moveToUci).sort();
      check(actual.join(" ") === expected.join(" "), "legal moves", fen);
      check(fenWithoutEp(pos.fen()) === fenWithoutEp(fen), `fen ${pos.fen()}`, fen);
      check(pos.inCheck() === chess.inCheck(), "check", fen);
      const status = pos.status();
      check((status === "checkmate") === chess.isCheckmate(), "checkmate", fen);
      check((status === "stalemate") === chess.isStalemate(), "stalemate", fen);
      check(pos.insufficient() === chess.isInsufficientMaterial(), "insufficient material", fen);
      check(pos.threefold() === chess.isThreefoldRepetition(), "threefold", fen);
      if (chess.isGameOver() || expected.length === 0) break;
      const captures = expected.filter((m) => {
        const target = chess.get(m.slice(2, 4) as never);
        return Boolean(target) || m.length > 4;
      });
      const pool = captures.length && rng() < 0.5 ? captures : expected;
      const pick = pool[Math.floor(rng() * pool.length)];
      chess.move({ from: pick.slice(0, 2), to: pick.slice(2, 4), promotion: pick[4] });
      pos.playUci(pick);
    }
    pos.free();
  }

  const rng2 = createRng(777);
  let fenPositions = 0;
  for (let game = 0; game < 40; game++) {
    const chess = new Chess();
    for (let ply = 0; ply < 60 && !chess.isGameOver(); ply++) {
      const moves = chess.moves();
      chess.move(moves[Math.floor(rng2() * moves.length)]);
      const fen = chess.fen();
      const pos = engine.open(fen);
      fenPositions++;
      check(pos.legal().map(engine.moveToUci).sort().join(" ") === chessJsMoves(chess).join(" "), "legal moves from FEN", fen);
      pos.free();
    }
  }
  return { positions, fenPositions, mismatches };
};

// ---- B1c ----------------------------------------------------------------------

/** One completed iteration (SearchInfo of search.ts without the time). */
export interface SearchIteration {
  depth: number;
  score: number;
  mate: number | null;
  nodes: number;
  pv: string[];
}

/** The JSON contract of `search` in rust/daro-wasm (SearchJson). */
export interface SearchOutcome extends SearchIteration {
  bestMove: string | null;
  iterations: SearchIteration[];
}

export interface RootScoresOutcome {
  depth: number;
  nodes: number;
  scores: { move: string; score: number }[];
}

/** The search entry points, each on a fresh table with no time limit. */
export interface SearchBackend {
  name: "wasm";
  search(fen: string, moves: string[], depth: number, nodes: number): SearchOutcome;
  scoreRootMoves(fen: string, moves: string[], maxDepth: number, margin: number, nodes: number): RootScoresOutcome;
}

export const wasmSearch: SearchBackend = {
  name: "wasm",
  search(fen, moves, depth, nodes) {
    loadWasm();
    return JSON.parse(searchWasm(fen, moves, depth, nodes)) as SearchOutcome;
  },
  scoreRootMoves(fen, moves, maxDepth, margin, nodes) {
    loadWasm();
    return JSON.parse(scoreRootMovesWasm(fen, moves, maxDepth, margin, nodes)) as RootScoresOutcome;
  },
};

/** The B1c workload: positions, depths and caps. */
export const B1C = {
  positions: 500,
  depths: [1, 2, 3, 4, 5, 6],
  /** Node cap of every search (about 10 % of the positions reach it by depth 6). */
  nodes: 60_000,
  /** scoreRootMoves (the human model's search) on every 5th of those positions. */
  rootEvery: 5,
  rootMaxDepth: 4,
  rootNodes: 20_000,
  /** An integer margin and a fractional one (human.ts: max(150, noise * 3)). */
  rootMargins: [150, 287.5],
};

/** 500 FX-POS positions spread evenly over the file (index floor(i * n / 500)). */
export const b1cPositions = (): FxPosition[] => {
  const all = fxPositions();
  return Array.from({ length: B1C.positions }, (_, i) => all[Math.floor((i * all.length) / B1C.positions)]);
};

/** Field names of one search entry in the b1c report. */
export const B1C_SEARCH_FIELDS = ["bestMove", "depthReached", "score", "mate", "nodes", "pv", "iterations (depth:score:mate:nodes:pv)"];

const iterationText = (it: SearchIteration): string => [it.depth, it.score, it.mate ?? "-", it.nodes, it.pv.join(" ")].join(":");

/**
 * Every position at every depth of B1C.depths, each search on a fresh table
 * with the node cap: best move, depth reached, score, mate, nodes, PV and
 * every iteration. Then scoreRootMoves on a subset with both margins.
 */
export const b1cReport = (backend: SearchBackend) => {
  const picked = b1cPositions();
  let capped = 0;
  const positions = picked.map((p) => {
    const moves = p.moves ?? [];
    const searches = B1C.depths.map((depth) => {
      const r = backend.search(p.fen, moves, depth, B1C.nodes);
      if (r.depth < depth && r.nodes >= B1C.nodes) capped++;
      return [r.bestMove, r.depth, r.score, r.mate, r.nodes, r.pv.join(" "), r.iterations.map(iterationText).join("|")];
    });
    return { src: p.src, fen: p.fen, moves: moves.join(" "), searches };
  });
  const roots = picked
    .filter((_, i) => i % B1C.rootEvery === 0)
    .flatMap((p) =>
      B1C.rootMargins.map((margin) => {
        const r = backend.scoreRootMoves(p.fen, p.moves ?? [], B1C.rootMaxDepth, margin, B1C.rootNodes);
        return { src: p.src, margin, depth: r.depth, nodes: r.nodes, scores: r.scores.map((s) => `${s.move}=${s.score}`).join(" ") };
      })
    );
  return {
    workload: B1C,
    searchFields: B1C_SEARCH_FIELDS,
    count: { positions: positions.length, searches: positions.length * B1C.depths.length, cappedSearches: capped, rootSearches: roots.length },
    positions,
    roots,
  };
};

// ---- B1d ----------------------------------------------------------------------

/** getDaroMove below full strength, and the engine's Gaussian samples. */
export interface HumanBackend {
  name: "wasm";
  move(fen: string, moves: string[], elo: number, seed: number): DaroMoveResult;
  gaussians(seed: number, count: number): number[];
}

export const wasmHuman: HumanBackend = {
  name: "wasm",
  move(fen, moves, elo, seed) {
    loadWasm();
    return getDaroMoveWasm({ fen, moves, elo, seed });
  },
  gaussians(seed, count) {
    loadWasm();
    return Array.from(gaussiansWasm(seed, count));
  },
};

/** The B1d workload: the 500 positions of B1c, the levels and the seeds. */
export const B1D = {
  levels: [400, 600, 800, 1000, 1200, 1400, 1600, 1800, 2000],
  seeds: [1, 2, 3, 4, 5],
  /** Gaussian samples compared bit for bit, per seed. */
  gaussianSeeds: [1, 2, 3, 4, 5],
  gaussianCount: 400,
};

/** One getDaroMove answer as "move eval depth nodes" (eval "cp:x" or "mate:n"). */
export const humanCaseText = (r: DaroMoveResult): string => {
  const e = r.evaluation.mate !== undefined ? `mate:${r.evaluation.mate}` : `cp:${r.evaluation.cp}`;
  return [r.move ?? "-", e, r.depth, r.nodes].join(" ");
};

/**
 * Every level of B1D on every B1c position with every seed (getDaroMove with
 * the default time cap: a node-limited search never reaches it), plus
 * Gaussian samples of rng.ts. Per level, one entry per position with the
 * answers of the seeds in order.
 */
export const b1dReport = (backend: HumanBackend) => {
  const picked = b1cPositions();
  const levels = B1D.levels.map((elo) => ({
    elo,
    positions: picked.map((p) => ({
      src: p.src,
      answers: B1D.seeds.map((seed) => humanCaseText(backend.move(p.fen, p.moves ?? [], elo, seed))),
    })),
  }));
  return {
    workload: B1D,
    caseFields: ["move", "evaluation (White's view)", "depth", "nodes"],
    count: { positions: picked.length, cases: picked.length * B1D.levels.length * B1D.seeds.length },
    gaussians: B1D.gaussianSeeds.map((seed) => ({ seed, samples: backend.gaussians(seed, B1D.gaussianCount) })),
    levels,
  };
};

export type B1dReport = ReturnType<typeof b1dReport>;

// The reference sampler of the frozen golden: the Gaussian (Box-Muller with
// V8's Math.log and Math.cos) and the FNV-1a seed mix of the removed rng.ts,
// so a differing move can still be explained against the TS stream.
const gaussian = (rng: Rng): number => {
  let u = 0;
  while (u === 0) u = rng();
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

const hashString = (text: string, seed: number): number => {
  let h = seed >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
};

/** One candidate of the human model in a WASM trace, with the TS noise. */
export interface NoiseComparison {
  move: string;
  score: number;
  judged: number;
  value: number;
  gaussianDraw: number;
  wasmNoise: number;
  tsNoise: number;
  sameBits: boolean;
}

/**
 * What explains a move that differs: the WASM trace of the request (every
 * candidate's search score, judged score, Gaussian sample and final value)
 * next to the TS sample drawn from the same point of the seeded stream
 * (hashString(fen, seed), the same integer stream in both engines).
 */
export const explainHumanMismatch = (fen: string, moves: string[], elo: number, seed: number) => {
  loadWasm();
  const trace = JSON.parse(humanTraceWasm(JSON.stringify({ fen, moves, elo, seed }))) as {
    result: DaroMoveResult;
    candidates: { move: string; score: number; judged: number; gaussian: number; gaussianDraw: number; value: number }[];
  };
  const pos = new DaroBoard(fen);
  for (const m of moves) pos.playUci(m);
  const streamSeed = hashString(pos.fen(), seed >>> 0);
  pos.free();
  const candidates: NoiseComparison[] = trace.candidates.map((c) => {
    const rng = createRng(streamSeed);
    for (let i = 0; i < c.gaussianDraw; i++) rng();
    const tsNoise = gaussian(rng);
    return {
      move: c.move,
      score: c.score,
      judged: c.judged,
      value: c.value,
      gaussianDraw: c.gaussianDraw,
      wasmNoise: c.gaussian,
      tsNoise,
      sameBits: Object.is(tsNoise, c.gaussian),
    };
  });
  return {
    wasmMove: trace.result.move,
    floatDifference: candidates.some((c) => !c.sameBits),
    candidates,
  };
};
