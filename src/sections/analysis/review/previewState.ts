import { Chess } from "chess.js";
import { atom } from "jotai";
import type { CurrentPosition } from "@/types/eval";
import type { PreviewLine } from "./previewLine";

/** The best line being previewed on the board, and how many moves are played. */
export interface BestLinePreview {
  line: PreviewLine;
  /** Moves played from the start of the line, 1 to line.ucis.length. */
  step: number;
  /**
   * "best" is the one best move; "line" the best line, played on; "why" the
   * played move followed by the engine's reply.
   */
  mode: "best" | "line" | "why";
  /** For "why": the played move, its glyph (such as "?") and side. */
  played?: { san: string; glyph: string; side: "w" | "b" };
}

export const bestLinePreviewAtom = atom<BestLinePreview | undefined>(undefined);

/** The board the preview draws on; never the saved game. */
export const previewBoardAtom = atom<Chess>(new Chess());

/** The evaluation bar's input in a preview: the engine's score for the line. */
export const previewPositionAtom = atom<CurrentPosition>({});
