import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useCallback } from "react";
import {
  getNode,
  lastId,
  neighbourLineId,
  NodeId,
  parentIdOf,
  ROOT_ID,
} from "@/lib/tree";
import { play } from "@/lib/sounds";
import { boardOrientationAtom, cursorAtom, treeAtom } from "../states";

/**
 * Move navigation over the tree. Left and right step along the current
 * line, up and down switch to the neighbouring variation, first goes to
 * the start, last to the end of the current line.
 */
export function useBoardNavigation() {
  const tree = useAtomValue(treeAtom);
  const [cursor, setCursor] = useAtom(cursorAtom);
  const setBoardOrientation = useSetAtom(boardOrientationAtom);

  const node = getNode(tree, cursor) ?? tree.root;
  const nextNode = node.children[0];
  const end = lastId(tree, node.id);
  const upId = neighbourLineId(tree, node.id, -1);
  const downId = neighbourLineId(tree, node.id, 1);

  const canPrev = node.id !== ROOT_ID;
  const canNext = !!nextNode;
  const canLast = end !== node.id;

  const go = useCallback(
    (id: NodeId | undefined, sound = false) => {
      if (id === undefined) return;
      setCursor(id);
      if (sound) {
        const target = getNode(tree, id);
        void play(target?.move?.san.includes("x") ? "capture" : "move");
      }
    },
    [setCursor, tree]
  );

  const first = useCallback(() => go(ROOT_ID), [go]);
  const prev = useCallback(() => go(parentIdOf(node.id)), [go, node.id]);
  const next = useCallback(() => go(nextNode?.id, true), [go, nextNode]);
  const last = useCallback(() => go(end), [go, end]);
  const up = useCallback(() => go(upId), [go, upId]);
  const down = useCallback(() => go(downId), [go, downId]);

  const flip = useCallback(
    () => setBoardOrientation((prev) => !prev),
    [setBoardOrientation]
  );

  return {
    canPrev,
    canNext,
    canLast,
    canUp: !!upId,
    canDown: !!downId,
    first,
    prev,
    next,
    last,
    up,
    down,
    flip,
  };
}
