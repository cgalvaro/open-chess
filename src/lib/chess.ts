// Chess helpers on top of chess.js: PGN loading, game headers, the stored
// game record, position facts, material, captured pieces, the sacrifice and
// recapture tests of the move classification, evaluation labels and engine
// line formatting. Stateless: every function builds its own chess.js board.
import { Chess, type Move, type PieceSymbol, type Square } from "chess.js";
// The leaf file, not the barrel: the review classification imports this module.
import { getLineWinPercentage } from "@/lib/review/winPercentage";
import { chessForMainLine, parsePgn } from "@/lib/tree";
import { Color } from "@/types/enums";
import type { EvaluateGameParams, LineEval, PositionEval } from "@/types/eval";
import type { Game, Player } from "@/types/game";

// ---------------------------------------------------------------------------
// UCI moves

/** Splits a UCI move into chess.js move fields, by position, unchecked. */
export const uciMoveParams = (
  uciMove: string
): { from: Square; to: Square; promotion?: string | undefined } => {
  const promotion = uciMove.slice(4, 5);
  return {
    from: uciMove.slice(0, 2) as Square,
    to: uciMove.slice(2, 4) as Square,
    promotion: promotion === "" ? undefined : promotion,
  };
};

const uciOfMove = (move: { from: string; to: string; promotion?: string }) =>
  `${move.from}${move.to}${move.promotion ?? ""}`;

// ---------------------------------------------------------------------------
// Loading a game

/** FENs before every move plus the final FEN, and the moves in UCI. */
export const getEvaluateGameParams = (game: Chess): EvaluateGameParams => {
  const history = game.history({ verbose: true });
  if (history.length === 0) {
    throw new Error(
      "Cannot build evaluation parameters of a game without moves"
    );
  }
  const fens = history.map((move) => move.before);
  fens.push(history[history.length - 1].after);
  return { fens, uciMoves: history.map(uciOfMove) };
};

/**
 * Loads a PGN with chess.js. When chess.js refuses the text, the project's
 * own PGN reader gets a second chance (escape lines, text glyphs); its main
 * line becomes the game. If both fail, chess.js's error is thrown.
 */
export const getGameFromPgn = (pgn: string): Chess => {
  const game = new Chess();
  try {
    game.loadPgn(pgn);
    return game;
  } catch (chessJsError) {
    try {
      return chessForMainLine(parsePgn(pgn));
    } catch {
      throw chessJsError;
    }
  }
};

// ---------------------------------------------------------------------------
// Headers and the stored record

export const APP_GAME_EVENT = "Open Chess game" as const;
export const APP_GAME_SITE = "Open Chess" as const;

/** Site values written by this app, now and by older saved games (games
 * saved before the renames carry "Chess.daro" or "Chesskit.org"). */
const APP_SITES: readonly string[] = [
  APP_GAME_SITE,
  "Chess.daro",
  "Chesskit.org",
];

export const isAppGameSite = (site?: string): boolean => {
  if (typeof site !== "string" || site === "") return false;
  return APP_SITES.includes(site.trim());
};

const twoDigits = (n: number) => String(n).padStart(2, "0");

const todayPgnDate = (): string => {
  const now = new Date();
  return `${now.getUTCFullYear()}.${twoDigits(now.getUTCMonth() + 1)}.${twoDigits(now.getUTCDate())}`;
};

const pickName = (
  given: string | undefined,
  header: string | undefined,
  fallback: string
): string => {
  if (typeof given === "string" && given !== "") return given;
  if (header !== undefined && header !== "?") return header;
  return fallback;
};

export const setGameHeaders = (
  game: Chess,
  params: { white?: Player; black?: Player; resigned?: Color } = {}
): Chess => {
  game.setHeader("Event", APP_GAME_EVENT);
  game.setHeader("Site", APP_GAME_SITE);
  game.setHeader("Date", todayPgnDate());

  const current = game.getHeaders();
  const whiteName = pickName(params.white?.name, current.White, "White");
  const blackName = pickName(params.black?.name, current.Black, "Black");
  game.setHeader("White", whiteName);
  game.setHeader("Black", blackName);

  if (params.white?.rating)
    game.setHeader("WhiteElo", String(params.white.rating));
  if (params.black?.rating)
    game.setHeader("BlackElo", String(params.black.rating));

  const finish = (result: string, termination: string) => {
    game.setHeader("Result", result);
    game.setHeader("Termination", termination);
  };

  if (params.resigned === Color.White) {
    finish("0-1", `${blackName} won by resignation`);
  } else if (params.resigned === Color.Black) {
    finish("1-0", `${whiteName} won by resignation`);
  }

  if (game.isCheckmate()) {
    const whiteMated = game.turn() === Color.White;
    finish(
      whiteMated ? "0-1" : "1-0",
      `${whiteMated ? blackName : whiteName} won by checkmate`
    );
  }
  if (game.isInsufficientMaterial())
    finish("1/2-1/2", "Draw by insufficient material");
  if (game.isStalemate()) finish("1/2-1/2", "Draw by stalemate");
  if (game.isThreefoldRepetition())
    finish("1/2-1/2", "Draw by threefold repetition");

  return game;
};

/** The game when it has moves, otherwise the board with fresh headers. */
export const getGameToSave = (game: Chess, board: Chess): Chess =>
  game.history().length > 0 ? game : setGameHeaders(board);

const playerFromHeaders = (
  name: string | undefined,
  elo: string | undefined,
  fallback: string
): Player => ({
  name: name ? name : fallback,
  rating: typeof elo === "string" && elo !== "" ? Number(elo) : undefined,
});

export const formatGameToDatabase = (game: Chess): Omit<Game, "id"> => {
  const h: Record<string, string | undefined> = game.getHeaders();
  return {
    pgn: game.pgn(),
    event: h.Event,
    site: h.Site,
    date: h.Date,
    round: h.Round ?? "?",
    white: playerFromHeaders(h.White, h.WhiteElo, "White"),
    black: playerFromHeaders(h.Black, h.BlackElo, "Black"),
    result: h.Result,
    termination: h.Termination,
    timeControl: h.TimeControl,
  };
};

// ---------------------------------------------------------------------------
// Position facts

export const isCheck = (fen: string): boolean => new Chess(fen).inCheck();

export const getIsStalemate = (fen: string): boolean =>
  new Chess(fen).isStalemate();

export const getWhoIsCheckmated = (fen: string): "w" | "b" | null => {
  const board = new Chess(fen);
  return board.isCheckmate() ? board.turn() : null;
};

// ---------------------------------------------------------------------------
// Material

const POINTS: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const balanceOf = (board: Chess): number => {
  let balance = 0;
  for (const rank of board.board()) {
    for (const square of rank) {
      if (!square) continue;
      balance +=
        square.color === Color.White
          ? POINTS[square.type]
          : -POINTS[square.type];
    }
  }
  return balance;
};

/** White's material minus Black's, in classical points. */
export const getMaterialDifference = (fen: string): number =>
  balanceOf(new Chess(fen));

/** Captured piece kinds in report order, with the size of a full set. */
const FULL_SET: [letter: string, count: number][] = [
  ["P", 8],
  ["B", 2],
  ["N", 2],
  ["R", 2],
  ["Q", 1],
];

/** What `color` has taken from the other side, against a full starting set. */
export const getCapturedPieces = (
  fen: string,
  color: Color
): { piece: string; count: number }[] => {
  const placement = fen.split(" ")[0] ?? "";
  const victim = color === Color.White ? Color.Black : Color.White;
  const onBoard = new Map<string, number>();
  for (const ch of placement) onBoard.set(ch, (onBoard.get(ch) ?? 0) + 1);

  return FULL_SET.map(([letter, full]) => {
    const symbol = victim === Color.White ? letter : letter.toLowerCase();
    return {
      piece: `${victim}${letter}`,
      count: Math.max(0, full - (onBoard.get(symbol) ?? 0)),
    };
  });
};

// ---------------------------------------------------------------------------
// Sacrifice and recapture

/** Both moves land on one square, and a piece stood there before the first. */
export const isSimplePieceRecapture = (
  fen: string,
  uciMoves: [string, string]
): boolean => {
  const board = new Chess(fen);
  const target = uciMoveParams(uciMoves[0]).to;
  if (target !== uciMoveParams(uciMoves[1]).to) return false;
  return !!board.get(target);
};

/** Removes equal trades: the common part of two multisets of piece kinds. */
const cancelEqualTrades = (a: PieceSymbol[], b: PieceSymbol[]) => {
  const left = [...a];
  const right: PieceSymbol[] = [];
  for (const piece of b) {
    const at = left.indexOf(piece);
    if (at >= 0) left.splice(at, 1);
    else right.push(piece);
  }
  return [left, right] as const;
};

export const getIsPieceSacrifice = (
  fen: string,
  playedMove: string,
  bestLinePvToPlay: string[]
): boolean => {
  if (bestLinePvToPlay.length === 0) return false;

  const board = new Chess(fen);
  const mover = board.turn();
  const startBalance = getMaterialDifference(fen);

  const sequence = [playedMove, ...bestLinePvToPlay];
  if (sequence.length % 2 === 1) sequence.pop();

  const takenBy: Record<"w" | "b", PieceSymbol[]> = { w: [], b: [] };
  let quietInARow = 0;
  for (const uci of sequence) {
    let played: Move;
    try {
      played = board.move(uciMoveParams(uci));
    } catch (error) {
      console.error(error);
      return false;
    }
    if (played.captured) {
      takenBy[played.color].push(played.captured);
      quietInARow = 0;
    } else {
      quietInARow += 1;
      if (quietInARow >= 2) break;
    }
  }

  const [white, black] = cancelEqualTrades(takenBy.w, takenBy.b);
  const onlyPawns = [...white, ...black].every((piece) => piece === "p");
  if (Math.abs(white.length - black.length) <= 1 && onlyPawns) return false;

  const change = balanceOf(board) - startBalance;
  return (mover === Color.White ? change : -change) < 0;
};

// ---------------------------------------------------------------------------
// Evaluation labels

export const getEvaluationBarValue = (
  position: PositionEval
): { whiteBarPercentage: number; label: string } => {
  const best = position.lines[0];
  const whiteBarPercentage = getLineWinPercentage(best);

  let label: string;
  if (best.mate) {
    label = `M${Math.abs(best.mate)}`;
  } else if (!best.cp) {
    label = "0.0";
  } else {
    const pawns = Math.abs(best.cp) / 100;
    label = pawns.toFixed(1);
    if (label.length > 3) label = pawns.toFixed(0);
  }
  return { whiteBarPercentage, label };
};

export const getLineEvalLabel = (
  line: Pick<LineEval, "cp" | "mate">
): string => {
  if (line.cp !== undefined) {
    const sign = line.cp > 0 ? "+" : line.cp < 0 ? "-" : "";
    return `${sign}${(Math.abs(line.cp) / 100).toFixed(2)}`;
  }
  if (line.mate) {
    return line.mate > 0 ? `+M${line.mate}` : `-M${-line.mate}`;
  }
  return "?";
};

// ---------------------------------------------------------------------------
// Engine lines

/** King-takes-rook castling text and its king-destination form, per right. */
const ROOK_CASTLING = new Map<string, [right: string, kingForm: string]>([
  ["e1h1", ["K", "e1g1"]],
  ["e1a1", ["Q", "e1c1"]],
  ["e8h8", ["k", "e8g8"]],
  ["e8a8", ["q", "e8c8"]],
]);

/** Rewrites king-takes-rook castling to king-destination, once per right. */
export const formatUciPv = (fen: string, uciMoves: string[]): string[] => {
  const rights = fen.split(" ")[2];
  if (rights === undefined) throw new Error(`No castling field in FEN: ${fen}`);
  const unused = new Set(rights === "-" ? [] : rights.split(""));

  return uciMoves.map((uci) => {
    const castling = ROOK_CASTLING.get(uci);
    if (!castling) return uci;
    const [right, kingForm] = castling;
    if (!unused.has(right)) return uci;
    unused.delete(right);
    return kingForm;
  });
};

/** A converter from UCI to SAN that plays each move on its own board. */
export const moveLineUciToSan = (
  fen: string
): ((moveUci: string) => string) => {
  const board = new Chess(fen);
  return (moveUci: string): string => {
    try {
      return board.move(uciMoveParams(moveUci)).san;
    } catch {
      return moveUci;
    }
  };
};
