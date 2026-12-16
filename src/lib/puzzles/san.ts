import { Chess } from "chess.js";

export interface UciMove {
  from: string;
  to: string;
  promotion?: string;
}

export const parseUci = (uci: string): UciMove => ({
  from: uci.slice(0, 2),
  to: uci.slice(2, 4),
  promotion: uci.length > 4 ? uci[4].toLowerCase() : undefined,
});

export const toUci = (move: UciMove): string =>
  `${move.from}${move.to}${move.promotion ? move.promotion.toLowerCase() : ""}`;

/** SAN of a UCI move in a position, or undefined when it is not legal. */
export const uciToSan = (fen: string, uci: string): string | undefined => {
  try {
    return new Chess(fen).move(parseUci(uci)).san;
  } catch {
    return undefined;
  }
};

/**
 * SAN of a line of UCI moves starting at fen. Stops at the first illegal move,
 * so the result may be shorter than the input.
 */
export const uciLineToSan = (
  fen: string,
  uciMoves: readonly string[]
): string[] => {
  const chess = new Chess(fen);
  const out: string[] = [];
  for (const uci of uciMoves) {
    try {
      out.push(chess.move(parseUci(uci)).san);
    } catch {
      break;
    }
  }
  return out;
};

/**
 * A line as text with move numbers, for example "12. Nf3 Nc6 13. Bb5" or
 * "12... Qxf2+ 13. Rxf2". Uses the move number and side from the FEN.
 */
export const formatLine = (
  fen: string,
  uciMoves: readonly string[]
): string => {
  const parts = fen.trim().split(/\s+/);
  let white = parts[1] !== "b";
  let number = Math.max(1, parseInt(parts[5] ?? "1", 10) || 1);
  const sans = uciLineToSan(fen, uciMoves);
  const out: string[] = [];
  sans.forEach((san, i) => {
    if (white) out.push(`${number}.`);
    else if (i === 0) out.push(`${number}...`);
    out.push(san);
    if (!white) number++;
    white = !white;
  });
  return out.join(" ");
};
