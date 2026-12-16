import { DEFAULT_ENGINE } from "@/constants";
import { getRecommendedWorkersNb } from "@/lib/uci";
import {
  applyChessToTree,
  chessAtNode,
  chessForMainLine,
  createTree,
  GameTree,
  getNode,
  mainLineEndId,
  mainLineKey,
  NodeId,
  reviewStillValid,
  ROOT_ID,
  treeFromChess,
  TreeNode,
} from "@/lib/tree";
import { EngineName } from "@/types/enums";
import { CurrentPosition, GameEval, SavedEvals } from "@/types/eval";
import { Chess } from "chess.js";
import { atom, type SetStateAction } from "jotai";
import { atomWithStorage } from "jotai/utils";
/*
 * The analysis state is a move tree and a cursor (the node on the board).
 * Playing a different move anywhere adds a variation; playing an existing
 * move only moves the cursor. The review runs on the main line.
 *
 * gameAtom and boardAtom are chess.js views kept for the shared Board, the
 * engine code and other screens: gameAtom is the main line, boardAtom the
 * line from the start to the cursor. Writing them goes through the tree.
 */

export const treeAtom = atom<GameTree>(createTree());
export const cursorAtom = atom<NodeId>(ROOT_ID);

/** The node on the board (the root when the cursor is stale). */
export const currentNodeAtom = atom<TreeNode>((get) => {
  const tree = get(treeAtom);
  return getNode(tree, get(cursorAtom)) ?? tree.root;
});

/** True once a game was loaded (as opposed to moves played from scratch). */
export const gameLoadedAtom = atom<boolean>(false);

/** A loaded game asks for a review as soon as the engine is ready. */
export const reviewRequestedAtom = atom<boolean>(false);

/** The main line the current review was made on. */
export const reviewedLineAtom = atom<
  { rootFen: string; key: string } | undefined
>(undefined);

export const gameEvalAtom = atom<GameEval | undefined>(undefined);

/** Remembers the current main line as the one the review belongs to. */
export const markReviewedAtom = atom(null, (get, set) => {
  const tree = get(treeAtom);
  set(reviewedLineAtom, { rootFen: tree.root.fen, key: mainLineKey(tree) });
});

/**
 * Attaches a finished review to the tree. A review runs for a while and the
 * owner can edit the tree meanwhile: when the main line it was made on is no
 * longer the start of the current main line (another game was loaded, a
 * variation was promoted, moves were deleted), the result belongs to nothing
 * on the board and is dropped. Returns true when it was attached.
 */
export const attachReviewAtom = atom(
  null,
  (
    get,
    set,
    review: { gameEval: GameEval; rootFen: string; key: string }
  ): boolean => {
    const reviewed = { rootFen: review.rootFen, key: review.key };
    if (!reviewStillValid(reviewed, get(treeAtom))) return false;
    set(gameEvalAtom, review.gameEval);
    set(reviewedLineAtom, reviewed);
    return true;
  }
);

/**
 * Sets the tree (and the cursor when given). A review that no longer
 * matches the main line (a variation was promoted, main line moves were
 * deleted, another game came in) is dropped.
 */
export const setTreeAtom = atom(
  null,
  (get, set, update: { tree: GameTree; nodeId?: NodeId }) => {
    const { tree, nodeId } = update;
    set(treeAtom, tree);
    const cursor = nodeId ?? get(cursorAtom);
    set(cursorAtom, getNode(tree, cursor) ? cursor : ROOT_ID);
    const reviewed = get(reviewedLineAtom);
    if (get(gameEvalAtom) && reviewed && !reviewStillValid(reviewed, tree)) {
      set(gameEvalAtom, undefined);
      set(reviewedLineAtom, undefined);
    }
  }
);

/**
 * Loads a new game: the tree, the cursor at the start, a review if one was
 * saved with it, and a review request otherwise.
 */
export const loadTreeAtom = atom(
  null,
  (
    _get,
    set,
    params: { tree: GameTree; nodeId?: NodeId; gameEval?: GameEval }
  ) => {
    set(treeAtom, params.tree);
    set(cursorAtom, params.nodeId ?? ROOT_ID);
    set(gameLoadedAtom, true);
    set(gameEvalAtom, params.gameEval);
    set(evaluationProgressAtom, 0);
    if (params.gameEval) {
      set(reviewedLineAtom, {
        rootFen: params.tree.root.fen,
        key: mainLineKey(params.tree),
      });
    } else {
      set(reviewedLineAtom, undefined);
    }
    set(reviewRequestedAtom, !params.gameEval);
  }
);

// chess.js views

let mainLineCache:
  | { key: string; headers: GameTree["headers"]; rootFen: string; game: Chess }
  | undefined;

const resolve = (action: SetStateAction<Chess>, current: Chess): Chess =>
  typeof action === "function" ? action(current) : action;

/**
 * The main line as a chess.js game. The same object is returned while the
 * main line and headers stay the same, so adding variations does not wake
 * every reader. Writing a game replaces the tree with it.
 */
export const gameAtom = atom(
  (get) => {
    const tree = get(treeAtom);
    const key = mainLineKey(tree);
    if (
      mainLineCache &&
      mainLineCache.key === key &&
      mainLineCache.headers === tree.headers &&
      mainLineCache.rootFen === tree.root.fen
    ) {
      return mainLineCache.game;
    }
    const game = chessForMainLine(tree);
    mainLineCache = {
      key,
      headers: tree.headers,
      rootFen: tree.root.fen,
      game,
    };
    return game;
  },
  (get, set, action: SetStateAction<Chess>) => {
    const chess = resolve(action, get(gameAtom));
    const tree = treeFromChess(chess);
    set(treeAtom, tree);
    set(cursorAtom, ROOT_ID);
    set(gameEvalAtom, undefined);
    set(reviewedLineAtom, undefined);
    // A game with players counts as loaded; a bare line is free analysis.
    const white = chess.getHeaders().White;
    set(gameLoadedAtom, !!white && white !== "?");
  }
);

/**
 * The line from the start to the cursor as a chess.js game, what the board
 * shows. Writing a game from the same start follows or adds moves and puts
 * the cursor on its last move; a game from another start replaces the tree.
 */
let boardCache:
  | {
      cursor: NodeId;
      rootFen: string;
      headers: GameTree["headers"];
      game: Chess;
    }
  | undefined;

export const boardAtom = atom(
  (get) => {
    const tree = get(treeAtom);
    const cursor = get(cursorAtom);
    // Ids are move paths: the same id from the same start is the same line,
    // so comment edits elsewhere do not wake the board and the engine.
    if (
      boardCache &&
      boardCache.cursor === cursor &&
      boardCache.rootFen === tree.root.fen &&
      boardCache.headers === tree.headers &&
      getNode(tree, cursor)
    ) {
      return boardCache.game;
    }
    const game = chessAtNode(tree, getNode(tree, cursor) ? cursor : ROOT_ID);
    boardCache = {
      cursor,
      rootFen: tree.root.fen,
      headers: tree.headers,
      game,
    };
    return game;
  },
  (get, set, action: SetStateAction<Chess>) => {
    const chess = resolve(action, get(boardAtom));
    const result = applyChessToTree(get(treeAtom), chess);
    if (result.replaced) {
      set(treeAtom, result.tree);
      set(cursorAtom, result.nodeId);
      set(gameEvalAtom, undefined);
      set(reviewedLineAtom, undefined);
      return;
    }
    set(setTreeAtom, result);
  }
);

/** End of the main line, for "last position". */
export const mainLineEndAtom = atom((get) => mainLineEndId(get(treeAtom)));

export const currentPositionAtom = atom<CurrentPosition>({});
export const boardOrientationAtom = atom<boolean>(true);
export const showBestMoveArrowAtom = atom<boolean>(true);
export const showPlayerMoveIconAtom = atom<boolean>(true);

export const engineNameAtom = atom<EngineName>(DEFAULT_ENGINE);
export const engineDepthAtom = atom<number>(14);
export const engineMultiPvAtom = atom<number>(3);
export const engineWorkersNbAtom = atomWithStorage(
  "engineWorkersNb",
  getRecommendedWorkersNb()
);
export const evaluationProgressAtom = atom<number>(0);

/** Evaluations by FEN, kept in memory for this page only. */
export const savedEvalsAtom = atom<SavedEvals>({});

/** The move whose comment is open in the inline editor. */
export const commentEditorAtom = atom<NodeId | undefined>(undefined);

interface TreeSnapshot {
  tree: GameTree;
  cursor: NodeId;
  gameEval?: GameEval;
  reviewed?: { rootFen: string; key: string };
}

/** A short message over the move list, with an undo when one is kept. */
export const treeNoticeAtom = atom<
  { message: string; undo?: TreeSnapshot } | undefined
>(undefined);

/**
 * Applies an edit from the move menu. An undoable edit keeps the state
 * before it (review included) so the notice can offer to restore it.
 */
export const editTreeAtom = atom(
  null,
  (
    get,
    set,
    edit: {
      tree: GameTree;
      nodeId?: NodeId;
      message?: string;
      undoable?: boolean;
    }
  ) => {
    const before: TreeSnapshot = {
      tree: get(treeAtom),
      cursor: get(cursorAtom),
      gameEval: get(gameEvalAtom),
      reviewed: get(reviewedLineAtom),
    };
    set(setTreeAtom, { tree: edit.tree, nodeId: edit.nodeId });
    const reviewLost = !!before.gameEval && !get(gameEvalAtom);
    if (edit.message || reviewLost) {
      set(treeNoticeAtom, {
        message: reviewLost
          ? `${edit.message ?? "Main line changed"}. The review was for the old main line`
          : (edit.message as string),
        undo: edit.undoable || reviewLost ? before : undefined,
      });
    }
  }
);

/** Restores the state kept by the last undoable edit. */
export const undoTreeEditAtom = atom(null, (get, set) => {
  const snapshot = get(treeNoticeAtom)?.undo;
  if (!snapshot) return;
  set(treeAtom, snapshot.tree);
  set(cursorAtom, snapshot.cursor);
  set(gameEvalAtom, snapshot.gameEval);
  set(reviewedLineAtom, snapshot.reviewed);
  set(treeNoticeAtom, { message: "Restored" });
});
