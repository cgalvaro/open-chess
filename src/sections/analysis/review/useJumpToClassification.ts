import { useAtomValue, useSetAtom } from "jotai";
import { useCallback } from "react";
import { mainLineIdAt, mainLineIndex } from "@/lib/tree";
import { Color, MoveClassification } from "@/types/enums";
import { cursorAtom, gameEvalAtom, treeAtom } from "../states";

/**
 * Jumps to the next main line move with one of `classifications`
 * (optionally for one side), wrapping around to the first. Position index
 * i is the position after main line move i; from a variation the search
 * starts at the move where the variation leaves the main line.
 */
export function useJumpToClassification() {
  const gameEval = useAtomValue(gameEvalAtom);
  const tree = useAtomValue(treeAtom);
  const cursor = useAtomValue(cursorAtom);
  const setCursor = useSetAtom(cursorAtom);
  const rootPly = tree.root.ply;

  const findNext = useCallback(
    (classifications: MoveClassification[], color?: Color) => {
      if (!gameEval) return -1;
      // A white move ends on an odd ply.
      const isWhiteMove = (idx: number) => (rootPly + idx) % 2 === 1;
      const matches = (idx: number) =>
        idx > 0 &&
        (color === undefined || (color === Color.White) === isWhiteMove(idx)) &&
        classifications.includes(
          gameEval.positions[idx]?.moveClassification as MoveClassification
        );
      let current = mainLineIndex(tree, cursor);
      if (current === undefined) {
        // In a variation: count from the last main line move on its path.
        let id = cursor;
        while (current === undefined && id.includes("/", 1)) {
          id = id.slice(0, id.lastIndexOf("/"));
          current = mainLineIndex(tree, id);
        }
        current ??= 0;
      }
      const from = current;
      const next = gameEval.positions.findIndex(
        (_, idx) => idx > from && matches(idx)
      );
      if (next > 0) return next;
      const first = gameEval.positions.findIndex((_, idx) => matches(idx));
      return first > 0 && first !== from ? first : -1;
    },
    [gameEval, tree, cursor, rootPly]
  );

  const goToIndex = useCallback(
    (idx: number) => {
      const id = mainLineIdAt(tree, idx);
      if (id !== undefined) setCursor(id);
    },
    [tree, setCursor]
  );

  const jump = useCallback(
    (classifications: MoveClassification[], color?: Color) => {
      const idx = findNext(classifications, color);
      if (idx > 0) goToIndex(idx);
      return idx;
    },
    [findNext, goToIndex]
  );

  return { findNext, jump, goToIndex };
}
