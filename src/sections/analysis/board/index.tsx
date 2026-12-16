import { useAtomValue } from "jotai";
import Board from "@/components/board";
import { usePlayersData } from "@/hooks/usePlayersData";
import { Color } from "@/types/enums";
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

  return (
    <Board
      id="AnalysisBoard"
      canPlay
      gameAtom={boardAtom}
      currentPositionAtom={currentPositionAtom}
      showPlayerMoveIconAtom={showPlayerMoveIconAtom}
      showBestMoveArrow={showBestMoveArrow}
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
