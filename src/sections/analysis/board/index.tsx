import { useAtomValue } from "jotai";
import type { BoardArrow, Square } from "@/components/board/types";
import Board from "@/components/board";
import { usePlayersData } from "@/hooks/usePlayersData";
import { Color, MoveClassification } from "@/types/enums";
import {
  bestLinePreviewAtom,
  previewBoardAtom,
  previewPositionAtom,
} from "../review/previewState";
import PreviewBar from "../review/previewBar";
import GraphTab from "../panelBody/graphTab";
import {
  boardAtom,
  boardOrientationAtom,
  currentPositionAtom,
  gameAtom,
  gameEvalAtom,
  showBestMoveArrowAtom,
  showPlayerMoveIconAtom,
} from "../states";

/** Moves that were the best themselves need no arrow to a better one. */
const NO_ARROW: MoveClassification[] = [
  MoveClassification.Best,
  MoveClassification.Opening,
  MoveClassification.Forced,
  MoveClassification.Perfect,
];

/** Height of the evaluation graph under the board, and of its label row. */
const GRAPH_HEIGHT = 64;
const GRAPH_LABEL_ROW = 28;

interface Props {
  compact?: boolean;
  /** "contain" needs a container with a definite height. */
  fit?: "width" | "contain";
  /** Show the evaluation graph under the board once a review exists. */
  withGraph?: boolean;
  justify?: "center" | "start" | "end";
}

/**
 * The analysis board: the shared board on the tree's current position, with
 * the evaluation bar, the best-move arrow and the move quality glyph.
 */
export default function BoardContainer({
  compact = false,
  fit = "contain",
  withGraph = false,
  justify = "center",
}: Props) {
  // Names, ratings and avatars come from the main line's headers.
  const players = usePlayersData(gameAtom);
  const whiteAtBottom = useAtomValue(boardOrientationAtom);
  const showBestMoveArrow = useAtomValue(showBestMoveArrowAtom);
  const review = useAtomValue(gameEvalAtom);
  const showGraph = withGraph && !!review;
  const preview = useAtomValue(bestLinePreviewAtom);
  const position = useAtomValue(currentPositionAtom);

  // The best move as an arrow under the verdict, unless the setting already
  // draws it, and none on moves that were the best themselves.
  const bestMove = position.lastEval?.bestMove;
  const played = position.eval?.moveClassification;
  const bestArrow: BoardArrow[] =
    !preview &&
    !showBestMoveArrow &&
    bestMove &&
    played &&
    !NO_ARROW.includes(played)
      ? [
          {
            from: bestMove.slice(0, 2) as Square,
            to: bestMove.slice(2, 4) as Square,
            kind: "best",
          },
        ]
      : [];

  if (preview) {
    // The preview is a separate, frozen board: the game is left alone.
    return (
      <Board
        id="AnalysisBoard"
        gameAtom={previewBoardAtom}
        currentPositionAtom={previewPositionAtom}
        showEvaluationBar
        whitePlayer={players.white}
        blackPlayer={players.black}
        boardOrientation={whiteAtBottom ? Color.White : Color.Black}
        ariaLabel="Best line preview board"
        interactive={false}
        fit={fit}
        compact={compact}
        justify={justify}
        below={<PreviewBar compact={compact} />}
        belowHeight={compact ? 0 : GRAPH_HEIGHT + GRAPH_LABEL_ROW}
      />
    );
  }

  return (
    <Board
      id="AnalysisBoard"
      canPlay
      gameAtom={boardAtom}
      currentPositionAtom={currentPositionAtom}
      showPlayerMoveIconAtom={showPlayerMoveIconAtom}
      showBestMoveArrow={showBestMoveArrow}
      arrows={bestArrow}
      showEvaluationBar
      whitePlayer={players.white}
      blackPlayer={players.black}
      boardOrientation={whiteAtBottom ? Color.White : Color.Black}
      ariaLabel="Analysis board"
      fit={fit}
      compact={compact}
      justify={justify}
      below={showGraph ? <GraphTab height={GRAPH_HEIGHT} /> : undefined}
      belowHeight={showGraph ? GRAPH_HEIGHT + GRAPH_LABEL_ROW : 0}
    />
  );
}
