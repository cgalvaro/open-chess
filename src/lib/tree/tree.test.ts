import { describe, expect, it } from "vitest";
import {
  IllegalMoveError,
  InvalidFenError,
  NodeNotFoundError,
  TreeError,
} from "./errors";
import { setMoveAssessment, nagToGlyph } from "./nag";
import { getMainLineMoves, getPath } from "./navigation";
import { STARTING_FEN, plyFromFen } from "./position";
import {
  addLine,
  childId,
  createTree,
  cursorAfterDelete,
  deleteChildren,
  deleteNode,
  getNode,
  isSameOrDescendant,
  makeMainLine,
  parentIdOf,
  playMove,
  promoteVariation,
  requireNode,
  setComment,
  setHeader,
  setNags,
  setResult,
  setStartingComment,
} from "./tree";
import { GameTree, ROOT_ID } from "./types";

const line = (tree: GameTree, id: string) =>
  getPath(tree, id)
    .slice(1)
    .map((n) => n.move?.san)
    .join(" ");

const childSans = (tree: GameTree, id: string) =>
  requireNode(tree, id).children.map((c) => c.move?.san);

/** 1. e4 e5 2. Nf3 with variations 1... c5 2. Nf3 and 1... e6. */
const sample = () => {
  let tree = addLine(createTree(), ROOT_ID, ["e4", "e5", "Nf3"]).tree;
  tree = addLine(tree, "/e2e4", ["c5", "Nf3"]).tree;
  tree = addLine(tree, "/e2e4", ["e6"]).tree;
  return tree;
};

describe("ids", () => {
  it("builds and splits paths", () => {
    expect(childId(ROOT_ID, "e2e4")).toBe("/e2e4");
    expect(childId("/e2e4", "e7e5")).toBe("/e2e4/e7e5");
    expect(parentIdOf("/e2e4/e7e5")).toBe("/e2e4");
    expect(parentIdOf("/e2e4")).toBe(ROOT_ID);
    expect(parentIdOf(ROOT_ID)).toBeUndefined();
    expect(isSameOrDescendant("/e2e4/e7e5", "/e2e4")).toBe(true);
    expect(isSameOrDescendant("/e2e4", "/e2e4")).toBe(true);
    expect(isSameOrDescendant("/e2e3", "/e2e4")).toBe(false);
    expect(isSameOrDescendant("/e2e4x", "/e2e4")).toBe(false);
    expect(isSameOrDescendant("/d2d4", ROOT_ID)).toBe(true);
  });
});

describe("createTree", () => {
  it("starts from the standard position", () => {
    const tree = createTree();
    expect(tree.root).toEqual({
      id: ROOT_ID,
      ply: 0,
      fen: STARTING_FEN,
      nags: [],
      children: [],
    });
    expect(tree.headers).toEqual({});
    expect(tree.result).toBe("*");
  });

  it("accepts a FEN and adds SetUp and FEN headers", () => {
    const fen = "4k3/8/8/8/8/8/4P3/4K3 b - - 0 42";
    const tree = createTree(fen, { Event: "x" });
    expect(tree.root.ply).toBe(83);
    expect(tree.headers).toEqual({ Event: "x", SetUp: "1", FEN: fen });
  });

  it("rejects an invalid FEN", () => {
    expect(() => createTree("nope")).toThrow(InvalidFenError);
    expect(() => createTree("nope")).toThrow(TreeError);
  });

  it("computes ply from FEN counters", () => {
    expect(plyFromFen(STARTING_FEN)).toBe(0);
    expect(plyFromFen("8/8/8/8/8/8/8/K6k b - - 0 1")).toBe(1);
    expect(plyFromFen("8/8/8/8/8/8/8/K6k w - - 0 10")).toBe(18);
  });
});

describe("playMove", () => {
  it("adds the first move as main continuation with full move data", () => {
    const { tree, nodeId } = playMove(createTree(), ROOT_ID, "e4");
    expect(nodeId).toBe("/e2e4");
    expect(getNode(tree, nodeId)).toEqual({
      id: "/e2e4",
      ply: 1,
      fen: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
      move: { san: "e4", uci: "e2e4", from: "e2", to: "e4" },
      nags: [],
      children: [],
    });
  });

  it("accepts SAN, UCI and objects", () => {
    let tree = createTree();
    tree = playMove(tree, ROOT_ID, "Nf3").tree;
    tree = playMove(tree, ROOT_ID, "d2d4").tree;
    tree = playMove(tree, ROOT_ID, { from: "c2", to: "c4" }).tree;
    expect(childSans(tree, ROOT_ID)).toEqual(["Nf3", "d4", "c4"]);
  });

  it("navigates to an existing move without changing the tree", () => {
    const tree = sample();
    const result = playMove(tree, "/e2e4", "c7c5");
    expect(result.tree).toBe(tree);
    expect(result.nodeId).toBe("/e2e4/c7c5");
    const again = playMove(tree, "/e2e4", { from: "e7", to: "e5" });
    expect(again.tree).toBe(tree);
  });

  it("adds a new variation after existing children", () => {
    const tree = sample();
    const { tree: next, nodeId } = playMove(tree, "/e2e4", "d5");
    expect(nodeId).toBe("/e2e4/d7d5");
    expect(childSans(next, "/e2e4")).toEqual(["e5", "c5", "e6", "d5"]);
  });

  it("shares unchanged nodes and copies the changed path", () => {
    const tree = sample();
    const next = playMove(tree, "/e2e4/e7e5/g1f3", "Nc6").tree;
    expect(next).not.toBe(tree);
    expect(next.root).not.toBe(tree.root);
    expect(getNode(next, "/e2e4")).not.toBe(getNode(tree, "/e2e4"));
    // Siblings off the changed path are shared.
    expect(getNode(next, "/e2e4/c7c5")).toBe(getNode(tree, "/e2e4/c7c5"));
    expect(getNode(next, "/e2e4/e7e6")).toBe(getNode(tree, "/e2e4/e7e6"));
    // The old tree is untouched.
    expect(childSans(tree, "/e2e4/e7e5/g1f3")).toEqual([]);
  });

  it("handles promotion and requires the promotion piece", () => {
    const fen = "8/4P3/8/8/8/8/k7/4K3 w - - 0 1";
    let tree = createTree(fen);
    const queen = playMove(tree, ROOT_ID, "e8=Q+");
    expect(getNode(queen.tree, queen.nodeId)?.move).toEqual({
      san: "e8=Q",
      uci: "e7e8q",
      from: "e7",
      to: "e8",
      promotion: "q",
    });
    tree = playMove(queen.tree, ROOT_ID, "e7e8n").tree;
    tree = playMove(tree, ROOT_ID, {
      from: "e7",
      to: "e8",
      promotion: "R",
    }).tree;
    expect(childSans(tree, ROOT_ID)).toEqual(["e8=Q", "e8=N", "e8=R"]);
    expect(() =>
      playMove(createTree(fen), ROOT_ID, { from: "e7", to: "e8" })
    ).toThrow(IllegalMoveError);
  });

  it("handles castling and en passant", () => {
    const fen = "r3k2r/8/8/3pP3/8/8/8/R3K2R w KQkq d6 0 1";
    let tree = createTree(fen);
    tree = playMove(tree, ROOT_ID, "O-O").tree;
    tree = playMove(tree, ROOT_ID, "e1c1").tree;
    tree = playMove(tree, ROOT_ID, "exd6").tree;
    expect(requireNode(tree, ROOT_ID).children.map((c) => c.move?.uci)).toEqual(
      ["e1g1", "e1c1", "e5d6"]
    );
    const ep = requireNode(tree, "/e5d6");
    expect(ep.fen.split(" ")[0]).toBe("r3k2r/8/3P4/8/8/8/8/R3K2R");
  });

  it("throws typed errors for illegal moves and unknown nodes", () => {
    const tree = sample();
    expect(() => playMove(tree, ROOT_ID, "e5")).toThrow(IllegalMoveError);
    expect(() => playMove(tree, ROOT_ID, "e2e5")).toThrow(IllegalMoveError);
    expect(() => playMove(tree, ROOT_ID, "garbage")).toThrow(IllegalMoveError);
    expect(() => playMove(tree, "/d2d4", "d5")).toThrow(NodeNotFoundError);
    try {
      playMove(tree, ROOT_ID, "Ke2");
    } catch (error) {
      expect(error).toBeInstanceOf(IllegalMoveError);
      expect((error as IllegalMoveError).move).toBe("Ke2");
      expect((error as IllegalMoveError).fen).toBe(STARTING_FEN);
    }
  });

  it("does not merge transpositions", () => {
    let tree = addLine(createTree(), ROOT_ID, ["d4", "Nf6", "c4"]).tree;
    tree = addLine(tree, ROOT_ID, ["c4", "Nf6", "d4"]).tree;
    const a = requireNode(tree, "/d2d4/g8f6/c2c4");
    const b = requireNode(tree, "/c2c4/g8f6/d2d4");
    expect(a.fen).toBe(b.fen);
    expect(a.id).not.toBe(b.id);
    expect(childSans(tree, ROOT_ID)).toEqual(["d4", "c4"]);
  });
});

describe("addLine", () => {
  it("follows existing moves and branches where the line differs", () => {
    const tree = sample();
    const { tree: next, nodeId } = addLine(tree, "/e2e4", ["c5", "Nc3", "Nc6"]);
    expect(nodeId).toBe("/e2e4/c7c5/b1c3/b8c6");
    expect(childSans(next, "/e2e4/c7c5")).toEqual(["Nf3", "Nc3"]);
    expect(line(next, nodeId)).toBe("e4 c5 Nc3 Nc6");
  });

  it("returns the same tree when the whole line exists", () => {
    const tree = sample();
    const result = addLine(tree, ROOT_ID, ["e4", "c5", "Nf3"]);
    expect(result.tree).toBe(tree);
    expect(result.nodeId).toBe("/e2e4/c7c5/g1f3");
  });

  it("is a no-op for an empty line", () => {
    const tree = sample();
    expect(addLine(tree, "/e2e4", [])).toEqual({ tree, nodeId: "/e2e4" });
  });

  it("accepts an engine line in UCI", () => {
    const tree = sample();
    const { tree: next, nodeId } = addLine(tree, "/e2e4/e7e5", [
      "f1c4",
      "g8f6",
      "d2d3",
    ]);
    expect(line(next, nodeId)).toBe("e4 e5 Bc4 Nf6 d3");
    expect(childSans(next, "/e2e4/e7e5")).toEqual(["Nf3", "Bc4"]);
  });

  it("leaves the tree untouched when a later move is illegal", () => {
    const tree = sample();
    expect(() => addLine(tree, ROOT_ID, ["d4", "d5", "d5"])).toThrow(
      IllegalMoveError
    );
    expect(childSans(tree, ROOT_ID)).toEqual(["e4"]);
  });
});

describe("promoteVariation and makeMainLine", () => {
  it("is a no-op on the main line", () => {
    const tree = sample();
    expect(promoteVariation(tree, "/e2e4/e7e5/g1f3")).toBe(tree);
    expect(makeMainLine(tree, "/e2e4/e7e5/g1f3")).toBe(tree);
    expect(promoteVariation(tree, ROOT_ID)).toBe(tree);
    expect(makeMainLine(tree, ROOT_ID)).toBe(tree);
  });

  it("moves a variation one step up", () => {
    const tree = sample();
    const once = promoteVariation(tree, "/e2e4/e7e6");
    expect(childSans(once, "/e2e4")).toEqual(["e5", "e6", "c5"]);
    const twice = promoteVariation(once, "/e2e4/e7e6");
    expect(childSans(twice, "/e2e4")).toEqual(["e6", "e5", "c5"]);
    // Node ids are stable.
    expect(getNode(twice, "/e2e4/e7e6")?.ply).toBe(2);
  });

  it("promotes from a node deep inside a variation", () => {
    const tree = sample();
    const next = promoteVariation(tree, "/e2e4/c7c5/g1f3");
    expect(childSans(next, "/e2e4")).toEqual(["c5", "e5", "e6"]);
  });

  it("promotes the deepest branch point first", () => {
    let tree = sample();
    tree = addLine(tree, "/e2e4/c7c5", ["Nc3"]).tree;
    const once = promoteVariation(tree, "/e2e4/c7c5/b1c3");
    expect(childSans(once, "/e2e4/c7c5")).toEqual(["Nc3", "Nf3"]);
    expect(childSans(once, "/e2e4")).toEqual(["e5", "c5", "e6"]);
  });

  it("makes a nested variation the main line in one call", () => {
    let tree = sample();
    tree = addLine(tree, "/e2e4/c7c5", ["Nc3"]).tree;
    const next = makeMainLine(tree, "/e2e4/c7c5/b1c3");
    expect(getMainLineMoves(next).map((m) => m.san)).toEqual([
      "e4",
      "c5",
      "Nc3",
    ]);
    expect(childSans(next, "/e2e4")).toEqual(["c5", "e5", "e6"]);
    expect(childSans(next, "/e2e4/c7c5")).toEqual(["Nc3", "Nf3"]);
  });

  it("throws for unknown nodes", () => {
    expect(() => promoteVariation(sample(), "/a2a3")).toThrow(
      NodeNotFoundError
    );
  });
});

describe("deleteNode", () => {
  it("deletes a node with its subtree", () => {
    const tree = sample();
    const next = deleteNode(tree, "/e2e4/c7c5");
    expect(childSans(next, "/e2e4")).toEqual(["e5", "e6"]);
    expect(getNode(next, "/e2e4/c7c5/g1f3")).toBeUndefined();
    expect(getNode(tree, "/e2e4/c7c5/g1f3")).toBeDefined();
  });

  it("deleting the main child promotes the next variation", () => {
    const next = deleteNode(sample(), "/e2e4/e7e5");
    expect(childSans(next, "/e2e4")).toEqual(["c5", "e6"]);
    expect(getMainLineMoves(next).map((m) => m.san)).toEqual([
      "e4",
      "c5",
      "Nf3",
    ]);
  });

  it("deletes the root's only child", () => {
    const next = deleteNode(sample(), "/e2e4");
    expect(next.root.children).toEqual([]);
    expect(getMainLineMoves(next)).toEqual([]);
  });

  it("refuses to delete the root and unknown nodes", () => {
    expect(() => deleteNode(sample(), ROOT_ID)).toThrow(TreeError);
    expect(() => deleteNode(sample(), "/d2d4")).toThrow(NodeNotFoundError);
  });

  it("moves the cursor out of a deleted subtree", () => {
    expect(cursorAfterDelete("/e2e4/c7c5/g1f3", "/e2e4/c7c5")).toBe("/e2e4");
    expect(cursorAfterDelete("/e2e4/c7c5", "/e2e4/c7c5")).toBe("/e2e4");
    expect(cursorAfterDelete("/e2e4", "/e2e4")).toBe(ROOT_ID);
    expect(cursorAfterDelete("/e2e4/e7e5", "/e2e4/c7c5")).toBe("/e2e4/e7e5");
    expect(cursorAfterDelete(ROOT_ID, "/e2e4")).toBe(ROOT_ID);
  });

  it("deletes the rest of a line", () => {
    const tree = sample();
    const next = deleteChildren(tree, "/e2e4");
    expect(childSans(next, "/e2e4")).toEqual([]);
    expect(deleteChildren(next, "/e2e4")).toBe(next);
  });
});

describe("annotations", () => {
  it("sets and clears comments", () => {
    const tree = sample();
    const a = setComment(tree, "/e2e4", "  best by test ");
    expect(getNode(a, "/e2e4")?.comment).toBe("best by test");
    expect(setComment(a, "/e2e4", "best by test")).toBe(a);
    const b = setComment(a, "/e2e4", "");
    expect(getNode(b, "/e2e4")).not.toHaveProperty("comment");
    expect(setComment(tree, "/e2e4", undefined)).toBe(tree);
    const root = setComment(tree, ROOT_ID, "intro");
    expect(root.root.comment).toBe("intro");
  });

  it("sets starting comments", () => {
    const tree = setStartingComment(sample(), "/e2e4/c7c5", "Sicilian:");
    expect(getNode(tree, "/e2e4/c7c5")?.startingComment).toBe("Sicilian:");
  });

  it("sets NAGs without duplicates", () => {
    const tree = sample();
    const next = setNags(tree, "/e2e4", [1, 1, 14, 0, 300, 2.5]);
    expect(getNode(next, "/e2e4")?.nags).toEqual([1, 14]);
    expect(setNags(next, "/e2e4", [1, 14])).toBe(next);
    expect(() => setNags(tree, ROOT_ID, [1])).toThrow(TreeError);
  });

  it("replaces the move assessment and keeps other NAGs", () => {
    let tree = setNags(sample(), "/e2e4", [2, 14]);
    tree = setMoveAssessment(tree, "/e2e4", 3);
    expect(getNode(tree, "/e2e4")?.nags).toEqual([3, 14]);
    tree = setMoveAssessment(tree, "/e2e4", undefined);
    expect(getNode(tree, "/e2e4")?.nags).toEqual([14]);
    expect(nagToGlyph(3)).toBe("!!");
    expect(nagToGlyph(16)).toBe("±");
    expect(nagToGlyph(200)).toBe("$200");
  });
});

describe("headers and result", () => {
  it("sets and removes headers", () => {
    let tree = setHeader(createTree(), "White", "Me");
    expect(tree.headers.White).toBe("Me");
    tree = setHeader(tree, "White", undefined);
    expect(tree.headers).toEqual({});
  });

  it("keeps Result and result in sync", () => {
    let tree = setResult(createTree(), "1-0");
    expect(tree.result).toBe("1-0");
    expect(tree.headers.Result).toBe("1-0");
    expect(setResult(tree, "1-0")).toBe(tree);
    tree = setHeader(tree, "Result", "0-1");
    expect(tree.result).toBe("0-1");
    tree = setHeader(tree, "Result", "bogus");
    expect(tree.result).toBe("*");
  });
});
