import type { LineEval } from "@/types/eval";
import { useAtomValue, useSetAtom } from "jotai";
import { boardAtom, cursorAtom, setTreeAtom, treeAtom } from "../../../states";
import { moveLineUciToSan } from "@/lib/chess";
import { addLine } from "@/lib/tree";
import { play } from "@/lib/sounds";
import { EngineLine } from "@/components/ui";

interface Props {
  line: LineEval;
  top?: boolean;
}

/**
 * One suggested line as its own row: the evaluation chip, then the moves in
 * figurine notation with muted move numbers and real gaps. The first move is
 * emphasised. Clicking a move adds the line to the tree as a variation of
 * the current position (or follows it where the moves already exist) and
 * goes to that move.
 */

/** Plies of an engine line kept when it is added to the tree. */
const INSERT_PLIES = 8;
export default function LineEvaluation({ line, top = false }: Props) {
  const board = useAtomValue(boardAtom);
  const tree = useAtomValue(treeAtom);
  const cursor = useAtomValue(cursorAtom);
  const setTree = useSetAtom(setTreeAtom);

  const insertLine = (i: number) => {
    const pv = line.pv.slice(0, Math.max(INSERT_PLIES, i + 1));
    try {
      const added = addLine(tree, cursor, pv).tree;
      const target = addLine(added, cursor, pv.slice(0, i + 1)).nodeId;
      setTree({ tree: added, nodeId: target });
      void play("move");
    } catch {
      // A stale line for a position the board has left: ignore the click.
    }
  };

  const showSkeleton = line.depth < 6;
  const uciToSan = moveLineUciToSan(board.fen());
  // Ply index of the first move: 0 is White's first move.
  const startPly =
    (board.moveNumber() - 1) * 2 + (board.turn() === "w" ? 0 : 1);
  const sans = showSkeleton ? [] : line.pv.map((uci) => uciToSan(uci));

  return (
    <EngineLine
      as="li"
      lead={top}
      loading={showSkeleton}
      title={
        showSkeleton
          ? undefined
          : "Click a move to add this line as a variation"
      }
      evaluation={{ cp: line.cp, mate: line.mate }}
      moves={sans}
      startPly={startPly}
      maxMoves={12}
      onMoveClick={insertLine}
    />
  );
}
