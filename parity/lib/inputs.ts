// Synthetic inputs of the goldens, shared by the old adapters and the new
// ones. The old adapters are dirty side (they import derived modules) and are
// not in a clean copy, so every input they feed the code that is not a
// fixture file lives here, written only on chess.js and plain data. A new
// adapter takes the same inputs from here and must produce the golden's
// output from them.
import { Chess } from "chess.js";
import { mulberry32 } from "./common";

// ---- shapes (the stored formats of src/types/eval.ts, written as data) -----

export interface InLine {
  pv: string[];
  cp?: number;
  mate?: number;
  depth: number;
  multiPv: number;
}
export interface InPosition {
  bestMove?: string;
  lines: InLine[];
}

// ---- a05 review maths -------------------------------------------------------

/** Centipawn values for the win-percentage table. */
export const A05_WIN_CP = [-5000, -1500, -1000, -999, -500, -200, -100, -50, -1, 0, 1, 50, 100, 200, 500, 999, 1000, 1500, 5000];
export const A05_WIN_MATE = [-3, -1, 1, 2, 7];
/** First line decides a position's win percentage. */
export const A05_FIRST_LINE: InPosition = {
  lines: [
    { pv: [], cp: 120, depth: 1, multiPv: 1 },
    { pv: [], cp: -300, depth: 1, multiPv: 2 },
  ],
};

/** Seeded centipawn walks (some mates near the end), one per length. */
export const A05_WALK_LENGTHS = [1, 2, 3, 4, 5, 9, 12, 25, 41, 80];
export const a05Walk = (n: number): InPosition[] => {
  const rnd = mulberry32(100 + n);
  let cp = 20;
  return Array.from({ length: n }, (_, i) => {
    cp += Math.round((rnd() - 0.5) * 220);
    const mate = i > n - 3 && rnd() < 0.3 ? (rnd() < 0.5 ? 2 : -2) : undefined;
    return {
      lines: [
        mate !== undefined
          ? { pv: ["e2e4"], mate, depth: 12, multiPv: 1 }
          : { pv: ["e2e4"], cp, depth: 12, multiPv: 1 },
      ],
    };
  });
};
/** Players' ratings given with every walk (and once with none). */
export const A05_WALK_RATINGS = { white: 1600, black: 1400 };
/** Ratings given with every FX-GAMES game: none, both, white only, black only. */
export const A05_GAME_RATINGS: Record<string, [number | undefined, number | undefined]> = {
  noRatings: [undefined, undefined],
  both: [1500, 1200],
  whiteOnly: [1800, undefined],
  blackOnly: [undefined, 900],
};

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const AFTER_E4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

/** Raw engine output parsed for one position: the lines and the FEN. */
export const A05_RAW: Record<string, { fen: string; lines: string[] }> = {
  whiteTwoDepths: {
    fen: START,
    lines: [
      "info depth 10 seldepth 12 multipv 1 score cp 25 nodes 100 pv e2e4 e7e5",
      "info depth 12 seldepth 14 multipv 1 score cp 31 nodes 200 pv d2d4 d7d5",
      "info depth 11 seldepth 14 multipv 1 score cp 99 nodes 300 pv c2c4",
      "info depth 12 multipv 2 score cp 20 pv g1f3 g8f6",
      "info depth 12 multipv 3 score mate 3 pv d1h5 g7g6 h5f7",
      "bestmove d2d4 ponder d7d5",
    ],
  },
  blackNegated: {
    fen: AFTER_E4,
    lines: [
      "info depth 12 multipv 1 score cp 40 pv e7e5 g1f3",
      "info depth 12 multipv 2 score cp 0 pv c7c5",
      "info depth 12 multipv 3 score mate -2 pv d8h4",
      "bestmove e7e5",
    ],
  },
  castlingNotation: {
    fen: "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1",
    lines: ["info depth 9 multipv 1 score cp 10 pv e1h1 e8a8 e1g1", "bestmove e1h1"],
  },
  ignoredLines: {
    fen: START,
    lines: [
      "info string NNUE evaluation using nn-9067e33176e8.nnue",
      "info depth 5 score cp 10",
      "info depth 5 multipv 1 score cp 10",
      "info multipv 1 score cp 10 pv e2e4",
      "bestmove",
    ],
  },
  empty: { fen: START, lines: [] },
  // Added in the A0 review: a shallower line after a deeper one of the same
  // multipv is ignored, an equal depth replaces it; upperbound/lowerbound
  // scores; a black mate and cp 0 with black to move; a bestmove "(none)".
  equalDepthReplaces: {
    fen: START,
    lines: [
      "info depth 12 multipv 1 score cp 30 pv e2e4",
      "info depth 12 multipv 1 score cp 18 pv d2d4",
      "info depth 11 multipv 1 score cp 90 pv g1f3",
      "bestmove d2d4",
    ],
  },
  bounds: {
    fen: START,
    lines: [
      "info depth 13 seldepth 18 multipv 1 score cp 41 lowerbound nodes 10 pv e2e4",
      "info depth 13 seldepth 18 multipv 2 score cp 12 upperbound nodes 10 pv d2d4",
      "bestmove e2e4",
    ],
  },
  blackZeroAndMates: {
    fen: AFTER_E4,
    lines: [
      "info depth 14 multipv 1 score mate 4 pv d8h4 g2g3",
      "info depth 14 multipv 2 score cp 0 pv e7e5",
      "info depth 14 multipv 3 score mate -1 pv f7f6",
      "bestmove d8h4",
    ],
  },
  noneBestMove: {
    fen: "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1",
    lines: ["info depth 0 score cp 0", "bestmove (none)"],
  },
};

/** Line pairs for the sort rule: [a, b] as [cp, mate]. */
export const A05_SORT_CASES: [[number | null, number | null], [number | null, number | null]][] = [
  [[10, null], [20, null]], [[20, null], [10, null]], [[null, 2], [null, 5]],
  [[null, -2], [null, 3]], [[null, 3], [null, -2]], [[null, 3], [5, null]],
  [[5, null], [null, -3]], [[null, -3], [5, null]], [[5, null], [null, 3]],
  // Added: equal cps, equal mates, both negative mates, cp 0.
  [[7, null], [7, null]], [[null, -4], [null, -1]], [[null, 1], [null, 1]], [[0, null], [-1, null]],
];

/** [line, property] for the UCI property reader. */
export const A05_PROPS: [string, string][] = [
  ["info depth 12 score cp 31", "depth"], ["info depth 12 score cp 31", "cp"],
  ["info depth 12 score cp 31", "mate"], ["bestmove e2e4 ponder e7e5", "bestmove"],
  ["bestmove e2e4 ponder e7e5", "ponder"], ["bestmove", "bestmove"], ["", "depth"],
  ["info depth 12 multipv 2 score cp -15 pv e2e4", "multipv"], ["info depth 12 score cp", "cp"],
];

const line = (pv: string[], cp?: number, mate?: number, multiPv = 1): InLine => ({ pv, cp, mate, depth: 14, multiPv });

export interface ClassificationCase {
  /** FEN before the first move, the UCI moves, and one evaluation per position. */
  startFen: string;
  uci: string[];
  fens: string[];
  positions: InPosition[];
}

const replay = (startFen: string, uci: string[]): string[] => {
  const chess = new Chess(startFen);
  const fens = [chess.fen()];
  for (const m of uci) {
    chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
    fens.push(chess.fen());
  }
  return fens;
};

const QUIET_W = "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1";
const QUIET_B = "4k3/4p3/8/8/8/8/8/4K3 b - - 0 1";

/**
 * One White move (e2e4) in a quiet position: before cp0 with an alternative
 * line, after cp1. `alt` is the alternative's [cp, mate]; `best` the engine's
 * best move before the move.
 */
const whiteMove = (cp0: number, cp1: number, alt: [number | null, number | null] | null, best = "e2e3"): ClassificationCase => {
  const uci = ["e2e4"];
  const lines = [line(["e2e4"], cp0)];
  if (alt) lines.push(line(["e2e3"], alt[0] ?? undefined, alt[1] ?? undefined, 2));
  return {
    startFen: QUIET_W,
    uci,
    fens: replay(QUIET_W, uci),
    positions: [{ bestMove: best, lines }, { bestMove: "e8d7", lines: [line(["e8d7"], cp1), line(["e8f7"], cp1 - 5, undefined, 2)] }],
  };
};
/** The same for a Black move (e7e5); cps are from White's side as stored. */
const blackMove = (cp0: number, cp1: number, alt: [number | null, number | null] | null, best = "e7e6"): ClassificationCase => {
  const uci = ["e7e5"];
  const lines = [line(["e7e5"], cp0)];
  if (alt) lines.push(line(["e7e6"], alt[0] ?? undefined, alt[1] ?? undefined, 2));
  return {
    startFen: QUIET_B,
    uci,
    fens: replay(QUIET_B, uci),
    positions: [{ bestMove: best, lines }, { bestMove: "e1d2", lines: [line(["e1d2"], cp1), line(["e1f2"], cp1 + 5, undefined, 2)] }],
  };
};

/**
 * Hand-made cases for the move classification, one branch each. The cps next
 * to the thresholds are the integers on each side of a win-percentage loss of
 * 2, 5, 10 and 20 from an even position.
 */
export const a05ClassificationCases = (): Record<string, ClassificationCase> => {
  const sacStart = "4k3/8/8/3p4/8/8/8/4K2Q w - - 0 1";
  const sac = (cp: number, alt: [number | null, number | null]): ClassificationCase => {
    const uci = ["h1e4"];
    return {
      startFen: sacStart,
      uci,
      fens: replay(sacStart, uci),
      positions: [
        { bestMove: "h1h5", lines: [line(["h1e4"], cp), line(["h1h5"], alt[0] ?? undefined, alt[1] ?? undefined, 2)] },
        { bestMove: "d5e4", lines: [line(["d5e4", "e1e2"], cp), line(["e8d7"], cp - 50, undefined, 2)] },
      ],
    };
  };
  const recapStart = "4k3/8/8/3p4/4N3/8/4Q3/4K3 b - - 0 1";
  const recapUci = ["d5e4", "e2e4"];
  const recapture: ClassificationCase = {
    startFen: recapStart,
    uci: recapUci,
    fens: replay(recapStart, recapUci),
    positions: [
      { bestMove: "d5e4", lines: [line(["d5e4"], 300), line(["e8d7"], 350, undefined, 2)] },
      { bestMove: "e1d2", lines: [line(["e2e4"], 0), line(["e1d2"], -400, undefined, 2)] },
      { bestMove: "e8d7", lines: [line(["e8d7"], 0), line(["e8f7"], -10, undefined, 2)] },
    ],
  };
  const cases: Record<string, ClassificationCase> = {
    forcedOneLine: whiteMove(0, 0, null),
    bestMovePlayed: whiteMove(50, 40, [45, null], "e2e4"),
    perfectExactlyEven: whiteMove(0, 0, [-400, null]),
    perfectAltCpFloor: whiteMove(0, 0, [-1000, null]),
    altMatedIsFalsy: whiteMove(0, 0, [null, -3]),
    altMatedIsFalsyBest: whiteMove(0, 0, [null, -3], "e2e4"),
    changedOutcome: whiteMove(-100, 100, [-150, null]),
    losingNotPerfect: whiteMove(-300, -300, [-800, null]),
    altCompletelyWinning: whiteMove(900, 900, [1000, null]),
    blackPerfect: blackMove(0, 0, [400, null]),
    blackAltMateForWhite: blackMove(0, 0, [null, 2]),
    blackAltMateForBlack: blackMove(0, 0, [null, -2]),
    blackBlunder: blackMove(0, 300, [10, null]),
    splendidSacrifice: sac(200, [100, null]),
    splendidAltMatedIsFalsy: sac(200, [null, -4]),
    splendidButLosing: sac(-200, [-300, null]),
    recaptureNotPerfect: recapture,
  };
  for (const [lo, hi] of [[-22, -21], [-55, -54], [-111, -110], [-231, -230]]) {
    cases[`band${lo}`] = whiteMove(0, lo, [5, null]);
    cases[`band${hi}`] = whiteMove(0, hi, [5, null]);
    cases[`blackBand${-lo}`] = blackMove(0, -lo, [-5, null]);
    cases[`blackBand${-hi}`] = blackMove(0, -hi, [-5, null]);
  }
  return cases;
};

// ---- a03 small utilities ----------------------------------------------------

export const A03_CEILS: [number, number, number][] = [
  [5, 0, 10], [-5, 0, 10], [15, 0, 10], [0, 0, 10], [10, 0, 10], [-1000, -1000, 1000], [1e9, -1, 1], [Number.NaN, 0, 1], [0.5, 1, 1],
];
/** Arrays for the means and the standard deviation (seeded). */
export const a03Arrays = (): number[][] => {
  const rnd = mulberry32(33);
  return [
    [1], [2, 2], [1, 2, 3, 4], [10, 20, 30], [0.5, 0.25, 4], [100, 1], [3, 3, 3, 3, 3],
    ...Array.from({ length: 12 }, (_, i) => Array.from({ length: 2 + i * 3 }, () => Math.round(rnd() * 10000) / 100)),
  ];
};
/** Weights given with array a for the weighted mean. */
export const a03Weights = (a: number[]): number[] => a.map((_, i) => (i % 3) + 0.5 + i / 10);

// ---- a06 engine wrapper -----------------------------------------------------

export const A06_START = START;
export const A06_AFTER_E4 = AFTER_E4;
/** White is mated (fool's mate): the engine answers "bestmove (none)". */
export const A06_MATED = "rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3";
/** Review parameters for the six FX-GAMES games (pipeline.ts SELECTED_REVIEW_GAMES). */
export const A06_REVIEW = { depth: 14, multiPv: 3, playersRatings: { white: 1500, black: 1350 }, workers: [1, 4], clock: "2026-12-16T09:00:00.000Z" };
/** Engine output for the next-move calls: one line and the move, by side to move. */
export const a06NextMoveReplay = (fen: string): string[] => {
  const m = fen.includes(" b ") ? "e7e5" : "e2e4";
  return [`info depth 8 multipv 1 score cp 15 pv ${m}`, `bestmove ${m}`];
};
/** Engine output for the interplay cases (none for the mated position). */
export const a06InterplayReplay = (fen: string): string[] | undefined =>
  fen === A06_MATED
    ? undefined
    : fen.includes(" b ")
      ? ["info depth 9 multipv 1 score cp -20 pv e7e5", "info depth 9 multipv 2 score cp -35 pv c7c5", "bestmove e7e5"]
      : ["info depth 9 multipv 1 score cp 25 pv e2e4", "info depth 9 multipv 2 score cp 20 pv d2d4", "bestmove e2e4"];
/** Devices for the recommended number of workers. */
export const A06_DEVICES: { hardwareConcurrency?: number; deviceMemory?: number; userAgent: string }[] = [
  { hardwareConcurrency: 1, userAgent: "Mozilla/5.0 (X11; Linux x86_64)" },
  { hardwareConcurrency: 4, userAgent: "Mozilla/5.0 (X11; Linux x86_64)" },
  { hardwareConcurrency: 8, userAgent: "Mozilla/5.0 (X11; Linux x86_64)" },
  { hardwareConcurrency: 16, deviceMemory: 8, userAgent: "Mozilla/5.0 (X11; Linux x86_64)" },
  { hardwareConcurrency: 32, deviceMemory: 16, userAgent: "Mozilla/5.0 (X11; Linux x86_64)" },
  { hardwareConcurrency: 16, deviceMemory: 2, userAgent: "Mozilla/5.0 (X11; Linux x86_64)" },
  { hardwareConcurrency: 16, deviceMemory: 4, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)" },
  { hardwareConcurrency: 16, deviceMemory: 8, userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8)" },
  { hardwareConcurrency: 6, userAgent: "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)" },
  // Added: fractional memory, Opera Mini, iPod.
  { hardwareConcurrency: 12, deviceMemory: 0.5, userAgent: "Mozilla/5.0 (X11; Linux x86_64)" },
  { hardwareConcurrency: 12, deviceMemory: 6, userAgent: "Opera/9.80 (J2ME/MIDP; Opera Mini/9.80)" },
  { hardwareConcurrency: 12, userAgent: "Mozilla/5.0 (iPod touch; CPU iPhone OS 12_0 like Mac OS X)" },
];
