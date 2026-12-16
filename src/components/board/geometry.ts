import type { Square } from "react-chessboard/dist/chessboard/types";

const FILES = "abcdefgh";

export type Orientation = "white" | "black";

/** Square name to display column and row, 0..7 from the top-left corner. */
export const squareToXY = (
  square: string,
  orientation: Orientation
): [number, number] => {
  const c = FILES.indexOf(square[0]);
  const r = 8 - Number(square[1]);
  return orientation === "black" ? [7 - c, 7 - r] : [c, r];
};

/** Display column and row (0..7 from the top-left) back to a square name. */
export const xyToSquare = (
  x: number,
  y: number,
  orientation: Orientation
): Square => {
  const c = orientation === "black" ? 7 - x : x;
  const r = orientation === "black" ? 7 - y : y;
  return `${FILES[c]}${8 - r}` as Square;
};

/** Squares on the left edge carry rank numbers, the bottom edge file letters. */
export const coordinateLabels = (
  square: string,
  orientation: Orientation
): { rank?: string; file?: string } => {
  const [x, y] = squareToXY(square, orientation);
  return {
    rank: x === 0 ? square[1] : undefined,
    file: y === 7 ? square[0] : undefined,
  };
};

/** Light squares are those where file index plus rank is even (a1 is dark). */
export const isLightSquare = (square: string): boolean =>
  (FILES.indexOf(square[0]) + Number(square[1])) % 2 === 0;

/**
 * Position of a quality badge in px: centred on the top-right corner of the
 * square, then clamped so it never leaves the board (tokens: board.badge).
 */
export const badgePosition = (
  square: string,
  orientation: Orientation,
  boardSize: number,
  badgeSize: number
): { left: number; top: number } => {
  const sq = boardSize / 8;
  const [x, y] = squareToXY(square, orientation);
  const inset = 2;
  const left = (x + 1) * sq - badgeSize * 0.62;
  const top = y * sq - badgeSize * 0.38;
  const clamp = (v: number) =>
    Math.min(Math.max(v, inset), boardSize - badgeSize - inset);
  return { left: clamp(left), top: clamp(top) };
};

export interface ArrowGeometry {
  /** Shaft start and end, in square units (viewBox 0 0 8 8). */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Arrow head triangle points, "x,y x,y x,y". */
  head: string;
}

/** Straight arrow from the centre of one square to another, in square units. */
export const arrowGeometry = (
  from: string,
  to: string,
  orientation: Orientation,
  width = 0.17
): ArrowGeometry | null => {
  if (from === to) return null;
  const [fx, fy] = squareToXY(from, orientation);
  const [tx, ty] = squareToXY(to, orientation);
  const ax = fx + 0.5;
  const ay = fy + 0.5;
  const bx = tx + 0.5;
  const by = ty + 0.5;
  const len = Math.hypot(bx - ax, by - ay);
  const ux = (bx - ax) / len;
  const uy = (by - ay) / len;
  const headLength = Math.min(0.44, len * 0.45);
  const headHalfWidth = width * 2.2;
  // Tip stops a little short of the centre so the target piece stays visible.
  const tipX = bx - ux * 0.12;
  const tipY = by - uy * 0.12;
  const baseX = tipX - ux * headLength;
  const baseY = tipY - uy * headLength;
  const px = -uy;
  const py = ux;
  const round = (n: number) => Math.round(n * 1000) / 1000;
  return {
    x1: round(ax + ux * 0.18),
    y1: round(ay + uy * 0.18),
    x2: round(baseX + ux * 0.02),
    y2: round(baseY + uy * 0.02),
    head: [
      [tipX, tipY],
      [baseX + px * headHalfWidth, baseY + py * headHalfWidth],
      [baseX - px * headHalfWidth, baseY - py * headHalfWidth],
    ]
      .map(([x, y]) => `${round(x)},${round(y)}`)
      .join(" "),
  };
};

/**
 * Board pixel size for the available area: a multiple of 8 so squares stay
 * crisp, never below `min`.
 */
export const fitBoardSize = (
  availableWidth: number,
  availableHeight: number | undefined,
  min = 160
): number => {
  const limit =
    availableHeight === undefined
      ? availableWidth
      : Math.min(availableWidth, availableHeight);
  const size = Math.floor(limit / 8) * 8;
  return Math.max(min, size);
};

/** Parses "e2e4" or "e7e8q" into move params. Returns undefined for SAN. */
export const parseUciMove = (
  move: string
): { from: string; to: string; promotion?: string } | undefined => {
  const m = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/.exec(move.trim());
  if (!m) return undefined;
  return { from: m[1], to: m[2], promotion: m[3] };
};
