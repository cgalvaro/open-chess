import { Chess } from "chess.js";
import { createStore } from "jotai";
import { describe, expect, it } from "vitest";
import {
  addLine,
  createTree,
  loadTree,
  makeMainLine,
  mainLineKey,
  ROOT_ID,
  setComment,
} from "@/lib/tree";
import { EngineName } from "@/types/enums";
import type { GameEval } from "@/types/eval";
import {
  boardAtom,
  boardOrientationAtom,
  currentNodeAtom,
  cursorAtom,
  editTreeAtom,
  engineDepthAtom,
  engineMultiPvAtom,
  engineNameAtom,
  evaluationProgressAtom,
  gameAtom,
  gameEvalAtom,
  gameLoadedAtom,
  loadTreeAtom,
  mainLineEndAtom,
  markReviewedAtom,
  reviewedLineAtom,
  reviewRequestedAtom,
  savedEvalsAtom,
  setTreeAtom,
  treeAtom,
  treeNoticeAtom,
  undoTreeEditAtom,
} from "./states";

const START = createTree().root.fen;

const someEval = (): GameEval => ({
  positions: [],
  accuracy: { white: 90, black: 80 },
  settings: {
    engine: EngineName.Stockfish18Lite,
    depth: 14,
    multiPv: 3,
    date: "2026-01-01",
  },
});

/** A store with a reviewed main line 1. e4 e5 2. Nf3. */
const reviewedStore = () => {
  const store = createStore();
  const tree = loadTree("1. e4 e5 2. Nf3 *");
  const gameEval = someEval();
  store.set(loadTreeAtom, { tree, gameEval });
  return { store, tree, gameEval };
};

describe("initial values", () => {
  it("match the spec", () => {
    const store = createStore();
    expect(store.get(cursorAtom)).toBe(ROOT_ID);
    expect(store.get(currentNodeAtom)).toBe(store.get(treeAtom).root);
    expect(store.get(gameLoadedAtom)).toBe(false);
    expect(store.get(reviewRequestedAtom)).toBe(false);
    expect(store.get(reviewedLineAtom)).toBeUndefined();
    expect(store.get(gameEvalAtom)).toBeUndefined();
    expect(store.get(boardOrientationAtom)).toBe(true);
    expect(store.get(engineNameAtom)).toBe(EngineName.Stockfish18Lite);
    expect(store.get(engineDepthAtom)).toBe(14);
    expect(store.get(engineMultiPvAtom)).toBe(3);
    expect(store.get(evaluationProgressAtom)).toBe(0);
    expect(store.get(savedEvalsAtom)).toEqual({});
    expect(store.get(treeNoticeAtom)).toBeUndefined();
    expect(store.get(mainLineEndAtom)).toBe(ROOT_ID);
  });
});

describe("setTreeAtom", () => {
  it("keeps the cursor when it exists, falls back to the root otherwise", () => {
    const store = createStore();
    const tree = loadTree("1. e4 e5 *");
    store.set(setTreeAtom, { tree, nodeId: "/e2e4/e7e5" });
    expect(store.get(cursorAtom)).toBe("/e2e4/e7e5");
    store.set(setTreeAtom, { tree: loadTree("1. e4 e5 2. Nf3 *") });
    expect(store.get(cursorAtom)).toBe("/e2e4/e7e5");
    store.set(setTreeAtom, { tree: loadTree("1. d4 *") });
    expect(store.get(cursorAtom)).toBe(ROOT_ID);
    store.set(setTreeAtom, { tree, nodeId: "/nowhere" });
    expect(store.get(cursorAtom)).toBe(ROOT_ID);
  });

  it("drops a review that no longer matches, keeps one that still does", () => {
    const { store, tree } = reviewedStore();
    const { tree: withVariation } = addLine(tree, ROOT_ID, ["d2d4"]);
    store.set(setTreeAtom, { tree: withVariation });
    expect(store.get(gameEvalAtom)).toBeDefined();
    store.set(setTreeAtom, { tree: makeMainLine(withVariation, "/d2d4") });
    expect(store.get(gameEvalAtom)).toBeUndefined();
    expect(store.get(reviewedLineAtom)).toBeUndefined();
  });

  it("keeps a review when no reviewed line is set", () => {
    const store = createStore();
    store.set(gameEvalAtom, someEval());
    store.set(evaluationProgressAtom, 5);
    store.set(setTreeAtom, { tree: loadTree("1. d4 *") });
    expect(store.get(gameEvalAtom)).toBeDefined();
    expect(store.get(evaluationProgressAtom)).toBe(5);
  });
});

describe("loadTreeAtom", () => {
  it("with a review: marks the line reviewed and asks for no review", () => {
    const { store, tree, gameEval } = reviewedStore();
    expect(store.get(gameEvalAtom)).toBe(gameEval);
    expect(store.get(gameLoadedAtom)).toBe(true);
    expect(store.get(reviewRequestedAtom)).toBe(false);
    expect(store.get(reviewedLineAtom)).toEqual({
      rootFen: tree.root.fen,
      key: "e2e4 e7e5 g1f3",
    });
  });

  it("without a review: requests one, resets progress, cursor as given", () => {
    const store = createStore();
    store.set(evaluationProgressAtom, 40);
    store.set(gameEvalAtom, someEval());
    store.set(loadTreeAtom, {
      tree: loadTree("1. e4 e5 *"),
      nodeId: "/e2e4",
    });
    expect(store.get(cursorAtom)).toBe("/e2e4");
    expect(store.get(gameEvalAtom)).toBeUndefined();
    expect(store.get(reviewedLineAtom)).toBeUndefined();
    expect(store.get(reviewRequestedAtom)).toBe(true);
    expect(store.get(evaluationProgressAtom)).toBe(0);
  });
});

describe("markReviewedAtom", () => {
  it("records the current main line", () => {
    const store = createStore();
    store.set(setTreeAtom, { tree: loadTree("1. e4 c5 *") });
    store.set(markReviewedAtom);
    expect(store.get(reviewedLineAtom)).toEqual({
      rootFen: START,
      key: "e2e4 c7c5",
    });
  });
});

describe("gameAtom", () => {
  it("is loaded only with a White header other than ?", () => {
    const store = createStore();
    const named = new Chess();
    named.setHeader("White", "Ann");
    named.move("e4");
    store.set(gameAtom, named);
    expect(store.get(gameLoadedAtom)).toBe(true);
    expect(store.get(cursorAtom)).toBe(ROOT_ID);
    expect(store.get(gameAtom).history()).toEqual(["e4"]);

    const bare = new Chess();
    bare.move("d4");
    store.set(gameAtom, bare);
    expect(store.get(gameLoadedAtom)).toBe(false);
  });

  it("clears the review and keeps progress and the request", () => {
    const { store } = reviewedStore();
    store.set(evaluationProgressAtom, 12);
    store.set(gameAtom, (game) => {
      const next = new Chess();
      next.loadPgn(game.pgn());
      next.move("Nc6");
      return next;
    });
    expect(store.get(gameEvalAtom)).toBeUndefined();
    expect(store.get(reviewedLineAtom)).toBeUndefined();
    expect(store.get(evaluationProgressAtom)).toBe(12);
    expect(mainLineKey(store.get(treeAtom))).toBe("e2e4 e7e5 g1f3 b8c6");
  });

  it("keeps its object while only variations change", () => {
    const store = createStore();
    store.set(setTreeAtom, { tree: loadTree("1. e4 e5 *") });
    const first = store.get(gameAtom);
    const { tree } = addLine(store.get(treeAtom), ROOT_ID, ["d2d4"]);
    store.set(setTreeAtom, { tree });
    expect(store.get(gameAtom)).toBe(first);
  });
});

describe("boardAtom", () => {
  it("keeps its object on a comment edit or a variation elsewhere", () => {
    const store = createStore();
    store.set(setTreeAtom, {
      tree: loadTree("1. e4 e5 2. Nf3 *"),
      nodeId: "/e2e4/e7e5",
    });
    const board = store.get(boardAtom);
    expect(board.history()).toEqual(["e4", "e5"]);

    store.set(setTreeAtom, {
      tree: setComment(store.get(treeAtom), "/e2e4/e7e5/g1f3", "Develops"),
    });
    expect(store.get(boardAtom)).toBe(board);

    const { tree } = addLine(store.get(treeAtom), ROOT_ID, ["d2d4"]);
    store.set(setTreeAtom, { tree });
    expect(store.get(boardAtom)).toBe(board);

    store.set(cursorAtom, "/e2e4");
    expect(store.get(boardAtom)).not.toBe(board);
  });

  it("turns a written game into cursor moves and variations", () => {
    const store = createStore();
    store.set(setTreeAtom, { tree: loadTree("1. e4 e5 *") });
    const game = new Chess();
    game.move("e4");
    game.move("c5");
    store.set(boardAtom, game);
    expect(store.get(cursorAtom)).toBe("/e2e4/c7c5");
    expect(mainLineKey(store.get(treeAtom))).toBe("e2e4 e7e5");
  });

  it("replaces the tree for a new start, leaving the loaded flag", () => {
    const { store } = reviewedStore();
    const game = new Chess("8/8/4k3/8/8/4K3/8/7R w - - 0 1");
    game.move("Rh6+");
    store.set(boardAtom, game);
    expect(store.get(treeAtom).root.fen).toBe("8/8/4k3/8/8/4K3/8/7R w - - 0 1");
    expect(store.get(cursorAtom)).toBe(store.get(mainLineEndAtom));
    expect(store.get(gameEvalAtom)).toBeUndefined();
    expect(store.get(reviewedLineAtom)).toBeUndefined();
    expect(store.get(gameLoadedAtom)).toBe(true);
  });
});

describe("editTreeAtom and undoTreeEditAtom", () => {
  it("shows a plain message, with an undo only when asked", () => {
    const store = createStore();
    store.set(setTreeAtom, { tree: loadTree("1. e4 e5 *") });
    const tree = setComment(store.get(treeAtom), "/e2e4", "Best by test");
    store.set(editTreeAtom, { tree, message: "Comment saved" });
    expect(store.get(treeNoticeAtom)).toEqual({
      message: "Comment saved",
      undo: undefined,
    });
    store.set(editTreeAtom, { tree, message: "Again", undoable: true });
    expect(store.get(treeNoticeAtom)?.undo?.tree).toBe(tree);
  });

  it("leaves the notice alone without a message or a lost review", () => {
    const store = createStore();
    store.set(treeNoticeAtom, { message: "Earlier" });
    store.set(editTreeAtom, { tree: loadTree("1. e4 *") });
    expect(store.get(treeNoticeAtom)).toEqual({ message: "Earlier" });
  });

  it("explains a lost review and offers the undo, which restores it", () => {
    const { store, tree, gameEval } = reviewedStore();
    store.set(cursorAtom, "/e2e4");
    const reviewed = store.get(reviewedLineAtom);
    const { tree: withD4 } = addLine(tree, ROOT_ID, ["d2d4"]);
    store.set(editTreeAtom, {
      tree: makeMainLine(withD4, "/d2d4"),
      nodeId: "/d2d4",
    });
    expect(store.get(gameEvalAtom)).toBeUndefined();
    expect(store.get(treeNoticeAtom)?.message).toBe(
      "Main line changed. The review was for the old main line"
    );

    store.set(undoTreeEditAtom);
    expect(store.get(treeAtom)).toBe(tree);
    expect(store.get(cursorAtom)).toBe("/e2e4");
    expect(store.get(gameEvalAtom)).toBe(gameEval);
    expect(store.get(reviewedLineAtom)).toBe(reviewed);
    expect(store.get(treeNoticeAtom)).toEqual({ message: "Restored" });
  });

  it("prefixes the given message when the review is lost", () => {
    const { store, tree } = reviewedStore();
    const { tree: withD4 } = addLine(tree, ROOT_ID, ["d2d4"]);
    store.set(editTreeAtom, {
      tree: makeMainLine(withD4, "/d2d4"),
      message: "Variation promoted",
    });
    expect(store.get(treeNoticeAtom)?.message).toBe(
      "Variation promoted. The review was for the old main line"
    );
    expect(store.get(treeNoticeAtom)?.undo).toBeDefined();
  });

  it("undo does nothing without a snapshot", () => {
    const store = createStore();
    store.set(treeNoticeAtom, { message: "Plain" });
    const tree = store.get(treeAtom);
    store.set(undoTreeEditAtom);
    expect(store.get(treeAtom)).toBe(tree);
    expect(store.get(treeNoticeAtom)).toEqual({ message: "Plain" });
  });
});
