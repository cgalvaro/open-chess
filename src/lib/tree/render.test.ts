import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { countMoves } from "./navigation";
import { parsePgn } from "./pgn";
import { buildMoveList, MoveListModel } from "./render";
import { addLine, createTree, setComment } from "./tree";
import { ROOT_ID } from "./types";

/** Compact text form: one line per row, indented by depth. */
const show = (model: MoveListModel) =>
  model.rows.map(
    (row) =>
      "  ".repeat(row.depth) +
      row.moves
        .map((m) => (m.numberLabel ? `${m.numberLabel} ${m.san}` : m.san))
        .join(" ")
  );

describe("buildMoveList", () => {
  it("is empty for an empty game", () => {
    expect(buildMoveList(createTree())).toEqual({ rows: [] });
  });

  it("puts variations under the move they replace", () => {
    let tree = addLine(createTree(), ROOT_ID, ["e4", "e5", "Nf3", "Nc6"]).tree;
    tree = addLine(tree, "/e2e4", ["c5", "Nf3", "d6"]).tree;
    tree = addLine(tree, "/e2e4", ["e6"]).tree;
    const model = buildMoveList(tree);
    expect(show(model)).toEqual([
      "1. e4 e5",
      "  1... c5 2. Nf3 d6",
      "  1... e6",
      "2. Nf3 Nc6",
    ]);
    expect(model.rows.map((r) => r.key)).toEqual([
      "/e2e4@0",
      "/e2e4/c7c5@1",
      "/e2e4/e7e6@1",
      "/e2e4/e7e5/g1f3@0",
    ]);
    expect(model.rows.map((r) => r.parentId)).toEqual([
      ROOT_ID,
      "/e2e4",
      "/e2e4",
      "/e2e4/e7e5",
    ]);
    expect(model.rows.map((r) => r.isVariationStart)).toEqual([
      false,
      true,
      true,
      false,
    ]);
    expect(model.rows[0].moves.every((m) => m.isMainLine)).toBe(true);
    expect(model.rows[1].moves.some((m) => m.isMainLine)).toBe(false);
    expect(model.rows[1].moves[1]).toMatchObject({
      nodeId: "/e2e4/c7c5/g1f3",
      san: "Nf3",
      ply: 3,
      moveNumber: 2,
      isWhite: true,
      numberLabel: "2.",
    });
  });

  it("adds black move numbers after root variations and comments", () => {
    let tree = addLine(createTree(), ROOT_ID, ["e4", "e5", "Nf3"]).tree;
    tree = addLine(tree, ROOT_ID, ["d4"]).tree;
    tree = setComment(tree, "/e2e4/e7e5", "solid");
    tree = setComment(tree, ROOT_ID, "intro");
    const model = buildMoveList(tree);
    expect(model.rootComment).toBe("intro");
    expect(show(model)).toEqual(["1. e4", "  1. d4", "1... e5 2. Nf3"]);
    expect(model.rows[2].moves[0].comment).toBe("solid");

    let commented = addLine(createTree(), ROOT_ID, ["e4", "e5"]).tree;
    commented = setComment(commented, "/e2e4", "note");
    expect(show(buildMoveList(commented))).toEqual(["1. e4 1... e5"]);
  });

  it("starts a black first move with a number", () => {
    const tree = addLine(
      createTree("4k3/8/8/8/8/8/4P3/4K3 b - - 0 12"),
      ROOT_ID,
      ["Kd7", "e4"]
    ).tree;
    expect(show(buildMoveList(tree))).toEqual(["12... Kd7 13. e4"]);
  });

  it("renders deep nesting with increasing depth and covers every move", () => {
    const text = readFileSync(
      join(__dirname, "fixtures", "deep-nested.pgn"),
      "utf8"
    );
    const tree = parsePgn(text);
    const model = buildMoveList(tree);
    expect(Math.max(...model.rows.map((r) => r.depth))).toBe(8);
    const total = model.rows.reduce((sum, r) => sum + r.moves.length, 0);
    expect(total).toBe(countMoves(tree));
    const ids = model.rows.flatMap((r) => r.moves.map((m) => m.nodeId));
    expect(new Set(ids).size).toBe(ids.length);
    const keys = model.rows.map((r) => r.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(show(model).slice(0, 4)).toEqual([
      "1. e4 e5 2. Nf3",
      "  2. Nc3 Nf6",
      "    2... Nc6 3. Bc4",
      "      3. f4 exf4",
    ]);
  });
});
