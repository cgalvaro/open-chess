import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { getEvaluateGameParams } from "@/lib/chess";
import {
  chessAtNode,
  chessForMainLine,
  getEvaluateParams,
  treeFromChess,
} from "./chessjs";
import { getMainLineMoves } from "./navigation";
import { parsePgn, writePgn } from "./pgn";
import { addLine, createTree, getNode } from "./tree";
import { ROOT_ID } from "./types";

const fixture = (name: string) =>
  readFileSync(join(__dirname, "fixtures", name), "utf8");

describe("treeFromChess", () => {
  it("keeps headers, moves and comments", () => {
    const chess = new Chess();
    chess.loadPgn(
      '[White "A"]\n[Black "B"]\n[Result "1-0"]\n\n{intro} 1. e4 {king pawn} e5 (1... c5) 2. Nf3 1-0'
    );
    const tree = treeFromChess(chess);
    expect(tree.headers.White).toBe("A");
    expect(tree.result).toBe("1-0");
    expect(getMainLineMoves(tree).map((m) => m.san)).toEqual([
      "e4",
      "e5",
      "Nf3",
    ]);
    expect(tree.root.comment).toBe("intro");
    expect(getNode(tree, "/e2e4")?.comment).toBe("king pawn");
  });

  it("keeps a custom starting position", () => {
    const fen = "8/8/1KP5/3r4/8/8/8/k7 w - - 0 1";
    const chess = new Chess(fen);
    chess.move("c7");
    const tree = treeFromChess(chess);
    expect(tree.root.fen).toBe(fen);
    expect(tree.headers.FEN).toBe(fen);
    expect(tree.root.children[0].move?.uci).toBe("c6c7");
  });

  it("reads an empty game", () => {
    const tree = treeFromChess(new Chess());
    expect(tree.root.children).toEqual([]);
  });

  it("matches parsePgn on the main line of fixtures", () => {
    for (const name of ["opera-annotated.pgn", "saavedra.pgn"]) {
      const parsed = parsePgn(fixture(name));
      const chess = new Chess();
      // chess.js does not read text glyphs such as "+-", so load our output.
      chess.loadPgn(writePgn(parsed));
      const fromChess = treeFromChess(chess);
      expect(getMainLineMoves(fromChess)).toEqual(getMainLineMoves(parsed));
      expect(fromChess.root.fen).toBe(parsed.root.fen);
    }
  });
});

describe("chessAtNode", () => {
  it("rebuilds history up to any node, variations included", () => {
    const tree = parsePgn(fixture("opera-annotated.pgn"));
    const id = "/e2e4/e7e5/g1f3/d7d6/d2d4/e5d4/d1d4/b8c6";
    const chess = chessAtNode(tree, id);
    expect(chess.history()).toEqual([
      "e4",
      "e5",
      "Nf3",
      "d6",
      "d4",
      "exd4",
      "Qxd4",
      "Nc6",
    ]);
    expect(chess.fen()).toBe(getNode(tree, id)?.fen);
    expect(chess.getHeaders().White).toBe("Paul Morphy");
    expect(chess.getComments()[0].comment).toMatch(/^The Opera Game/);
  });

  it("works from a custom FEN and on the root", () => {
    const tree = parsePgn(fixture("saavedra.pgn"));
    const root = chessAtNode(tree, ROOT_ID);
    expect(root.history()).toEqual([]);
    expect(root.fen()).toBe(tree.root.fen);
    const full = chessForMainLine(tree);
    expect(full.history().at(-1)).toBe("Kb3");
    expect(full.pgn()).toContain('[FEN "8/8/1KP5/3r4/8/8/8/k7 w - - 0 1"]');
    // chess.js output of the main line parses back to the same main line.
    expect(getMainLineMoves(parsePgn(full.pgn()))).toEqual(
      getMainLineMoves(tree)
    );
  });

  it("matches the main line written by writePgn", () => {
    const tree = parsePgn(fixture("lichess-export.pgn"));
    const viaPgn = new Chess();
    viaPgn.loadPgn(writePgn(tree));
    expect(chessForMainLine(tree).fen()).toBe(viaPgn.fen());
  });
});

describe("getEvaluateParams", () => {
  it("matches getEvaluateGameParams on the main line", () => {
    for (const name of [
      "opera-annotated.pgn",
      "saavedra.pgn",
      "black-to-move.pgn",
      "promotions-castling.pgn",
    ]) {
      const tree = parsePgn(fixture(name));
      expect(getEvaluateParams(tree)).toEqual(
        getEvaluateGameParams(chessForMainLine(tree))
      );
    }
  });

  it("gives the line to a variation node", () => {
    let tree = addLine(createTree(), ROOT_ID, ["e4", "e5"]).tree;
    tree = addLine(tree, "/e2e4", ["c5", "Nf3"]).tree;
    const params = getEvaluateParams(tree, "/e2e4/c7c5/g1f3");
    expect(params.uciMoves).toEqual(["e2e4", "c7c5", "g1f3"]);
    expect(params.fens).toHaveLength(4);
  });

  it("returns the root FEN alone for an empty game", () => {
    const tree = createTree();
    expect(getEvaluateParams(tree)).toEqual({
      fens: [tree.root.fen],
      uciMoves: [],
    });
  });
});
