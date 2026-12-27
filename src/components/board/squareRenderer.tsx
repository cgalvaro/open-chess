import type { CSSProperties } from "react";
import { createContext, forwardRef, useContext } from "react";
import type { CustomSquareProps } from "react-chessboard/dist/chessboard/types";
import { assetPath } from "@/lib/assetPath";
import { board } from "@/theme/tokens";
import { coordinateLabels, Orientation } from "./geometry";
import type { Piece, SquareHighlightKind, SquareRingKind } from "./types";

/** Everything a square draws besides its piece. */
export interface SquareVisual {
  lastMove?: boolean;
  /** The last move captured here: a ring opens once as the piece lands. */
  taken?: boolean;
  selected?: boolean;
  check?: boolean;
  /** The checkmated king: a stronger mark than check, with a "#" badge. */
  mate?: boolean;
  /** From or to square of the queued premove. */
  premove?: boolean;
  /** Legal destination of the selected piece. */
  dot?: boolean;
  /** Legal destination that captures. */
  capture?: boolean;
  /** Right-click mark by the user. */
  marked?: boolean;
  highlight?: SquareHighlightKind;
  ring?: SquareRingKind;
  ghost?: Piece;
}
export interface SquareContextValue {
  orientation: Orientation;
  squareSize: number;
  coordinates: boolean;
  pieceSet: string;
  /** Counter-rotation for the board hue filter, in degrees. */
  hue: number;
  visuals: Partial<Record<string, SquareVisual>>;
}
export const SquareContext = createContext<SquareContextValue>({
  orientation: "white",
  squareSize: 0,
  coordinates: true,
  pieceSet: board.pieceSet,
  hue: 0,
  visuals: {},
});
const layer: CSSProperties = {
  position: "absolute",
  inset: 0,
  pointerEvents: "none",
};
const HIGHLIGHT_BACKGROUND: Record<SquareHighlightKind, string> = {
  selected: "var(--sq-select)",
  lastMove: "var(--sq-last)",
  check: "var(--sq-check)",
  good: "color-mix(in srgb, var(--arrow-best) 48%, transparent)",
  bad: "color-mix(in srgb, var(--arrow-bad) 52%, transparent)",
  hint: "color-mix(in srgb, var(--arrow-alt) 42%, transparent)",
};
const RING_SHADOW: Record<SquareRingKind, string> = {
  key: "var(--sq-key-ring)",
  best: "inset 0 0 0 3px var(--arrow-best)",
  idea: "inset 0 0 0 3px var(--arrow-idea)",
  alternative: "inset 0 0 0 3px var(--arrow-alt)",
  bad: "inset 0 0 0 3px var(--arrow-bad)",
};

/**
 * Square renderer passed to react-chessboard as `customSquare`. It is a
 * module-level component; per-board data arrives through SquareContext, so
 * react-chessboard never sees a new component type.
 */
export const BoardSquare = forwardRef<HTMLDivElement, CustomSquareProps>(
  function BoardSquare({ children, square, squareColor, style }, ref) {
    const { orientation, squareSize, coordinates, pieceSet, hue, visuals } =
      useContext(SquareContext);
    const v = visuals[square];
    const onLight = squareColor === "white";
    const labels = coordinates ? coordinateLabels(square, orientation) : {};
    const coordSize = Math.max(10, Math.round(squareSize * 0.14));
    const coordInset = Math.max(2, Math.round(squareSize * 0.05));
    const coordColor = onLight
      ? "var(--coord-on-light)"
      : "var(--coord-on-dark)";

    void hue; // part of the context type; the board draws no colour filter
    return (
      <div
        ref={ref}
        data-square={square}
        style={{
          ...style,
          position: "relative",
        }}
      >
        {v?.lastMove && (
          <div
            className="sq-fade"
            style={{ ...layer, background: "var(--sq-last)" }}
          />
        )}
        {v?.taken && <div className="sq-taken" style={layer} />}
        {v?.highlight && (
          <div
            style={{ ...layer, background: HIGHLIGHT_BACKGROUND[v.highlight] }}
          />
        )}
        {v?.selected && (
          <div style={{ ...layer, background: "var(--sq-select)" }} />
        )}
        {v?.marked && (
          <div
            style={{
              ...layer,
              background:
                "color-mix(in srgb, var(--arrow-bad) 62%, transparent)",
            }}
          />
        )}
        {v?.premove && (
          <div
            style={{
              ...layer,
              background:
                "color-mix(in srgb, var(--arrow-alt) 46%, transparent)",
              boxShadow: "inset 0 0 0 2px var(--arrow-alt)",
            }}
          />
        )}
        {v?.check && !v.mate && (
          <div
            className="sq-check"
            style={{ ...layer, background: "var(--sq-check)" }}
          />
        )}
        {v?.mate && (
          <div
            style={{
              ...layer,
              background: "var(--sq-check)",
              boxShadow: "inset 0 0 0 3px var(--color-error)",
            }}
          />
        )}
        {v?.ring && (
          <div
            style={{ ...layer, boxShadow: RING_SHADOW[v.ring], zIndex: 1 }}
          />
        )}

        {labels.rank && (
          <span
            aria-hidden
            style={{
              position: "absolute",
              left: coordInset,
              top: coordInset,
              zIndex: 1,
              font: `600 ${coordSize}px/1 var(--font-body)`,
              color: coordColor,
              opacity: onLight ? 1 : 0.92,
              pointerEvents: "none",
              userSelect: "none",
            }}
          >
            {labels.rank}
          </span>
        )}
        {labels.file && (
          <span
            aria-hidden
            style={{
              position: "absolute",
              right: coordInset,
              bottom: Math.max(1, coordInset - 1),
              zIndex: 1,
              font: `600 ${coordSize}px/1 var(--font-body)`,
              color: coordColor,
              opacity: onLight ? 1 : 0.92,
              pointerEvents: "none",
              userSelect: "none",
            }}
          >
            {labels.file}
          </span>
        )}

        {v?.ghost && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={assetPath(`/piece/${pieceSet}/${v.ghost}.svg`)}
            alt=""
            aria-hidden
            draggable={false}
            style={{
              ...layer,
              inset: "5%",
              width: "90%",
              height: "90%",
              opacity: 0.42,
              filter: "saturate(0.4)",
            }}
          />
        )}

        {children}

        {v?.dot && !v.capture && (
          <div
            className="sq-dot"
            style={{
              position: "absolute",
              left: "36%",
              top: "36%",
              width: "28%",
              height: "28%",
              borderRadius: "50%",
              background: "var(--sq-dot)",
              zIndex: 6,
              pointerEvents: "none",
            }}
          />
        )}
        {v?.mate && (
          <span
            aria-hidden
            className="oc-pop"
            style={{
              position: "absolute",
              top: "-4%",
              right: "-4%",
              width: "40%",
              height: "40%",
              borderRadius: "50%",
              display: "grid",
              placeItems: "center",
              background: "var(--color-error)",
              color: "var(--color-paper)",
              font: `700 ${Math.max(10, Math.round(squareSize * 0.28))}px/1 var(--font-body)`,
              boxShadow: "0 0 0 2px var(--color-paper)",
              zIndex: 7,
              pointerEvents: "none",
            }}
          >
            #
          </span>
        )}
        {v?.capture && (
          <div
            className="sq-dot"
            style={{
              ...layer,
              borderRadius: "50%",
              boxShadow: "var(--sq-capture-ring)",
              zIndex: 6,
            }}
          />
        )}
      </div>
    );
  }
);
