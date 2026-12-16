import type { createStore } from "jotai";
import { countMoves, loadTree, writePgn, type GameTree } from "@/lib/tree";
import type { GameEval } from "@/types/eval";
import { ownerOrientation } from "../orientation";
import {
  boardOrientationAtom,
  gameEvalAtom,
  gameLoadedAtom,
  loadTreeAtom,
  markReviewedAtom,
  treeAtom,
  treeNoticeAtom,
} from "../states";

type Store = ReturnType<typeof createStore>;

export const UNREADABLE = "This game could not be read";

/** What came in: the text, who is at the bottom, a stored review if any. */
export interface Incoming {
  pgn: string;
  /** Used when the text cannot be read as it is (the main line only). */
  fallbackPgn?: string;
  /** true: White at the bottom; a function reads it from the loaded tree. */
  orientation: boolean | ((tree: GameTree) => boolean);
  gameEval?: GameEval;
  /** Sources that can come back (a saved game after a save) keep the board. */
  keepEqual: boolean;
}

const readTree = (incoming: Incoming): GameTree | undefined => {
  for (const text of [incoming.pgn, incoming.fallbackPgn]) {
    if (text === undefined) continue;
    try {
      return loadTree(text);
    } catch {
      // try the next text
    }
  }
  return undefined;
};

const normalised = (tree: GameTree): string | undefined => {
  try {
    return writePgn(tree);
  } catch {
    return undefined;
  }
};

/**
 * Puts a game on the board. An unreadable text shows a notice and changes
 * nothing. A game equal to the one on the board is not loaded again: the
 * board keeps its place and only a missing review is attached.
 */
export const loadIncoming = (store: Store, incoming: Incoming): boolean => {
  const tree = readTree(incoming);
  if (!tree) {
    store.set(treeNoticeAtom, { message: UNREADABLE });
    return false;
  }
  if (
    incoming.keepEqual &&
    countMoves(tree) > 0 &&
    normalised(tree) === normalised(store.get(treeAtom))
  ) {
    store.set(gameLoadedAtom, true);
    if (incoming.gameEval && !store.get(gameEvalAtom)) {
      store.set(gameEvalAtom, incoming.gameEval);
      store.set(markReviewedAtom);
    }
    return true;
  }
  store.set(loadTreeAtom, { tree, gameEval: incoming.gameEval });
  store.set(
    boardOrientationAtom,
    typeof incoming.orientation === "function"
      ? incoming.orientation(tree)
      : incoming.orientation
  );
  return true;
};

/** Orientation for a pasted game, from the names in its headers. */
export const orientationFromHeaders =
  (isMyName: (name: string | undefined) => boolean) =>
  (tree: GameTree): boolean =>
    ownerOrientation(tree.headers.White, tree.headers.Black, isMyName);
