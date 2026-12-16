import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import {
  applyChessToTree,
  linePgn,
  loadTree,
  mainLineKey,
  neighbourLineId,
  reviewStillValid,
  treeFromLink,
} from "./adapters";
import { chessAtNode } from "./chessjs";
import { getMainLineMoves, mainLineEndId } from "./navigation";
import { parsePgn, writePgn } from "./pgn";
import { addLine, createTree, getNode, makeMainLine, playMove } from "./tree";
import { ROOT_ID } from "./types";

const ANNOTATED =
  '[Event "Test"]\n[White "A"]\n[Black "B"]\n[Result "*"]\n\n' +
  "1. e4 {King pawn} e5 (1... c5 2. Nf3 (2. Nc3 Nc6) d6) 2. Nf3 Nc6 *";

describe("loadTree", () => {
  it("keeps variations and comments", () => {
    const tree = loadTree(ANNOTATED);
    expect(getNode(tree, "/e2e4")?.comment).toBe("King pawn");
    expect(getNode(tree, "/e2e4/c7c5/g1f3/d7d6")).toBeDefined();
    expect(getNode(tree, "/e2e4/c7c5/b1c3/b8c6")).toBeDefined();
    expect(tree.headers.White).toBe("A");
  });

  it("reads a game saved by chess.js before the tree existed", () => {
    const chess = new Chess();
    chess.setHeader("White", "Old");
    chess.move("d4");
    chess.setComment("Queen pawn");
    chess.move("d5");
    const tree = loadTree(chess.pgn());
    expect(getMainLineMoves(tree).map((m) => m.san)).toEqual(["d4", "d5"]);
    expect(getNode(tree, "/d2d4")?.comment).toBe("Queen pawn");
    expect(tree.headers.White).toBe("Old");
  });

  it("round trips the full tree through writePgn", () => {
    const tree = loadTree(ANNOTATED);
    expect(loadTree(writePgn(tree))).toEqual(tree);
  });

  it("throws on text that is not a game", () => {
    expect(() => loadTree("1. e4 Ke7 Kxe8")).toThrow();
  });
});

describe("applyChessToTree", () => {
  const base = loadTree("1. e4 e5 2. Nf3 Nc6 *");

  it("follows existing moves without changing the tree", () => {
    const chess = chessAtNode(base, "/e2e4/e7e5");
    const result = applyChessToTree(base, chess);
    expect(result.tree).toBe(base);
    expect(result.nodeId).toBe("/e2e4/e7e5");
    expect(result.replaced).toBe(false);
  });

  it("turns a different move into a variation", () => {
    const chess = chessAtNode(base, "/e2e4/e7e5");
    chess.move("Bc4");
    const result = applyChessToTree(base, chess);
    expect(result.nodeId).toBe("/e2e4/e7e5/f1c4");
    expect(getMainLineMoves(result.tree).map((m) => m.san)).toEqual([
      "e4",
      "e5",
      "Nf3",
      "Nc6",
    ]);
    expect(getNode(result.tree, "/e2e4/e7e5")?.children).toHaveLength(2);
  });

  it("moves the cursor back on an undo and to the root on a reset", () => {
    const chess = chessAtNode(base, "/e2e4/e7e5/g1f3");
    chess.undo();
    expect(applyChessToTree(base, chess).nodeId).toBe("/e2e4/e7e5");
    expect(applyChessToTree(base, new Chess()).nodeId).toBe(ROOT_ID);
  });

  it("replaces the tree for another starting position", () => {
    const fen = "4k3/8/8/8/8/8/4K3/7R w - - 0 1";
    const chess = new Chess(fen);
    chess.move("Rh8+");
    const result = applyChessToTree(base, chess);
    expect(result.replaced).toBe(true);
    expect(result.tree.root.fen).toBe(fen);
    expect(result.nodeId).toBe(mainLineEndId(result.tree));
  });
});

describe("review validity", () => {
  const tree = loadTree("1. e4 e5 2. Nf3 *");
  const reviewed = { rootFen: tree.root.fen, key: mainLineKey(tree) };

  it("keys the main line", () => {
    expect(reviewed.key).toBe("e2e4 e7e5 g1f3");
  });

  it("survives variations and a longer main line", () => {
    const withVariation = playMove(tree, "/e2e4", "c5").tree;
    expect(reviewStillValid(reviewed, withVariation)).toBe(true);
    const longer = playMove(tree, "/e2e4/e7e5/g1f3", "Nc6").tree;
    expect(reviewStillValid(reviewed, longer)).toBe(true);
  });

  it("is lost when a variation becomes the main line", () => {
    const { tree: branched, nodeId } = playMove(tree, "/e2e4", "c5");
    expect(reviewStillValid(reviewed, makeMainLine(branched, nodeId))).toBe(
      false
    );
  });

  it("does not match a line that only shares a prefix of a move", () => {
    const other = { rootFen: tree.root.fen, key: "e2e4 e7e5 g1f" };
    expect(reviewStillValid(other, tree)).toBe(false);
  });
});

describe("linePgn", () => {
  it("writes one line through a variation without siblings", () => {
    const tree = loadTree(ANNOTATED);
    const pgn = linePgn(tree, "/e2e4/c7c5");
    const line = parsePgn(pgn);
    expect(getMainLineMoves(line).map((m) => m.san)).toEqual([
      "e4",
      "c5",
      "Nf3",
      "d6",
    ]);
    expect(getNode(line, "/e2e4")?.children).toHaveLength(1);
    expect(getNode(line, "/e2e4")?.comment).toBe("King pawn");
    expect(pgn).not.toContain("(");
  });
});

describe("treeFromLink", () => {
  it("returns undefined without parameters", () => {
    expect(treeFromLink({})).toBeUndefined();
  });

  it("opens a PGN at the end of its main line", () => {
    const link = treeFromLink({ pgn: "1. e4 c6 2. d4 d5" });
    expect(link?.nodeId).toBe("/e2e4/c7c6/d2d4/d7d5");
  });

  it("opens a FEN with no moves at the root", () => {
    const fen =
      "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";
    const link = treeFromLink({ fen });
    expect(link?.tree.root.fen).toBe(fen);
    expect(link?.nodeId).toBe(ROOT_ID);
  });

  it("plays explorer style moves and honours ply", () => {
    const link = treeFromLink({ moves: "e4,c6,d4", ply: "1" });
    expect(getMainLineMoves(link!.tree).map((m) => m.san)).toEqual([
      "e4",
      "c6",
      "d4",
    ]);
    expect(link?.nodeId).toBe("/e2e4");
  });

  it("throws on an illegal line", () => {
    expect(() => treeFromLink({ moves: "e4,e4" })).toThrow();
  });

  it("builds trees addLine can extend", () => {
    const link = treeFromLink({ fen: createTree().root.fen, moves: "e2e4" });
    expect(addLine(link!.tree, link!.nodeId, ["e7e5"]).nodeId).toBe(
      "/e2e4/e7e5"
    );
  });
});

describe("neighbourLineId", () => {
  const tree = loadTree("1. e4 e5 (1... c5 2. Nf3 d6) (1... e6) 2. Nf3 Nc6 *");

  it("switches between alternatives to the same move", () => {
    expect(neighbourLineId(tree, "/e2e4/e7e5", 1)).toBe("/e2e4/c7c5");
    expect(neighbourLineId(tree, "/e2e4/c7c5", 1)).toBe("/e2e4/e7e6");
    expect(neighbourLineId(tree, "/e2e4/e7e6", 1)).toBeUndefined();
    expect(neighbourLineId(tree, "/e2e4/c7c5", -1)).toBe("/e2e4/e7e5");
  });

  it("uses the branch point of the line from deeper moves", () => {
    expect(neighbourLineId(tree, "/e2e4/c7c5/g1f3/d7d6", 1)).toBe("/e2e4/e7e6");
    expect(neighbourLineId(tree, "/e2e4/e7e5/g1f3/b8c6", 1)).toBe("/e2e4/c7c5");
  });

  it("moves out to the enclosing branch when a branch is exhausted", () => {
    expect(neighbourLineId(tree, "/e2e4/c7c5/g1f3/d7d6", -1)).toBe(
      "/e2e4/e7e5"
    );
    const nested = loadTree("1. e4 e5 (1... c5 2. Nf3 (2. Nc3)) 2. Nf3 *");
    expect(neighbourLineId(nested, "/e2e4/c7c5/g1f3", -1)).toBe("/e2e4/e7e5");
    expect(neighbourLineId(nested, "/e2e4/c7c5/b1c3", 1)).toBeUndefined();
  });

  it("returns undefined for a line without branches", () => {
    const flat = loadTree("1. d4 d5 *");
    expect(neighbourLineId(flat, "/d2d4/d7d5", 1)).toBeUndefined();
    expect(neighbourLineId(flat, ROOT_ID, -1)).toBeUndefined();
  });
});
