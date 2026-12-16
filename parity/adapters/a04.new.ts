// Adapter for A04 (chess helpers), new implementation. Output shape follows
// parity/golden/a04.json, as described in docs/cleanroom/specs/A04.md section 13.
import { Chess } from "chess.js";
import { Color } from "../../src/types/enums";
import {
  FxEvalPosition,
  FxGame,
  installClock,
  loadEvals,
  loadGames,
  loadPositions,
} from "../lib/common";

type ChessModule = typeof import("../../src/lib/chess");

const CLOCK = "2026-12-16T10:00:00.000Z";

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** The best line's moves: the `pv` of the multipv 1 info line, or none. */
const bestPv = (p: FxEvalPosition | undefined): string[] => {
  if (!p || p.bestmove === null) return [];
  const info = p.info.find((line) => / multipv 1 /.test(line));
  if (!info) return [];
  const at = info.indexOf(" pv ");
  return at < 0
    ? []
    : info
        .slice(at + 4)
        .trim()
        .split(/\s+/);
};

const capturedText = (c: ChessModule, fen: string, color: Color) =>
  c
    .getCapturedPieces(fen, color)
    .filter((entry) => entry.count > 0)
    .map((entry) => `${entry.piece}x${entry.count}`)
    .join(" ");

const positionsSection = (c: ChessModule) => {
  const rows = loadPositions().map((p) => {
    const board = new Chess(p.fen);
    for (const m of p.moves ?? []) board.move(c.uciMoveParams(m));
    const fen = board.fen();
    return [
      p.src,
      c.isCheck(fen),
      c.getIsStalemate(fen),
      c.getWhoIsCheckmated(fen),
      c.getMaterialDifference(fen),
      capturedText(c, fen, Color.White),
      capturedText(c, fen, Color.Black),
    ];
  });
  return {
    columns: [
      "isCheck",
      "isStalemate",
      "whoIsCheckmated",
      "materialDifference",
      "capturedByWhite",
      "capturedByBlack",
    ],
    rows,
  };
};

const gameEntry = (c: ChessModule, g: FxGame) => {
  const evals = loadEvals(g.id);
  const n = g.uci.length;

  let sacrifice = "";
  let recapture = "";
  for (let i = 0; i < n; i++) {
    sacrifice += c.getIsPieceSacrifice(
      g.fens[i],
      g.uci[i],
      bestPv(evals[i + 1])
    )
      ? "1"
      : "0";
    recapture +=
      i === 0
        ? "0"
        : c.isSimplePieceRecapture(g.fens[i - 1], [g.uci[i - 1], g.uci[i]])
          ? "1"
          : "0";
  }

  let loadFailed: string | null = null;
  let game: Chess;
  try {
    game = c.getGameFromPgn(g.pgn);
  } catch (e) {
    loadFailed = message(e);
    game = new Chess(g.fens[0]);
    for (const m of g.uci) game.move(c.uciMoveParams(m));
  }

  const toSan = c.moveLineUciToSan(g.fens[0]);
  const san = g.uci.map((m) => toSan(m));

  let evaluateParams: unknown;
  try {
    const params = c.getEvaluateGameParams(game);
    evaluateParams = {
      sameFens: JSON.stringify(params.fens) === JSON.stringify(g.fens),
      sameMoves: JSON.stringify(params.uciMoves) === JSON.stringify(g.uci),
      fens: params.fens.length,
      moves: params.uciMoves.length,
    };
  } catch (e) {
    evaluateParams = { throws: message(e) };
  }

  const bestLineSan = g.fens.slice(0, 6).map((fen, i) => {
    const convert = c.moveLineUciToSan(fen);
    return bestPv(evals[i])
      .slice(0, 6)
      .map((m) => convert(m));
  });

  return {
    moves: n,
    sacrifice,
    recapture,
    loadFailed,
    san,
    evaluateParams,
    mainLine: game.history(),
    headers: game.getHeaders(),
    pgnOut: game.pgn(),
    database: c.formatGameToDatabase(game),
    bestLineSan,
  };
};

const headersSection = (c: ChessModule) => {
  const restore = installClock(CLOCK);
  try {
    const report = (game: Chess) => ({
      headers: game.getHeaders(),
      database: c.formatGameToDatabase(game),
    });
    const played = (moves: string[], fen?: string) => {
      const game = fen ? new Chess(fen) : new Chess();
      for (const m of moves) game.move(m);
      return game;
    };

    const existing = new Chess();
    existing.setHeader("White", "Existing W");
    existing.setHeader("Black", "Existing B");

    const withMoves = played(["e4"]);
    const emptyGame = new Chess();
    const board = new Chess();
    const kept = c.getGameToSave(withMoves, new Chess());
    const fromBoard = c.getGameToSave(emptyGame, board);

    return {
      plain: report(c.setGameHeaders(new Chess())),
      withPlayers: report(
        c.setGameHeaders(new Chess(), {
          white: { name: "Casey", rating: 1500 },
          black: { name: "Ada", rating: 1400 },
        })
      ),
      whiteResigned: report(
        c.setGameHeaders(new Chess(), {
          white: { name: "Casey" },
          black: { name: "Bot" },
          resigned: Color.White,
        })
      ),
      blackResigned: report(
        c.setGameHeaders(new Chess(), { resigned: Color.Black })
      ),
      checkmate: report(
        c.setGameHeaders(played(["f3", "e5", "g4", "Qh4#"]), {
          white: { name: "W" },
          black: { name: "B" },
        })
      ),
      stalemate: report(
        c.setGameHeaders(new Chess("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"))
      ),
      insufficient: report(
        c.setGameHeaders(new Chess("8/8/4k3/8/8/4KB2/8/8 w - - 0 1"))
      ),
      threefold: report(
        c.setGameHeaders(
          played(["Nf3", "Nf6", "Ng1", "Ng8", "Nf3", "Nf6", "Ng1", "Ng8"])
        )
      ),
      keepsExistingNames: report(c.setGameHeaders(existing)),
      getGameToSave: {
        keepsGameWithMoves: kept === withMoves,
        usesBoardWhenEmpty: fromBoard === board,
        boardHeaders: board.getHeaders(),
      },
      constants: {
        APP_GAME_EVENT: c.APP_GAME_EVENT,
        APP_GAME_SITE: c.APP_GAME_SITE,
      },
      isAppGameSite: [
        undefined,
        "",
        "Chess.daro",
        " Chess.daro ",
        "Chesskit.org",
        "chess.com",
        "Lichess",
      ].map((site) => [site ?? null, c.isAppGameSite(site)]),
    };
  } finally {
    restore();
  }
};

const tablesSection = (c: ChessModule) => {
  const oneLine = (line: { cp?: number; mate?: number }) => ({
    lines: [{ pv: [], depth: 1, multiPv: 1, ...line }],
  });

  const castlingFen = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";
  const lines = [
    ["e1h1", "e8a8", "e1a1"],
    ["e1g1", "e8h8"],
    ["e1h1", "e1h1"],
    ["e8h8", "e1a1", "e1h1"],
    ["a1a2", "e1h1"],
  ];
  const fmt = ["KQkq", "K", "Q", "k", "q", "-", "Kq", "Qk"].map((rights) => {
    const fen = `r3k2r/8/8/8/8/8/8/R3K2R w ${rights} - 0 1`;
    return [rights, lines.map((line) => c.formatUciPv(fen, line))];
  });

  const toSan = c.moveLineUciToSan(new Chess().fen());
  const sanErrors = ["e2e4", "e7e5", "e2e4", "g1f3", "a1a1", "zzzz"].map(
    (m) => [m, toSan(m)]
  );

  const start = new Chess().fen();
  let illegal: unknown;
  try {
    illegal = c.getIsPieceSacrifice(start, "e2e5", ["e7e5"]);
  } catch (e) {
    illegal = { throws: message(e) };
  }

  const labelInputs: { cp?: number; mate?: number }[] = [
    { cp: 0 },
    { cp: 5 },
    { cp: -5 },
    { cp: 100 },
    { cp: -2550 },
    { cp: 12345 },
    { mate: 2 },
    { mate: -7 },
    { mate: 0 },
    {},
  ];

  return {
    evalBar: [
      -100000, -1500, -300, -99, -1, 0, 1, 49, 50, 99, 100, 149, 150, 1000,
      12345,
    ].map((cp) => [cp, c.getEvaluationBarValue(oneLine({ cp }))]),
    mates: [-5, -1, 1, 3, 12].map((mate) => [
      mate,
      c.getEvaluationBarValue(oneLine({ mate })),
    ]),
    labels: labelInputs.map((line) => [
      JSON.stringify(line),
      c.getLineEvalLabel(line),
    ]),
    uci: ["e2e4", "e7e8q", "a7a8n", "g1f3", "", "e2"].map((m) => [
      m,
      c.uciMoveParams(m),
    ]),
    castlingFen,
    fmt,
    sanErrors,
    sacrificeEdge: [
      ["start, no pv", c.getIsPieceSacrifice(start, "e2e4", [])],
      ["illegal move", illegal],
    ],
  };
};

export const run = async () => {
  let consoleErrors = 0;
  const realError = console.error;
  console.error = () => {
    consoleErrors++;
  };
  try {
    const c = await import("../../src/lib/chess");
    const positions = positionsSection(c);
    const games: Record<string, unknown> = {};
    for (const g of loadGames()) games[g.id] = gameEntry(c, g);
    const headers = headersSection(c);
    const tables = tablesSection(c);
    return { positions, games, headers, tables, consoleErrors };
  } finally {
    console.error = realError;
  }
};
