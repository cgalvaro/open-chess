import { ReactNode } from "react";

/*
 * The parts every spot illustration is built from. One shape language: flat
 * fills from the illustration roles, a 3px outline in --color-illo-line with
 * round joins, and depth from a solid copy of the shape dropped a few px
 * below in the darker edge role. No gradients, no blur, no glow. Every colour
 * is a token variable, so a scene follows light and dark on its own.
 */

export const ILLO = {
  line: "var(--color-illo-line)",
  cream: "var(--color-illo-cream)",
  creamEdge: "var(--color-illo-cream-edge)",
  ink: "var(--color-illo-ink)",
  inkEdge: "var(--color-illo-ink-edge)",
  gold: "var(--color-illo-gold)",
  goldEdge: "var(--color-illo-gold-edge)",
  sky: "var(--color-illo-sky)",
  skyEdge: "var(--color-illo-sky-edge)",
  green: "var(--color-illo-green)",
  greenEdge: "var(--color-illo-green-edge)",
  spot: "var(--color-illo-spot)",
  shadow:
    "color-mix(in oklch, var(--color-illo-spot) 72%, var(--color-illo-line))",
  sqLight: "var(--sq-light)",
  sqDark: "var(--sq-dark)",
} as const;

export const STROKE = 3;

type Tone = "cream" | "ink" | "gold" | "sky" | "green";

const TONE: Record<Tone, [string, string]> = {
  cream: [ILLO.cream, ILLO.creamEdge],
  ink: [ILLO.ink, ILLO.inkEdge],
  gold: [ILLO.gold, ILLO.goldEdge],
  sky: [ILLO.sky, ILLO.skyEdge],
  green: [ILLO.green, ILLO.greenEdge],
};

export interface SolidProps {
  d: string;
  tone?: Tone;
  fill?: string;
  edge?: string;
  /** Drop of the solid edge in px. Default 5. */
  depth?: number;
  strokeWidth?: number;
}

/** A shape on its solid edge: the edge copy first, the face on top. */
export function Solid({
  d,
  tone = "cream",
  fill,
  edge,
  depth = 5,
  strokeWidth = STROKE,
}: SolidProps) {
  const [f, e] = TONE[tone];
  const common = {
    d,
    stroke: ILLO.line,
    strokeWidth,
    strokeLinejoin: "round" as const,
    strokeLinecap: "round" as const,
  };
  return (
    <>
      {depth > 0 && (
        <path
          {...common}
          style={{ fill: edge ?? e }}
          transform={`translate(0 ${depth})`}
        />
      )}
      <path {...common} style={{ fill: fill ?? f }} />
    </>
  );
}

/** An outline-only stroke in the line colour (details: page lines, a mane). */
export function Line({
  d,
  width = STROKE,
  color = ILLO.line,
}: {
  d: string;
  width?: number;
  color?: string;
}) {
  return (
    <path
      d={d}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

/** The round spot behind a scene. */
export function Spot({ cx = 80, cy = 84, r = 66 }) {
  return <circle cx={cx} cy={cy} r={r} style={{ fill: ILLO.spot }} />;
}

/** A flat ground shadow under an object. */
export function Ground({ cx = 80, cy = 140, rx = 50, ry = 7 }) {
  return (
    <ellipse cx={cx} cy={cy} rx={rx} ry={ry} style={{ fill: ILLO.shadow }} />
  );
}

/** A rounded rectangle path. */
export const rect = (x: number, y: number, w: number, h: number, r = 4) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 -${r} ${r}h-${w - 2 * r}a${r} ${r} 0 0 1 -${r} -${r}v-${h - 2 * r}a${r} ${r} 0 0 1 ${r} -${r}z`;

/** A four-point sparkle centred on x, y. */
export const sparkle = (x: number, y: number, r: number) => {
  const k = r * 0.22;
  return `M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}z`;
};

/** A five-point star centred on x, y. */
export const star = (
  x: number,
  y: number,
  outer: number,
  inner = outer * 0.48
) => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const r = i % 2 === 0 ? outer : inner;
    pts.push(
      `${(x + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a)).toFixed(1)}`
    );
  }
  return `M${pts.join("L")}z`;
};

/* ---------- Pieces: drawn on a 40 by 58 box, the base at y 58 ---------- */

const BASE = "M4 49h32a3 3 0 0 1 3 3v6H1v-6a3 3 0 0 1 3-3z";

const PIECE_PATHS = {
  pawn: `M20 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18z M11 22h18l-3 7H14z M15 29h10c0 9 3 15 8 20H7c5-5 8-11 8-20z ${BASE}`,
  rook: `M5 4h7v5h5V4h6v5h5V4h7v13l-4 4H9l-4-4z M10 21h20l2 28H8z ${BASE}`,
  king: `M18 0h4v5h5v4h-5v4h-4V9h-5V5h5z M6 16c4-3 10-3 14 1 4-4 10-4 14-1l-4 13H10z M11 29h18l3 20H8z ${BASE}`,
  bishop: `M20 1a4 4 0 1 1 0 8a4 4 0 1 1 0-8z M20 9c8 5 11 12 9 19H11c-2-7 1-14 9-19z M12 28h16l-2 5H14z M15 33h10c0 7 2 12 6 16H9c4-4 6-9 6-16z ${BASE}`,
  knight: `M9 49c0-8 4-14 9-20-4 2-8 3-11 2-4-1-6-4-5-8 2-6 6-11 11-14l-1-6 6 4c9-1 16 7 17 17 1 10-2 18-2 25z ${BASE}`,
} as const;

export type PieceKind = keyof typeof PIECE_PATHS;

export interface PieceProps {
  kind: PieceKind;
  /** Top-left of the 40 by 58 box. */
  x: number;
  y: number;
  /** Scale of the box. Default 1. */
  s?: number;
  side?: "white" | "black";
  /** Mirror (a knight facing right). */
  flip?: boolean;
}

/** A stylised piece standing on its solid edge. White is cream, black is ink. */
export function Piece({ kind, x, y, s = 1, side = "white", flip }: PieceProps) {
  const tone: Tone = side === "white" ? "cream" : "ink";
  const detail = side === "white" ? ILLO.line : ILLO.cream;
  const sw = STROKE / s;
  const t = `translate(${x} ${y}) scale(${s})${flip ? " translate(40 0) scale(-1 1)" : ""}`;
  let extra: ReactNode = null;
  if (kind === "knight") {
    extra = (
      <>
        <circle cx={13} cy={15} r={2.2} style={{ fill: detail }} />
        <Line d="M23 9c5 5 8 12 7 21" width={sw} color={detail} />
      </>
    );
  } else if (kind === "bishop") {
    extra = <Line d="M23 14l-5 6" width={sw} color={detail} />;
  }
  return (
    <g transform={t}>
      <Solid d={PIECE_PATHS[kind]} tone={tone} depth={4 / s} strokeWidth={sw} />
      {extra}
    </g>
  );
}

/** A small chess board on its solid edge, `n` squares a side, from the board tokens. */
export function Board({
  x,
  y,
  n = 3,
  cell = 20,
  depth = 6,
}: {
  x: number;
  y: number;
  n?: number;
  cell?: number;
  depth?: number;
}) {
  const size = n * cell;
  const squares: ReactNode[] = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if ((r + c) % 2 === 1) {
        squares.push(
          <rect
            key={`${r}-${c}`}
            x={x + c * cell}
            y={y + r * cell}
            width={cell}
            height={cell}
            style={{ fill: ILLO.sqDark }}
          />
        );
      }
    }
  }
  return (
    <>
      <Solid
        d={rect(x, y, size, size, 5)}
        fill={ILLO.sqLight}
        edge={ILLO.creamEdge}
        depth={depth}
      />
      {squares}
      <path
        d={rect(x, y, size, size, 5)}
        fill="none"
        stroke={ILLO.line}
        strokeWidth={STROKE}
      />
    </>
  );
}
