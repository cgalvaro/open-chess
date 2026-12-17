import type { ReactNode } from "react";
import type { Move } from "chess.js";
import type { Piece, Square } from "react-chessboard/dist/chessboard/types";
import type { MoveQuality } from "@/theme/tokens";

export type { Piece, Square };

/**
 * A piece drawn straight on the paper (captured pieces, side marks): in dark
 * mode a 1px light edge keeps the black pieces readable on the dark ground.
 */
export const pieceOnPaperSx = {
  "[data-theme='dark'] &": {
    filter: "drop-shadow(0 0 1px var(--color-ink-2))",
  },
  "@media (prefers-color-scheme: dark)": {
    ":root:not([data-theme]) &": {
      filter: "drop-shadow(0 0 1px var(--color-ink-2))",
    },
  },
} as const;

/** Semantic arrow kinds, coloured from the board tokens. */
export type BoardArrowKind = "best" | "idea" | "alternative" | "bad";

export interface BoardArrow {
  from: Square;
  to: Square;
  /** Default "idea". */
  kind?: BoardArrowKind;
  /** Overrides the kind colour. Any CSS colour, var() included. */
  color?: string;
}

export type SquareRingKind = "key" | BoardArrowKind;
export type SquareHighlightKind =
  | "selected"
  | "lastMove"
  | "check"
  | "good"
  | "bad"
  | "hint";

/** Extra decoration for one square. Every field is optional. */
export interface SquareMark {
  square: Square;
  /** Inset ring. `true` means the key-square ring. */
  ring?: true | SquareRingKind;
  /** Tint over the square. */
  highlight?: SquareHighlightKind;
  /** Move-quality badge on the top-right corner of the square. */
  badge?: MoveQuality;
  /** Faded piece, e.g. where a piece should go. */
  ghost?: Piece;
}

/** Optional per-side additions to the player strips. */
export interface PlayerStripExtras {
  /** Second line under the name, e.g. "Ladder bot, the tactician". */
  subtitle?: ReactNode;
  /** Replaces the clock read from PGN comments, e.g. a live clock. */
  clock?: ReactNode;
  /** The clock brightens while it runs. */
  clockRunning?: boolean;
  /** Piece code ("wN") drawn on the side's tile instead of its king. */
  markPiece?: string;
}

export type MoveInput =
  | string
  | { from: string; to: string; promotion?: string };

/** Imperative handle, for callers that drive the board from code. */
export interface BoardHandle {
  /**
   * Plays a move on the game atom with the piece animation (SAN, UCI such as
   * "e7e8q", or from/to). Returns the move, or null if it is illegal.
   * Bypasses `interactive` and `onMoveAttempt`.
   */
  animateMove: (move: MoveInput) => Move | null;
  /** Clears the selected square and the legal-move dots. */
  clearSelection: () => void;
  /** The board frame element (for focus or measuring). */
  getElement: () => HTMLDivElement | null;
}
