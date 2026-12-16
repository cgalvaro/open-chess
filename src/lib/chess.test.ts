import { Chess } from "chess.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Color } from "@/types/enums";
import {
  formatGameToDatabase,
  formatUciPv,
  getCapturedPieces,
  getEvaluateGameParams,
  getEvaluationBarValue,
  getGameFromPgn,
  getGameToSave,
  getIsPieceSacrifice,
  getIsStalemate,
  getLineEvalLabel,
  getMaterialDifference,
  getWhoIsCheckmated,
  isAppGameSite,
  isCheck,
  isSimplePieceRecapture,
  moveLineUciToSan,
  setGameHeaders,
  uciMoveParams,
} from "./chess";

const START = new Chess().fen();
const captured = (fen: string, color: Color) =>
  getCapturedPieces(fen, color)
    .filter((e) => e.count > 0)
    .map((e) => `${e.piece}x${e.count}`)
    .join(" ");

describe("uciMoveParams", () => {
  it("splits by position without validation", () => {
    expect(uciMoveParams("e2e4")).toEqual({
      from: "e2",
      to: "e4",
      promotion: undefined,
    });
    expect(uciMoveParams("e7e8q")).toEqual({
      from: "e7",
      to: "e8",
      promotion: "q",
    });
    expect(uciMoveParams("")).toEqual({
      from: "",
      to: "",
      promotion: undefined,
    });
    expect(uciMoveParams("e2")).toEqual({
      from: "e2",
      to: "",
      promotion: undefined,
    });
  });
});

describe("position facts", () => {
  it("reports check, stalemate and the mated side", () => {
    const foolsMate =
      "rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3";
    expect(isCheck(foolsMate)).toBe(true);
    expect(getWhoIsCheckmated(foolsMate)).toBe("w");
    expect(getIsStalemate(foolsMate)).toBe(false);

    const stalemate = "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1";
    expect(getIsStalemate(stalemate)).toBe(true);
    expect(isCheck(stalemate)).toBe(false);
    expect(getWhoIsCheckmated(stalemate)).toBeNull();

    expect(getWhoIsCheckmated("7k/6Q1/6K1/8/8/8/8/8 b - - 0 1")).toBe("b");
    expect(getWhoIsCheckmated(START)).toBeNull();
  });
});

describe("getMaterialDifference", () => {
  it("is 0 at the start", () => {
    expect(getMaterialDifference(START)).toBe(0);
  });

  it("uses the classical values and ignores kings", () => {
    expect(getMaterialDifference("4k3/8/8/8/8/8/8/4K2Q w - - 0 1")).toBe(9);
    expect(getMaterialDifference("4k2r/8/8/8/8/8/8/4K3 w - - 0 1")).toBe(-5);
    expect(getMaterialDifference("4k3/8/8/8/8/8/8/1NB1K3 w - - 0 1")).toBe(6);
    expect(getMaterialDifference("4k3/pppp4/8/8/8/8/8/4K3 w - - 0 1")).toBe(-4);
  });

  it("counts promoted pieces at their new value", () => {
    // A white pawn became a second queen on h1, where the rook was.
    const fen = "rnbqkbnr/pppppppp/8/8/8/8/1PPPPPPP/RNBQKBNQ w Qkq - 0 1";
    expect(getMaterialDifference(fen)).toBe(-1 - 5 + 9);
  });
});

describe("getCapturedPieces", () => {
  it("always returns five entries in pawn, bishop, knight, rook, queen order", () => {
    expect(getCapturedPieces(START, Color.White)).toEqual([
      { piece: "bP", count: 0 },
      { piece: "bB", count: 0 },
      { piece: "bN", count: 0 },
      { piece: "bR", count: 0 },
      { piece: "bQ", count: 0 },
    ]);
    expect(getCapturedPieces(START, Color.Black).map((e) => e.piece)).toEqual([
      "wP",
      "wB",
      "wN",
      "wR",
      "wQ",
    ]);
  });

  it("reports the other side's missing pieces", () => {
    const fen = "4k3/8/8/8/8/8/PPPP4/R3K2R w KQ - 0 1";
    expect(captured(fen, Color.White)).toBe("bPx8 bBx2 bNx2 bRx2 bQx1");
    expect(captured(fen, Color.Black)).toBe("wPx4 wBx2 wNx2 wQx1");
  });

  it("counts a promoted pawn as missing and never goes negative", () => {
    const fen = "rnbqkbnr/pppppppp/8/8/8/8/1PPPPPPP/RNBQKBNQ w Qkq - 0 1";
    expect(getCapturedPieces(fen, Color.Black)).toEqual([
      { piece: "wP", count: 1 },
      { piece: "wB", count: 0 },
      { piece: "wN", count: 0 },
      { piece: "wR", count: 1 },
      { piece: "wQ", count: 0 },
    ]);
  });
});

describe("isSimplePieceRecapture", () => {
  const ruyLopez =
    "r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4";

  it("is true when both moves land on an occupied square", () => {
    expect(isSimplePieceRecapture(ruyLopez, ["b5c6", "d7c6"])).toBe(true);
    expect(isSimplePieceRecapture(ruyLopez, ["b5c6", "b7c6"])).toBe(true);
  });

  it("is false for different destinations", () => {
    expect(isSimplePieceRecapture(ruyLopez, ["b5c6", "a6b5"])).toBe(false);
  });

  it("is false when the first destination was empty (quiet move, en passant)", () => {
    expect(isSimplePieceRecapture(START, ["e2e4", "d7e4"])).toBe(false);
    const ep = "rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3";
    expect(isSimplePieceRecapture(ep, ["e5f6", "g7f6"])).toBe(false);
  });
});

describe("getIsPieceSacrifice", () => {
  const italian =
    "r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4";
  const ruyLopez =
    "r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4";
  // White knight c4 can be taken by the d5 queen, then b3xc4 wins the queen.
  const hanging = "6k1/7p/8/3q4/2N5/1P6/7P/6K1 w - - 0 1";

  const noErrors = () =>
    vi.spyOn(console, "error").mockImplementation(() => undefined);

  it("is false for an empty line, without looking at the move", () => {
    const spy = noErrors();
    expect(getIsPieceSacrifice(START, "e2e4", [])).toBe(false);
    expect(getIsPieceSacrifice(START, "e2e5", [])).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });

  it("is true when the mover loses material in the exchange", () => {
    const spy = noErrors();
    // Bxf7+ Kxf7, then two quiet moves: a bishop for a pawn.
    expect(getIsPieceSacrifice(italian, "c4f7", ["e8f7", "d2d3", "h7h6"])).toBe(
      true
    );
    expect(spy).not.toHaveBeenCalled();
  });

  it("drops the last move of an odd sequence", () => {
    const spy = noErrors();
    // h3 Qxc4 (bxc4 trimmed): White lost the knight.
    expect(getIsPieceSacrifice(hanging, "h2h3", ["d5c4", "b3c4"])).toBe(true);
    // With the recapture in an even sequence White wins the queen.
    expect(getIsPieceSacrifice(hanging, "h2h3", ["d5c4", "b3c4", "h7h6"])).toBe(
      false
    );
    expect(spy).not.toHaveBeenCalled();
  });

  it("stops after two quiet moves in a row, counting the played move", () => {
    const spy = noErrors();
    expect(getIsPieceSacrifice(hanging, "h2h3", ["h7h6", "g1g2", "d5c4"])).toBe(
      false
    );
    // Moves after the stop are never played, so never checked.
    expect(getIsPieceSacrifice(hanging, "h2h3", ["h7h6", "zzzz", "a1a1"])).toBe(
      false
    );
    expect(spy).not.toHaveBeenCalled();
  });

  it("ignores pawn-only trades even when they lose a pawn", () => {
    const spy = noErrors();
    const fen = "rnbqkbnr/ppp1pppp/8/3p4/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 2";
    expect(getIsPieceSacrifice(fen, "e2e4", ["d5e4", "b1c3", "g8f6"])).toBe(
      false
    );
    expect(spy).not.toHaveBeenCalled();
  });

  it("cancels equal trades by piece type", () => {
    const spy = noErrors();
    const queens =
      "rnb1kbnr/pppp1pp1/7p/4p1q1/4P1Q1/8/PPPP1PPP/RNB1KBNR w KQkq - 0 4";
    expect(getIsPieceSacrifice(queens, "g4g5", ["h6g5", "d2d3", "a7a6"])).toBe(
      false
    );
    expect(spy).not.toHaveBeenCalled();
  });

  it("decides a bishop for a knight by material: even, so false", () => {
    const spy = noErrors();
    expect(
      getIsPieceSacrifice(ruyLopez, "b5c6", ["d7c6", "e1g1", "f8d6"])
    ).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });

  it("negates the change for Black", () => {
    const spy = noErrors();
    // Black gives a knight for a pawn: Nxe4 Nxe4, then two quiet moves.
    const fen =
      "rnbqkb1r/pppp1ppp/5n2/4p3/4P3/2N5/PPPP1PPP/R1BQKBNR b KQkq - 2 3";
    expect(getIsPieceSacrifice(fen, "f6e4", ["c3e4", "d7d6", "d2d3"])).toBe(
      true
    );
    expect(spy).not.toHaveBeenCalled();
  });

  it("logs once and returns false on an illegal move", () => {
    const spy = noErrors();
    expect(getIsPieceSacrifice(START, "e2e5", ["e7e5"])).toBe(false);
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

describe("evaluation labels", () => {
  const bar = (line: { cp?: number; mate?: number }) =>
    getEvaluationBarValue({
      lines: [{ pv: [], depth: 1, multiPv: 1, ...line }],
    });

  it("labels the bar", () => {
    const table: [number, string][] = [
      [-100000, "1000"],
      [-1500, "15"],
      [-300, "3.0"],
      [-99, "1.0"],
      [-1, "0.0"],
      [0, "0.0"],
      [49, "0.5"],
      [149, "1.5"],
      [1000, "10"],
      [12345, "123"],
    ];
    for (const [cp, label] of table) expect(bar({ cp }).label).toBe(label);
    expect(bar({ mate: -5 }).label).toBe("M5");
    expect(bar({ mate: 12 }).label).toBe("M12");
  });

  it("computes the Lichess win percentage", () => {
    expect(bar({ cp: 0 }).whiteBarPercentage).toBe(50);
    expect(bar({ cp: 100 }).whiteBarPercentage).toBeCloseTo(
      59.10258971916129,
      9
    );
    expect(bar({ cp: -5000 }).whiteBarPercentage).toBeCloseTo(
      2.4552563658567763,
      9
    );
    expect(bar({ cp: 5000 }).whiteBarPercentage).toBeCloseTo(
      97.54474363414323,
      9
    );
    expect(bar({ mate: 3 }).whiteBarPercentage).toBe(100);
    expect(bar({ mate: -1 }).whiteBarPercentage).toBe(0);
    expect(() => bar({})).toThrow("No cp or mate in line");
  });

  it("labels an engine line", () => {
    expect(getLineEvalLabel({ cp: 0 })).toBe("0.00");
    expect(getLineEvalLabel({ cp: 5 })).toBe("+0.05");
    expect(getLineEvalLabel({ cp: -5 })).toBe("-0.05");
    expect(getLineEvalLabel({ cp: -2550 })).toBe("-25.50");
    expect(getLineEvalLabel({ cp: 12345 })).toBe("+123.45");
    expect(getLineEvalLabel({ cp: 30, mate: 2 })).toBe("+0.30");
    expect(getLineEvalLabel({ mate: 2 })).toBe("+M2");
    expect(getLineEvalLabel({ mate: -7 })).toBe("-M7");
    expect(getLineEvalLabel({ mate: 0 })).toBe("?");
    expect(getLineEvalLabel({})).toBe("?");
  });
});

describe("formatUciPv", () => {
  const fen = (rights: string) => `r3k2r/8/8/8/8/8/8/R3K2R w ${rights} - 0 1`;

  it("converts king-takes-rook castling once per right", () => {
    expect(formatUciPv(fen("KQkq"), ["e1h1", "e8a8", "e1a1"])).toEqual([
      "e1g1",
      "e8c8",
      "e1c1",
    ]);
    expect(formatUciPv(fen("KQkq"), ["e1h1", "e1h1"])).toEqual([
      "e1g1",
      "e1h1",
    ]);
    expect(formatUciPv(fen("Kq"), ["e8h8", "e1a1", "e1h1"])).toEqual([
      "e8h8",
      "e1a1",
      "e1g1",
    ]);
    expect(formatUciPv(fen("-"), ["e1h1", "e8a8"])).toEqual(["e1h1", "e8a8"]);
    expect(formatUciPv(fen("KQkq"), ["e1g1", "a1a2"])).toEqual([
      "e1g1",
      "a1a2",
    ]);
  });
});

describe("moveLineUciToSan", () => {
  it("plays moves on its own board and returns failures unchanged", () => {
    const toSan = moveLineUciToSan(START);
    expect(
      ["e2e4", "e7e5", "e2e4", "g1f3", "a1a1", "zzzz"].map((m) => toSan(m))
    ).toEqual(["e4", "e5", "e2e4", "Nf3", "a1a1", "zzzz"]);
    expect(moveLineUciToSan(START)("e2e4")).toBe("e4");
  });

  it("writes promotions, checks and castling", () => {
    expect(moveLineUciToSan("8/4P3/8/8/8/8/k7/4K3 w - - 0 1")("e7e8q")).toBe(
      "e8=Q"
    );
    expect(
      moveLineUciToSan("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1")("e1g1")
    ).toBe("O-O");
  });
});

describe("headers", () => {
  afterEach(() => {
    vi.useRealTimers();
  });
  const freeze = () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-16T23:30:00.000Z"));
  };

  it("writes the headers in roster order, ratings after Result", () => {
    freeze();
    const game = setGameHeaders(new Chess(), {
      white: { name: "Casey", rating: 1500 },
      black: { name: "Ada", rating: 1400 },
    });
    expect(game.pgn()).toBe(
      [
        '[Event "Open Chess game"]',
        '[Site "Open Chess"]',
        '[Date "2026.12.16"]',
        '[Round "?"]',
        '[White "Casey"]',
        '[Black "Ada"]',
        '[Result "*"]',
        '[WhiteElo "1500"]',
        '[BlackElo "1400"]',
        " *",
      ].join("\n")
    );
  });

  it("names default players and keeps existing names", () => {
    freeze();
    expect(setGameHeaders(new Chess()).getHeaders()).toMatchObject({
      White: "White",
      Black: "Black",
    });
    const existing = new Chess();
    existing.setHeader("White", "Existing W");
    expect(setGameHeaders(existing).getHeaders()).toMatchObject({
      White: "Existing W",
      Black: "Black",
    });
  });

  it("skips a zero rating", () => {
    freeze();
    const headers = setGameHeaders(new Chess(), {
      white: { name: "A", rating: 0 },
    }).getHeaders();
    expect(headers.WhiteElo).toBeUndefined();
  });

  it("records resignation, then end-of-game facts override it", () => {
    freeze();
    const resigned = setGameHeaders(new Chess(), {
      black: { name: "Bot" },
      resigned: Color.White,
    }).getHeaders();
    expect(resigned).toMatchObject({
      Result: "0-1",
      Termination: "Bot won by resignation",
    });

    const mate = new Chess();
    for (const m of ["f3", "e5", "g4", "Qh4#"]) mate.move(m);
    const headers = setGameHeaders(mate, {
      white: { name: "W" },
      black: { name: "B" },
      resigned: Color.Black,
    }).getHeaders();
    expect(headers).toMatchObject({
      Result: "0-1",
      Termination: "B won by checkmate",
    });
  });

  it("puts SetUp and FEN before Termination", () => {
    freeze();
    const game = setGameHeaders(new Chess("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"));
    expect(Object.keys(game.getHeaders())).toEqual([
      "Event",
      "Site",
      "Date",
      "Round",
      "White",
      "Black",
      "Result",
      "SetUp",
      "FEN",
      "Termination",
    ]);
    expect(game.getHeaders().Termination).toBe("Draw by stalemate");
  });

  it("detects insufficient material and threefold repetition", () => {
    freeze();
    expect(
      setGameHeaders(new Chess("8/8/4k3/8/8/4KB2/8/8 w - - 0 1")).getHeaders()
        .Termination
    ).toBe("Draw by insufficient material");
    const game = new Chess();
    for (const m of ["Nf3", "Nf6", "Ng1", "Ng8", "Nf3", "Nf6", "Ng1", "Ng8"])
      game.move(m);
    expect(setGameHeaders(game).getHeaders()).toMatchObject({
      Result: "1/2-1/2",
      Termination: "Draw by threefold repetition",
    });
  });

  it("getGameToSave keeps a game with moves, otherwise heads the board", () => {
    freeze();
    const game = new Chess();
    game.move("e4");
    const board = new Chess();
    expect(getGameToSave(game, board)).toBe(game);
    expect(game.getHeaders().Event).toBe("?");
    expect(getGameToSave(new Chess(), board)).toBe(board);
    expect(board.getHeaders().Event).toBe("Open Chess game");
  });

  it("isAppGameSite accepts this app's sites only", () => {
    expect(isAppGameSite(undefined)).toBe(false);
    expect(isAppGameSite("")).toBe(false);
    expect(isAppGameSite(" Chess.daro ")).toBe(true);
    expect(isAppGameSite("Chesskit.org")).toBe(true);
    expect(isAppGameSite("chess.daro")).toBe(false);
  });
});

describe("formatGameToDatabase", () => {
  it("reads the stored record from the headers", () => {
    const game = new Chess();
    game.setHeader("White", "Casey");
    game.setHeader("WhiteElo", "1500");
    game.setHeader("TimeControl", "180+2");
    game.move("e4");
    expect(formatGameToDatabase(game)).toEqual({
      pgn: game.pgn(),
      event: "?",
      site: "?",
      date: "????.??.??",
      round: "?",
      white: { name: "Casey", rating: 1500 },
      black: { name: "?", rating: undefined },
      result: "*",
      termination: undefined,
      timeControl: "180+2",
    });
  });

  it("falls back on empty or missing values", () => {
    const game = new Chess();
    game.setHeader("Black", "");
    game.removeHeader("Round");
    const record = formatGameToDatabase(game);
    expect(record.black.name).toBe("Black");
    expect(record.round).toBe("?");
  });
});

describe("getGameFromPgn", () => {
  it("returns exactly what chess.js loads when it accepts the PGN", () => {
    const pgn =
      '[Event "Casual"]\n[White "A"]\n\n1. e4 {open} e5 (1... c5) 2. Nf3 *';
    const reference = new Chess();
    reference.loadPgn(pgn);
    const game = getGameFromPgn(pgn);
    expect(game.pgn()).toBe(reference.pgn());
    expect(game.getHeaders()).toEqual(reference.getHeaders());
  });

  it("reads a PGN with a % escape line through the tree parser", () => {
    const pgn =
      '% exported by a tool\n[Event "Escaped"]\n\n1. e4 e5 2. Nf3 {main} Nc6 *';
    expect(() => new Chess().loadPgn(pgn)).toThrow();
    const game = getGameFromPgn(pgn);
    expect(game.getHeaders().Event).toBe("Escaped");
    expect(game.history()).toEqual(["e4", "e5", "Nf3", "Nc6"]);
    expect(game.pgn()).toContain("2. Nf3 {main} Nc6");
  });

  it("reads a PGN with a +- glyph and keeps the headers and result", () => {
    const pgn =
      '[Event "Glyph"]\n[Result "1-0"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# +- 1-0';
    expect(() => new Chess().loadPgn(pgn)).toThrow();
    const game = getGameFromPgn(pgn);
    expect(game.getHeaders()).toMatchObject({ Event: "Glyph", Result: "1-0" });
    expect(game.history().at(-1)).toBe("Qxf7#");
  });

  it("throws chess.js's own error when both readers fail", () => {
    const pgn = "1. e4 e5 2. Ke3 *";
    let expected = "";
    try {
      new Chess().loadPgn(pgn);
    } catch (e) {
      expected = (e as Error).message;
    }
    expect(expected).not.toBe("");
    expect(() => getGameFromPgn(pgn)).toThrow(expected);
  });
});

describe("getEvaluateGameParams", () => {
  it("lists the FENs before each move, the final FEN, and UCI moves", () => {
    const game = new Chess("8/4P3/8/8/8/8/k7/4K3 w - - 0 1");
    game.move("e8=Q");
    game.move("Kb2");
    const { fens, uciMoves } = getEvaluateGameParams(game);
    expect(uciMoves).toEqual(["e7e8q", "a2b2"]);
    expect(fens).toHaveLength(3);
    expect(fens[0]).toBe("8/4P3/8/8/8/8/k7/4K3 w - - 0 1");
    expect(fens[2]).toBe(game.fen());
  });

  it("throws on a game without moves", () => {
    expect(() => getEvaluateGameParams(new Chess())).toThrow();
  });
});
