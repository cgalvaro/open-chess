import { describe, expect, it } from "vitest";
import { NodeNotFoundError } from "./errors";
import {
  countMoves,
  firstId,
  getLineFens,
  getLineMoves,
  getMainLine,
  getMainLineFens,
  getMainLineMoves,
  getPath,
  isOnMainLine,
  lastId,
  mainLineEndId,
  mainLineIdAt,
  mainLineIndex,
  nextId,
  nextSiblingId,
  previousId,
  previousSiblingId,
  walkTree,
} from "./navigation";
import { STARTING_FEN } from "./position";
import { addLine, createTree } from "./tree";
import { ROOT_ID } from "./types";

const sample = () => {
  let tree = addLine(createTree(), ROOT_ID, ["e4", "e5", "Nf3", "Nc6"]).tree;
  tree = addLine(tree, "/e2e4", ["c5", "Nf3", "d6"]).tree;
  tree = addLine(tree, "/e2e4", ["e6"]).tree;
  return tree;
};

describe("cursor moves", () => {
  it("moves forward and back", () => {
    const tree = sample();
    expect(nextId(tree, ROOT_ID)).toBe("/e2e4");
    expect(nextId(tree, "/e2e4")).toBe("/e2e4/e7e5");
    expect(nextId(tree, "/e2e4/c7c5")).toBe("/e2e4/c7c5/g1f3");
    expect(nextId(tree, "/e2e4/e7e5/g1f3/b8c6")).toBeUndefined();
    expect(previousId(tree, "/e2e4/c7c5")).toBe("/e2e4");
    expect(previousId(tree, "/e2e4")).toBe(ROOT_ID);
    expect(previousId(tree, ROOT_ID)).toBeUndefined();
    expect(firstId()).toBe(ROOT_ID);
  });

  it("goes to the end of the current line", () => {
    const tree = sample();
    expect(lastId(tree, ROOT_ID)).toBe("/e2e4/e7e5/g1f3/b8c6");
    expect(lastId(tree, "/e2e4/c7c5")).toBe("/e2e4/c7c5/g1f3/d7d6");
    expect(lastId(tree, "/e2e4/e7e6")).toBe("/e2e4/e7e6");
    expect(mainLineEndId(tree)).toBe("/e2e4/e7e5/g1f3/b8c6");
    expect(mainLineEndId(createTree())).toBe(ROOT_ID);
  });

  it("switches between sibling variations", () => {
    const tree = sample();
    expect(nextSiblingId(tree, "/e2e4/e7e5")).toBe("/e2e4/c7c5");
    expect(nextSiblingId(tree, "/e2e4/c7c5")).toBe("/e2e4/e7e6");
    expect(nextSiblingId(tree, "/e2e4/e7e6")).toBeUndefined();
    expect(previousSiblingId(tree, "/e2e4/e7e6")).toBe("/e2e4/c7c5");
    expect(previousSiblingId(tree, "/e2e4/e7e5")).toBeUndefined();
    expect(nextSiblingId(tree, ROOT_ID)).toBeUndefined();
    expect(nextSiblingId(tree, "/e2e4")).toBeUndefined();
  });

  it("throws on unknown ids", () => {
    const tree = sample();
    expect(() => nextId(tree, "/d2d4")).toThrow(NodeNotFoundError);
    expect(() => previousId(tree, "/d2d4")).toThrow(NodeNotFoundError);
    expect(() => nextSiblingId(tree, "/e2e4/d7d5")).toThrow(NodeNotFoundError);
    expect(() => getPath(tree, "/e2e4/d7d5")).toThrow(NodeNotFoundError);
  });
});

describe("lines", () => {
  it("extracts the main line", () => {
    const tree = sample();
    expect(getMainLine(tree).map((n) => n.id)).toEqual([
      ROOT_ID,
      "/e2e4",
      "/e2e4/e7e5",
      "/e2e4/e7e5/g1f3",
      "/e2e4/e7e5/g1f3/b8c6",
    ]);
    expect(getMainLineMoves(tree).map((m) => m.uci)).toEqual([
      "e2e4",
      "e7e5",
      "g1f3",
      "b8c6",
    ]);
    const fens = getMainLineFens(tree);
    expect(fens).toHaveLength(5);
    expect(fens[0]).toBe(STARTING_FEN);
  });

  it("extracts the line to any node", () => {
    const tree = sample();
    expect(getLineMoves(tree, "/e2e4/c7c5/g1f3").map((m) => m.san)).toEqual([
      "e4",
      "c5",
      "Nf3",
    ]);
    expect(getLineFens(tree, "/e2e4/c7c5/g1f3")).toHaveLength(4);
    expect(getLineMoves(tree, ROOT_ID)).toEqual([]);
    expect(getPath(tree, ROOT_ID)).toEqual([tree.root]);
  });

  it("maps main line nodes to indices", () => {
    const tree = sample();
    expect(isOnMainLine(tree, ROOT_ID)).toBe(true);
    expect(isOnMainLine(tree, "/e2e4/e7e5/g1f3")).toBe(true);
    expect(isOnMainLine(tree, "/e2e4/c7c5/g1f3")).toBe(false);
    expect(mainLineIndex(tree, ROOT_ID)).toBe(0);
    expect(mainLineIndex(tree, "/e2e4/e7e5/g1f3")).toBe(3);
    expect(mainLineIndex(tree, "/e2e4/c7c5")).toBeUndefined();
    expect(mainLineIdAt(tree, 2)).toBe("/e2e4/e7e5");
    expect(mainLineIdAt(tree, 9)).toBeUndefined();
  });

  it("walks every node in PGN order", () => {
    const tree = sample();
    const ids: string[] = [];
    walkTree(tree, (node) => ids.push(node.id));
    expect(ids).toEqual([
      ROOT_ID,
      "/e2e4",
      "/e2e4/e7e5",
      "/e2e4/e7e5/g1f3",
      "/e2e4/e7e5/g1f3/b8c6",
      "/e2e4/c7c5",
      "/e2e4/c7c5/g1f3",
      "/e2e4/c7c5/g1f3/d7d6",
      "/e2e4/e7e6",
    ]);
    expect(countMoves(tree)).toBe(8);
  });
});
