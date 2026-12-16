// Maia-2 input and output encoding.
//
// Written from the MIT-licensed CSSLab/maia2 Python code (maia2/utils.py:
// board_to_tensor, create_elo_dict, map_to_category, get_all_possible_moves,
// mirror_move; maia2/inference.py: preprocessing and the masked softmax) and
// docs/MAIA.md. Checked against that Python code run on the same ONNX file
// (docs/MAIA.md, "Test results").
//
// The network always sees White to move: with Black to move the position is
// mirrored (ranks reversed, colours swapped) and the predicted moves are
// mirrored back.

import { Chess } from "chess.js";

/** One legal move and its probability. */
export interface MovePolicy {
  uci: string;
  p: number;
}

export const MAIA2_PLANES = 18;
/** Floats per position in the `boards` input: 18 planes of 8 x 8. */
export const MAIA2_INPUT_SIZE = MAIA2_PLANES * 64;
/** Entries per position in the `logits_maia` output. */
export const MAIA2_MOVE_COUNT = 1880;
/** Number of Elo buckets the model knows. */
export const MAIA2_ELO_BUCKETS = 11;

/**
 * Elo bucket of a rating: 0 below 1100, then one bucket per 100 points
 * (1 for 1100 to 1199 ... 9 for 1900 to 1999), 10 from 2000 up.
 */
export const eloBucket = (elo: number): number => {
  if (!(elo >= 1100)) return 0;
  if (elo >= 2000) return MAIA2_ELO_BUCKETS - 1;
  return 1 + Math.floor((elo - 1100) / 100);
};

const FILES = "abcdefgh";
const squareName = (sq: number): string =>
  FILES[sq & 7] + String((sq >> 3) + 1);

/** e2 <-> e7: same file, rank r becomes 9 - r. */
export const mirrorSquare = (square: string): string =>
  square[0] + String(9 - Number(square[1]));

/** Mirrors both squares of a UCI move and keeps the promotion letter. */
export const mirrorMove = (uci: string): string =>
  mirrorSquare(uci.slice(0, 2)) + mirrorSquare(uci.slice(2, 4)) + uci.slice(4);

const swapCase = (text: string): string =>
  text.replace(/[a-zA-Z]/g, (c) =>
    c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()
  );

/**
 * The colour-flipped position: ranks reversed, piece colours swapped, side
 * to move swapped, castling rights swapped and written in KQkq order, en
 * passant square mirrored. Move counters are kept.
 */
export const mirrorFen = (fen: string): string => {
  const [board, turn = "w", castling = "-", ep = "-", half = "0", full = "1"] =
    fen.trim().split(/\s+/);
  const ranks = board.split("/").reverse().map(swapCase).join("/");
  const swapped = castling === "-" ? "" : swapCase(castling);
  const rights = ["K", "Q", "k", "q"].filter((r) => swapped.includes(r));
  return [
    ranks,
    turn === "w" ? "b" : "w",
    rights.length ? rights.join("") : "-",
    ep === "-" ? "-" : mirrorSquare(ep),
    half,
    full,
  ].join(" ");
};

// Move vocabulary. For every square (a1, b1, ... h8) the moves of a lone
// queen on an empty board, then those of a lone knight, each listed from the
// highest target square down (the order python-chess yields them in); then
// the white promotions from rank 7: per file, the push, the capture towards
// the a-file, the capture towards the h-file, each with q, r, b, n.

const QUEEN_STEPS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
const KNIGHT_STEPS: readonly [number, number][] = [
  [1, 2],
  [2, 1],
  [2, -1],
  [1, -2],
  [-1, -2],
  [-2, -1],
  [-2, 1],
  [-1, 2],
];

const targets = (
  from: number,
  steps: readonly [number, number][],
  slide: boolean
): number[] => {
  const out: number[] = [];
  const file = from & 7;
  const rank = from >> 3;
  for (const [df, dr] of steps) {
    let f = file + df;
    let r = rank + dr;
    while (f >= 0 && f < 8 && r >= 0 && r < 8) {
      out.push(r * 8 + f);
      if (!slide) break;
      f += df;
      r += dr;
    }
  }
  return out.sort((a, b) => b - a);
};

const PROMOTION_PIECES = ["q", "r", "b", "n"];

const buildVocabulary = (): string[] => {
  const moves: string[] = [];
  for (let from = 0; from < 64; from++) {
    const name = squareName(from);
    for (const to of targets(from, QUEEN_STEPS, true))
      moves.push(name + squareName(to));
    for (const to of targets(from, KNIGHT_STEPS, false))
      moves.push(name + squareName(to));
  }
  for (let file = 0; file < 8; file++) {
    const destinations = [file];
    if (file > 0) destinations.push(file - 1);
    if (file < 7) destinations.push(file + 1);
    for (const to of destinations) {
      for (const piece of PROMOTION_PIECES)
        moves.push(`${FILES[file]}7${FILES[to]}8${piece}`);
    }
  }
  return moves;
};

let vocabulary: readonly string[] | undefined;
let vocabularyIndex: ReadonlyMap<string, number> | undefined;

/** The 1880 UCI moves of the policy output, in output order. */
export const maia2Moves = (): readonly string[] => {
  vocabulary ??= Object.freeze(buildVocabulary());
  return vocabulary;
};

/** Index of a (White to move) UCI move in the policy output, or undefined. */
export const maia2MoveIndex = (uci: string): number | undefined => {
  vocabularyIndex ??= new Map(maia2Moves().map((m, i) => [m, i]));
  return vocabularyIndex.get(uci);
};

const PIECE_PLANES = "PNBRQKpnbrqk";

/** Castling right letter -> king and rook that must still stand at home. */
const CASTLING_HOME: Record<string, [string, number, number]> = {
  K: ["K", 4, 7],
  Q: ["K", 4, 0],
  k: ["k", 60, 63],
  q: ["k", 60, 56],
};

/**
 * The 18 input planes of a position, flattened as plane * 64 + rank * 8 +
 * file (a1 = 0, h8 = 63):
 * - 0 to 5: white pawn, knight, bishop, rook, queen, king
 * - 6 to 11: the black pieces in the same order
 * - 12: all ones when White is to move
 * - 13 to 16: all ones for each castling right: White king side, White
 *   queen side, Black king side, Black queen side. A right only counts when
 *   the king and that rook still stand on their start squares.
 * - 17: a single one on the en passant target square, as written in the FEN
 */
export const boardPlanes = (fen: string): Float32Array => {
  const [board, turn = "w", castling = "-", ep = "-"] = fen.trim().split(/\s+/);
  const planes = new Float32Array(MAIA2_INPUT_SIZE);
  const squares: string[] = new Array(64).fill("");
  board.split("/").forEach((row, i) => {
    const rank = 7 - i;
    let file = 0;
    for (const ch of row) {
      if (ch >= "1" && ch <= "8") {
        file += Number(ch);
        continue;
      }
      const plane = PIECE_PLANES.indexOf(ch);
      if (plane >= 0 && file < 8 && rank >= 0) {
        planes[plane * 64 + rank * 8 + file] = 1;
        squares[rank * 8 + file] = ch;
      }
      file++;
    }
  });
  if (turn === "w") planes.fill(1, 12 * 64, 13 * 64);
  ["K", "Q", "k", "q"].forEach((right, i) => {
    if (!castling.includes(right)) return;
    const [king, kingSq, rookSq] = CASTLING_HOME[right];
    const rook = king === "K" ? "R" : "r";
    if (squares[kingSq] !== king || squares[rookSq] !== rook) return;
    planes.fill(1, (13 + i) * 64, (14 + i) * 64);
  });
  if (/^[a-h][1-8]$/.test(ep)) {
    const sq = (Number(ep[1]) - 1) * 8 + FILES.indexOf(ep[0]);
    planes[17 * 64 + sq] = 1;
  }
  return planes;
};

export interface Maia2Input {
  /** The 18 planes of the position as the model sees it (White to move). */
  planes: Float32Array;
  /**
   * Legal moves: `uci` in the real position, `index` in the policy output
   * (of the mirrored move when Black is to move).
   */
  legal: { uci: string; index: number }[];
  /** True when Black is to move and the board was mirrored. */
  mirrored: boolean;
}

/** Encodes a position. `legal` is empty when the game is over. */
export const encodeMaia2 = (fen: string): Maia2Input => {
  const mirrored = fen.trim().split(/\s+/)[1] === "b";
  const seen = mirrored ? mirrorFen(fen) : fen;
  const legal: Maia2Input["legal"] = [];
  for (const m of new Chess(fen).moves({ verbose: true })) {
    const uci = m.from + m.to + (m.promotion ?? "");
    const index = maia2MoveIndex(mirrored ? mirrorMove(uci) : uci);
    if (index === undefined)
      throw new Error(`Move outside Maia-2 vocabulary: ${uci}`);
    legal.push({ uci, index });
  }
  return { planes: boardPlanes(seen), legal, mirrored };
};

/**
 * Softmax over the legal moves only (every other logit is ignored), highest
 * probability first. `offset` selects the position in a batched output.
 */
export const maskedPolicy = (
  input: Maia2Input,
  logits: ArrayLike<number>,
  offset = 0
): MovePolicy[] => {
  if (input.legal.length === 0) return [];
  let max = -Infinity;
  for (const m of input.legal) max = Math.max(max, logits[offset + m.index]);
  const weights = input.legal.map((m) =>
    Math.exp(logits[offset + m.index] - max)
  );
  const total = weights.reduce((a, b) => a + b, 0);
  return input.legal
    .map((m, i) => ({ uci: m.uci, p: weights[i] / total }))
    .sort((a, b) => b.p - a.p || (a.uci < b.uci ? -1 : 1));
};

/**
 * Win probability for White from the value output, which scores the side
 * the model sees to move in roughly [-1, 1]: v / 2 + 0.5 clamped to [0, 1],
 * flipped when the board was mirrored.
 */
export const whiteWinProbability = (
  value: number,
  mirrored: boolean
): number => {
  const p = Math.min(1, Math.max(0, value / 2 + 0.5));
  return mirrored ? 1 - p : p;
};
