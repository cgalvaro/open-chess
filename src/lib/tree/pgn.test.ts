import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { PgnParseError } from "./errors";
import { countMoves, getMainLine, getMainLineMoves } from "./navigation";
import { parsePgn, splitPgnGames, writePgn } from "./pgn";
import { STARTING_FEN } from "./position";
import { addLine, createTree, getNode, setComment, setNags } from "./tree";
import { GameTree, ROOT_ID } from "./types";

const FIXTURES = join(__dirname, "fixtures");
const fixtureNames = readdirSync(FIXTURES).filter((f) => f.endsWith(".pgn"));
const fixture = (name: string) => readFileSync(join(FIXTURES, name), "utf8");

const sanLine = (tree: GameTree) => getMainLineMoves(tree).map((m) => m.san);

describe("parsePgn and writePgn on fixtures", () => {
  it("has fixtures", () => {
    expect(fixtureNames.length).toBeGreaterThanOrEqual(6);
  });

  it.each(fixtureNames)("%s round-trips", (name) => {
    const first = parsePgn(fixture(name));
    const text = writePgn(first);
    const second = parsePgn(text);
    expect(second).toEqual(first);
    // Serializing is stable.
    expect(writePgn(second)).toBe(text);
    // Same with wrapping disabled.
    expect(parsePgn(writePgn(first, { maxWidth: 0 }))).toEqual(first);
  });

  it.each(fixtureNames)("%s main line is read by chess.js", (name) => {
    const tree = parsePgn(fixture(name));
    const chess = new Chess();
    chess.loadPgn(writePgn(tree));
    expect(chess.history()).toEqual(sanLine(tree));
    const last = getMainLine(tree).at(-1);
    expect(chess.fen()).toBe(last?.fen);
    for (const [key, value] of Object.entries(tree.headers)) {
      expect(chess.getHeaders()[key]).toBe(value);
    }
  });

  it.each(fixtureNames)("%s writes lines no longer than 80 chars", (name) => {
    const text = writePgn(parsePgn(fixture(name)));
    for (const line of text.split("\n")) {
      // A single comment may exceed the width, never a run of moves.
      if (!line.includes("{")) expect(line.length).toBeLessThanOrEqual(80);
    }
  });
});

describe("parsePgn details", () => {
  it("reads the Opera game with its variations, comments and NAGs", () => {
    const tree = parsePgn(fixture("opera-annotated.pgn"));
    expect(tree.result).toBe("1-0");
    expect(tree.headers.White).toBe("Paul Morphy");
    expect(tree.root.comment).toMatch(/^The Opera Game/);
    expect(sanLine(tree)).toHaveLength(33);
    expect(sanLine(tree).at(-1)).toBe("Rd8#");

    const bg4 = getNode(tree, "/e2e4/e7e5/g1f3/d7d6/d2d4/c8g4");
    expect(bg4?.nags).toEqual([6]);
    expect(bg4?.comment).toBe("A dubious line that\ngives up the bishop pair.");
    const d4 = getNode(tree, "/e2e4/e7e5/g1f3/d7d6/d2d4");
    expect(d4?.children.map((c) => c.move?.san)).toEqual([
      "Bg4",
      "exd4",
      "Nf6",
    ]);
    const exd4 = getNode(tree, "/e2e4/e7e5/g1f3/d7d6/d2d4/e5d4");
    expect(exd4?.comment).toBe("is the main line.");
    expect(exd4?.children.map((c) => c.move?.san)).toEqual(["Nxd4", "Qxd4"]);

    const qb8 = getMainLine(tree).find((n) => n.move?.san === "Qb8+");
    expect(qb8?.nags).toEqual([3]);
    expect(countMoves(tree)).toBe(33 + 33);
  });

  it("reads a custom starting position and promotions", () => {
    const tree = parsePgn(fixture("saavedra.pgn"));
    expect(tree.root.fen).toBe("8/8/1KP5/3r4/8/8/8/k7 w - - 0 1");
    expect(tree.root.ply).toBe(0);
    const line = getMainLine(tree);
    const c8r = line.find((n) => n.move?.san === "c8=R");
    expect(c8r?.move).toMatchObject({ uci: "c7c8r", promotion: "r" });
    expect(c8r?.nags).toEqual([3]);
    const parent = getNode(tree, c8r!.id.split("/").slice(0, -1).join("/"));
    const queen = parent?.children[1];
    expect(queen?.move).toMatchObject({ san: "c8=Q", uci: "c7c8q" });
    expect(queen?.nags).toEqual([2]);
    // "=" after Rc1 and "+-" at the end are evaluation glyphs.
    const kc5Line = getNode(tree, "/c6c7/d5d6/b6c5/d6d1/c5b6/d1c1");
    expect(kc5Line?.nags).toEqual([10]);
    expect(line.at(-1)?.nags).toEqual([18]);
  });

  it("reads a game starting with black to move and starting comments", () => {
    const tree = parsePgn(fixture("black-to-move.pgn"));
    expect(tree.root.ply).toBe(5);
    expect(tree.root.comment).toBe("Ruy Lopez, black to move.");
    const [a6, nf6, f5] = tree.root.children;
    expect(a6.move?.san).toBe("a6");
    expect(a6.ply).toBe(6);
    expect(a6.nags).toEqual([5]);
    expect(nf6.startingComment).toBe("The Berlin:");
    expect(nf6.comment).toBeUndefined();
    expect(f5.nags).toEqual([6]);
    expect(f5.comment).toBe("Schliemann, sharp.");
    expect(tree.result).toBe("1/2-1/2");
    expect(writePgn(tree)).toContain("({ The Berlin: } 3... Nf6");
  });

  it("reads deep nesting without move numbers, escape lines and ; comments", () => {
    const tree = parsePgn(fixture("deep-nested.pgn"));
    expect(sanLine(tree)).toEqual(
      "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7".split(" ")
    );
    expect(getNode(tree, "/e2e4/e7e5/g1f3/b8c6")?.nags).toEqual([1]);
    expect(getNode(tree, "/e2e4/e7e5/g1f3/b8c6/f1b5/a7a6")?.comment).toBe(
      "Morphy defence"
    );
    const deepest = getNode(
      tree,
      "/e2e4/e7e5/b1c3/b8c6/f2f4/f8c5/g1f3/d7d5/f4e5/d5e4"
    );
    expect(deepest).toBeDefined();
    const nxe5 = getNode(
      tree,
      "/e2e4/e7e5/b1c3/b8c6/f2f4/f8c5/g1f3/d7d5/f4e5/c6e5"
    );
    expect(nxe5?.move?.san).toBe("Nxe5");
  });

  it("keeps Lichess clock and eval comments verbatim", () => {
    const tree = parsePgn(fixture("lichess-export.pgn"));
    expect(tree.root.children[0].comment).toBe("[%eval 0.18] [%clk 0:03:00]");
    expect(tree.result).toBe("0-1");
    expect(
      getMainLine(tree).find((n) => n.move?.san === "O-O")?.move?.uci
    ).toBe("e1g1");
  });

  it("accepts move numbers glued to moves, 0-0 castling and suffixes", () => {
    const tree = parsePgn("1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.0-0!? 4...Nf6 *");
    expect(sanLine(tree)).toEqual([
      "e4",
      "e5",
      "Nf3",
      "Nc6",
      "Bc4",
      "Bc5",
      "O-O",
      "Nf6",
    ]);
    expect(getMainLine(tree)[7].nags).toEqual([5]);
  });

  it("reads a game with no headers and no result", () => {
    const tree = parsePgn("1. d4 d5 2. c4");
    expect(tree.headers).toEqual({});
    expect(tree.result).toBe("*");
    expect(sanLine(tree)).toEqual(["d4", "d5", "c4"]);
    expect(writePgn(tree)).toBe("1. d4 d5 2. c4 *\n");
  });

  it("uses the Result header when the movetext has no result", () => {
    const tree = parsePgn('[Result "0-1"]\n\n1. f3 e5 2. g4 Qh4#');
    expect(tree.result).toBe("0-1");
  });

  it("merges a variation that repeats the main move", () => {
    const tree = parsePgn("1. e4 e5 (1... e5 2. Nf3) (1... c5) 2. Bc4 *");
    expect(tree.root.children).toHaveLength(1);
    const e5 = tree.root.children[0].children;
    expect(e5.map((c) => c.move?.san)).toEqual(["e5", "c5"]);
    expect(e5[0].children.map((c) => c.move?.san)).toEqual(["Nf3", "Bc4"]);
  });

  it("stops at the first game", () => {
    const text = '[Event "A"]\n\n1. e4 e5 1-0\n\n[Event "B"]\n\n1. d4 d5 0-1\n';
    const tree = parsePgn(text);
    expect(tree.headers.Event).toBe("A");
    expect(sanLine(tree)).toEqual(["e4", "e5"]);
    expect(tree.result).toBe("1-0");
    expect(splitPgnGames(text).map((g) => parsePgn(g).headers.Event)).toEqual([
      "A",
      "B",
    ]);
  });

  it("unescapes header values and escapes them back", () => {
    const tree = parsePgn('[Event "The \\"big\\" one \\\\ 2"]\n\n1. e4 *');
    expect(tree.headers.Event).toBe('The "big" one \\ 2');
    expect(parsePgn(writePgn(tree)).headers.Event).toBe('The "big" one \\ 2');
  });

  it("ignores empty variations and empty comments", () => {
    const tree = parsePgn("1. e4 () {} e5 *");
    expect(sanLine(tree)).toEqual(["e4", "e5"]);
    expect(tree.root.children[0].comment).toBeUndefined();
  });

  it("joins consecutive comments", () => {
    const tree = parsePgn("1. e4 {one} {two} *");
    expect(tree.root.children[0].comment).toBe("one two");
  });

  it("throws typed errors on bad input", () => {
    expect(() => parsePgn("1. e4 e4 *")).toThrow(PgnParseError);
    expect(() => parsePgn("1. e4 {open")).toThrow(PgnParseError);
    expect(() => parsePgn("1. e4 e5 ) *")).toThrow(PgnParseError);
    expect(() => parsePgn("( 1. d4 ) 1. e4 *")).toThrow(PgnParseError);
    expect(() => parsePgn("1. e4 -- 2. d4 *")).toThrow(PgnParseError);
    expect(() => parsePgn('[FEN "not a fen"]\n\n1. e4 *')).toThrow(
      PgnParseError
    );
    expect(() => parsePgn('[Variant "Chess960"]\n\n1. e4 *')).toThrow(
      PgnParseError
    );
    expect(() => parsePgn("1. e4 & *")).toThrow(PgnParseError);
    try {
      parsePgn("1. e4 e5 2. Ke3 *");
    } catch (error) {
      expect(error).toBeInstanceOf(PgnParseError);
      expect((error as PgnParseError).offset).toBe(12);
    }
  });

  it("closes variations left open at the end", () => {
    const tree = parsePgn("1. e4 e5 (1... c5 2. Nf3");
    expect(tree.root.children[0].children).toHaveLength(2);
  });
});

describe("writePgn", () => {
  it("writes headers in roster order, adds Result and the FEN headers", () => {
    const fen = "8/8/1KP5/3r4/8/8/8/k7 w - - 0 1";
    const tree = addLine(
      createTree(fen, { Annotator: "me", White: "W" }),
      ROOT_ID,
      ["c7"]
    ).tree;
    const text = writePgn(tree);
    expect(text.split("\n").slice(0, 5)).toEqual([
      '[White "W"]',
      '[Result "*"]',
      '[Annotator "me"]',
      '[SetUp "1"]',
      `[FEN "${fen}"]`,
    ]);
  });

  it("writes NAGs as suffixes and $n", () => {
    let tree = addLine(createTree(), ROOT_ID, ["e4"]).tree;
    tree = setNags(tree, "/e2e4", [1, 4, 14]);
    expect(writePgn(tree)).toBe("1. e4! $4 $14 *\n");
    tree = setNags(tree, "/e2e4", [14]);
    expect(writePgn(tree)).toBe("1. e4 $14 *\n");
  });

  it("uses black move numbers after comments and variations", () => {
    let tree = addLine(createTree(), ROOT_ID, ["e4", "e5", "Nf3"]).tree;
    tree = addLine(tree, "/e2e4", ["c5"]).tree;
    expect(writePgn(tree)).toBe("1. e4 e5 (1... c5) 2. Nf3 *\n");
    tree = setComment(tree, "/e2e4", "best by test");
    expect(writePgn(tree)).toBe(
      "1. e4 { best by test } 1... e5 (1... c5) 2. Nf3 *\n"
    );
  });

  it("writes root variations", () => {
    let tree = addLine(createTree(), ROOT_ID, ["e4", "e5"]).tree;
    tree = addLine(tree, ROOT_ID, ["d4", "d5"]).tree;
    expect(writePgn(tree)).toBe("1. e4 (1. d4 d5) 1... e5 *\n");
  });

  it("can drop variations, comments and headers", () => {
    const tree = parsePgn(fixture("opera-annotated.pgn"));
    const text = writePgn(tree, {
      variations: false,
      comments: false,
      headers: false,
    });
    expect(text).not.toMatch(/[({[]/);
    expect(sanLine(parsePgn(text))).toEqual(sanLine(tree));
  });

  it("drops closing braces inside comments", () => {
    let tree = addLine(createTree(), ROOT_ID, ["e4"]).tree;
    tree = setComment(tree, "/e2e4", "a } b");
    expect(parsePgn(writePgn(tree)).root.children[0].comment).toBe("a  b");
  });

  it("writes an empty game", () => {
    expect(writePgn(createTree())).toBe("*\n");
    expect(parsePgn("*").root.fen).toBe(STARTING_FEN);
  });
});

describe("round-trip on generated trees", () => {
  // Small deterministic PRNG so failures are reproducible.
  const rng = (seed: number) => () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };

  it.each([1, 2, 3, 4, 5, 6, 7, 8])("seed %i", (seed) => {
    const random = rng(seed);
    let tree = createTree();
    const ids: string[] = [ROOT_ID];
    for (let i = 0; i < 60; i += 1) {
      const at = ids[Math.floor(random() * ids.length)];
      let fen = getNode(tree, at)!.fen;
      const moves: string[] = [];
      for (let j = 0; j < 1 + Math.floor(random() * 6); j += 1) {
        const legal = new Chess(fen).moves({ verbose: true });
        if (legal.length === 0) break;
        const move = legal[Math.floor(random() * legal.length)];
        moves.push(move.lan);
        fen = move.after;
      }
      const update = addLine(tree, at, moves);
      tree = update.tree;
      ids.push(update.nodeId);
      const target = ids[Math.floor(random() * ids.length)];
      if (target !== ROOT_ID && random() < 0.3) {
        tree = setNags(tree, target, [1 + Math.floor(random() * 20)]);
      }
      if (random() < 0.3) {
        tree = setComment(
          tree,
          target,
          `note ${i} (with parens) [%eval 0.${i}]`
        );
      }
    }
    const text = writePgn(tree);
    expect(parsePgn(text)).toEqual(tree);
    expect(writePgn(parsePgn(text))).toBe(text);
    const chess = new Chess();
    chess.loadPgn(text);
    expect(chess.history()).toEqual(sanLine(tree));
  });
});
