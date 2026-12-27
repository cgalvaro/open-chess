import { styled } from "@mui/material/styles";
import { memo } from "react";
import { assetPath } from "@/lib/assetPath";
import { board } from "@/theme/tokens";

const FILES = "abcdefgh";

export interface PlacedPiece {
  /** Square name, e.g. "e4". */
  square: string;
  /** Piece code, e.g. "wK" or "bP". */
  code: string;
}

/** Reads the placement field of a FEN. Invalid rows are skipped, never thrown. */
export const parseFenPieces = (fen: string): PlacedPiece[] => {
  const placement = fen.trim().split(/\s+/)[0] ?? "";
  const rows = placement.split("/");
  const pieces: PlacedPiece[] = [];
  rows.slice(0, 8).forEach((row, ri) => {
    let file = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) {
        file += Number(ch);
        continue;
      }
      if (!/[prnbqkPRNBQK]/.test(ch) || file > 7) {
        file++;
        continue;
      }
      const color = ch === ch.toUpperCase() ? "w" : "b";
      pieces.push({
        square: `${FILES[file]}${8 - ri}`,
        code: `${color}${ch.toUpperCase()}`,
      });
      file++;
    }
  });
  return pieces;
};

/** Square name to display column and row (0..7 from the top-left). */
const toXY = (square: string, flipped: boolean): [number, number] => {
  const c = FILES.indexOf(square[0]);
  const r = 8 - Number(square[1]);
  return flipped ? [7 - c, 7 - r] : [c, r];
};

export interface MiniBoardArrow {
  from: string;
  to: string;
  /** CSS colour. Default var(--arrow-best). */
  color?: string;
}

export interface MiniBoardProps {
  fen: string;
  /** Width in px, or any CSS length such as "100%". Default 78. */
  size?: number | string;
  orientation?: "white" | "black";
  /** Two squares to tint as the last move. */
  lastMove?: [string, string];
  /** Extra squares to tint with the selection colour. */
  highlights?: string[];
  arrows?: MiniBoardArrow[];
  /** File and rank letters on the edge squares. Off for thumbnails. */
  coordinates?: boolean;
  /** Piece set folder in public/piece. Default: the house set (tokens). */
  pieceSet?: string;
  /** Board shadow token (none in the Ink system). Default false. */
  shadow?: boolean;
  /** Accessible description; the board is decorative without it. */
  label?: string;
  className?: string;
}

const Frame = styled("div")({
  position: "relative",
  flex: "none",
  aspectRatio: "1 / 1",
  borderRadius: "var(--board-radius)",
  boxShadow: "inset 0 0 0 1px var(--color-rule)",
  overflow: "hidden",
  // Two squares per tile: a8 (top-left) is light, in both orientations.
  background:
    "repeating-conic-gradient(var(--sq-dark) 0 25%, var(--sq-light) 0 50%) 0 0 / 25% 25%",
  isolation: "isolate",
});

const Layer = styled("div")({
  position: "absolute",
  width: "12.5%",
  height: "12.5%",
});

const PieceImg = styled("img")({
  position: "absolute",
  width: "12.5%",
  height: "12.5%",
  zIndex: 2,
  userSelect: "none",
  pointerEvents: "none",
});

const Coord = styled("span")({
  position: "absolute",
  zIndex: 1,
  fontFamily: "var(--font-body)",
  fontWeight: 600,
  lineHeight: 1,
  fontSize: "max(8px, 2.1cqi)",
});

function MiniBoardImpl({
  fen,
  size = 78,
  orientation = "white",
  lastMove,
  highlights,
  arrows,
  coordinates = false,
  pieceSet = board.pieceSet,
  shadow = false,
  label,
  className,
}: MiniBoardProps) {
  const flipped = orientation === "black";
  const pieces = parseFenPieces(fen);
  const pos = (sq: string) => {
    const [c, r] = toXY(sq, flipped);
    return { left: `${c * 12.5}%`, top: `${r * 12.5}%` };
  };

  return (
    <Frame
      data-mini-board=""
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{
        width: size,
        boxShadow: shadow ? "var(--shadow-board)" : undefined,
        containerType: coordinates ? "inline-size" : undefined,
      }}
    >
      {lastMove?.map((sq) => (
        <Layer
          key={`lm-${sq}`}
          style={{ ...pos(sq), background: "var(--sq-last)" }}
        />
      ))}
      {highlights?.map((sq) => (
        <Layer
          key={`hl-${sq}`}
          style={{ ...pos(sq), background: "var(--sq-select)" }}
        />
      ))}
      {coordinates &&
        Array.from({ length: 8 }, (_, i) => {
          const file = flipped ? FILES[7 - i] : FILES[i];
          const rank = flipped ? i + 1 : 8 - i;
          // Bottom-left square is dark in both orientations.
          const fileOnLight = i % 2 === 1;
          const rankOnLight = i % 2 === 0;
          return [
            <Coord
              key={`f${i}`}
              style={{
                left: `calc(${(i + 1) * 12.5}% - 1.3cqi)`,
                bottom: "0.9cqi",
                transform: "translateX(-100%)",
                color: fileOnLight
                  ? "var(--coord-on-light)"
                  : "var(--coord-on-dark)",
              }}
            >
              {file}
            </Coord>,
            <Coord
              key={`r${i}`}
              style={{
                left: "0.9cqi",
                top: `calc(${i * 12.5}% + 0.9cqi)`,
                color: rankOnLight
                  ? "var(--coord-on-light)"
                  : "var(--coord-on-dark)",
              }}
            >
              {rank}
            </Coord>,
          ];
        })}
      {pieces.map((p) => (
        <PieceImg
          key={`${p.square}${p.code}`}
          src={assetPath(`/piece/${pieceSet}/${p.code}.svg`)}
          alt=""
          draggable={false}
          loading="lazy"
          decoding="async"
          style={pos(p.square)}
        />
      ))}
      {arrows && arrows.length > 0 && (
        <svg
          viewBox="0 0 8 8"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            zIndex: 3,
            pointerEvents: "none",
          }}
          aria-hidden
        >
          {arrows.map((a, i) => {
            const [x1, y1] = toXY(a.from, flipped);
            const [x2, y2] = toXY(a.to, flipped);
            const ax = x1 + 0.5;
            const ay = y1 + 0.5;
            const bx = x2 + 0.5;
            const by = y2 + 0.5;
            const len = Math.hypot(bx - ax, by - ay) || 1;
            const ux = (bx - ax) / len;
            const uy = (by - ay) / len;
            const head = 0.42;
            const hw = 0.36;
            const sx = ax + ux * 0.22;
            const sy = ay + uy * 0.22;
            const ex = bx - ux * head;
            const ey = by - uy * head;
            const px = -uy;
            const py = ux;
            const color = a.color ?? "var(--arrow-best)";
            return (
              <g key={i} opacity={0.86}>
                <line
                  x1={sx}
                  y1={sy}
                  x2={ex}
                  y2={ey}
                  stroke={color}
                  strokeWidth={0.16}
                />
                <polygon
                  points={`${bx},${by} ${ex + px * hw},${ey + py * hw} ${
                    ex - px * hw
                  },${ey - py * hw}`}
                  fill={color}
                />
              </g>
            );
          })}
        </svg>
      )}
    </Frame>
  );
}

/** Static, lightweight board diagram from a FEN. No drag and drop, no engine. */
export const MiniBoard = memo(MiniBoardImpl);
