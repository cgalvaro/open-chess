// A plain 64-square board for attack questions chess.js does not answer:
// who attacks a square with x-rays, and what a series of captures on one
// square nets. Pins are ignored, so every claim built on this is confirmed
// against the engine's line before it is told (see reason.ts).

export type Side = "w" | "b";
export type PieceType = "p" | "n" | "b" | "r" | "q" | "k";

export interface GridPiece {
  color: Side;
  type: PieceType;
}

/** Index = file + 8 * rank, a1 = 0. */
export type Grid = (GridPiece | null)[];

export const PIECE_VALUE: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

const FILES = "abcdefgh";

export const otherSide = (side: Side): Side => (side === "w" ? "b" : "w");

export const squareIndex = (name: string): number =>
  FILES.indexOf(name[0]) + 8 * (Number(name[1]) - 1);

export const squareName = (index: number): string =>
  `${FILES[index % 8]}${Math.floor(index / 8) + 1}`;

export const gridFromFen = (fen: string): Grid => {
  const grid: Grid = new Array<GridPiece | null>(64).fill(null);
  const rows = (fen.split(" ")[0] ?? "").split("/");
  rows.slice(0, 8).forEach((row, i) => {
    let file = 0;
    for (const ch of row) {
      if (ch >= "1" && ch <= "8") {
        file += Number(ch);
        continue;
      }
      const lower = ch.toLowerCase();
      if (file < 8 && "pnbrqk".includes(lower)) {
        grid[file + 8 * (7 - i)] = {
          color: ch === lower ? "b" : "w",
          type: lower as PieceType,
        };
      }
      file++;
    }
  });
  return grid;
};

type Step = readonly [file: number, rank: number];

const KNIGHT: readonly Step[] = [
  [1, 2],
  [2, 1],
  [2, -1],
  [1, -2],
  [-1, -2],
  [-2, -1],
  [-2, 1],
  [-1, 2],
];
const STRAIGHT: readonly Step[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const DIAGONAL: readonly Step[] = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
const ALL_WAYS: readonly Step[] = [...STRAIGHT, ...DIAGONAL];

const stepFrom = (index: number, [df, dr]: Step): number => {
  const file = (index % 8) + df;
  const rank = Math.floor(index / 8) + dr;
  return file < 0 || file > 7 || rank < 0 || rank > 7 ? -1 : file + 8 * rank;
};

/** The directions a sliding piece moves in; empty for the others. */
export const slidingWays = (type: PieceType): readonly Step[] =>
  type === "b"
    ? DIAGONAL
    : type === "r"
      ? STRAIGHT
      : type === "q"
        ? ALL_WAYS
        : [];

/** The occupied squares met along a direction, nearest first. */
export const piecesAlong = (
  grid: Grid,
  from: number,
  way: Step,
  limit = 2
): number[] => {
  const found: number[] = [];
  for (
    let at = stepFrom(from, way);
    at >= 0 && found.length < limit;
    at = stepFrom(at, way)
  ) {
    if (grid[at]) found.push(at);
  }
  return found;
};

/** The squares a piece attacks, occupied by either side or empty. */
export const attacksFrom = (grid: Grid, from: number): number[] => {
  const piece = grid[from];
  if (!piece) return [];
  if (piece.type === "p") {
    const up = piece.color === "w" ? 1 : -1;
    return [stepFrom(from, [-1, up]), stepFrom(from, [1, up])].filter(
      (i) => i >= 0
    );
  }
  if (piece.type === "n" || piece.type === "k") {
    const ways = piece.type === "n" ? KNIGHT : ALL_WAYS;
    return ways.map((w) => stepFrom(from, w)).filter((i) => i >= 0);
  }
  const out: number[] = [];
  for (const way of slidingWays(piece.type)) {
    for (let at = stepFrom(from, way); at >= 0; at = stepFrom(at, way)) {
      out.push(at);
      if (grid[at]) break;
    }
  }
  return out;
};

export const attackersOf = (grid: Grid, target: number, by: Side): number[] => {
  const out: number[] = [];
  grid.forEach((piece, from) => {
    if (piece?.color === by && attacksFrom(grid, from).includes(target)) {
      out.push(from);
    }
  });
  return out;
};

const afterCapture = (grid: Grid, from: number, to: number): Grid => {
  const next = grid.slice();
  next[to] = next[from];
  next[from] = null;
  return next;
};

/**
 * What `side` nets, in points, by starting captures on a square with its
 * least valuable attacker first. Either side may stop when it pays. 0 when
 * there is nothing to win.
 */
export const exchangeGain = (
  grid: Grid,
  target: number,
  side: Side
): number => {
  const victim = grid[target];
  if (!victim || victim.color === side) return 0;
  const from = attackersOf(grid, target, side).sort(
    (a, b) => PIECE_VALUE[grid[a]!.type] - PIECE_VALUE[grid[b]!.type]
  )[0];
  if (from === undefined) return 0;
  return Math.max(0, captureGain(grid, from, target));
};

/** The net of one given capture, the other side answering as well as it can. */
export const captureGain = (grid: Grid, from: number, to: number): number => {
  const mover = grid[from];
  const victim = grid[to];
  if (!mover || !victim) return 0;
  const enemy = otherSide(mover.color);
  const next = afterCapture(grid, from, to);
  // A king cannot take a defended piece.
  if (mover.type === "k" && attackersOf(next, to, enemy).length > 0) return 0;
  return PIECE_VALUE[victim.type] - exchangeGain(next, to, enemy);
};

/** Material of a side in points, kings left out. */
export const materialOf = (grid: Grid, side: Side): number =>
  grid.reduce(
    (sum, p) =>
      p && p.color === side && p.type !== "k" ? sum + PIECE_VALUE[p.type] : sum,
    0
  );
