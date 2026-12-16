/*
 * SAN split into what notation draws: piece letters (shown as figurines or
 * letters) and plain text (squares, captures, promotion sign, castling,
 * check and mate marks, annotation glyphs). Pure, no chess engine.
 */

export type SanPiece = "K" | "Q" | "R" | "B" | "N";

export type SanPart =
  | { kind: "piece"; piece: SanPiece }
  | { kind: "text"; text: string };

export interface ParsedSan {
  /** Pieces and text in reading order. Joining them gives the input back. */
  parts: SanPart[];
  /** The moving piece; undefined for a pawn move or castling. */
  piece?: SanPiece;
  /** The piece a pawn promotes to. */
  promotion?: SanPiece;
  castle?: "short" | "long";
  capture: boolean;
  /** "+" for check, "#" for mate. */
  check?: "+" | "#";
}

const PIECES = new Set(["K", "Q", "R", "B", "N"]);

export const PIECE_NAMES: Record<SanPiece, string> = {
  K: "king",
  Q: "queen",
  R: "rook",
  B: "bishop",
  N: "knight",
};

const isPiece = (ch: string | undefined): ch is SanPiece =>
  !!ch && PIECES.has(ch);

/** Splits a SAN move such as "Nbxd7+", "exd8=Q#" or "O-O-O" into parts. */
export const parseSan = (input: string): ParsedSan => {
  const san = input.trim();
  // Suffix: check or mate, then annotation glyphs (!, ?, !?, ...).
  const suffixMatch = san.match(/([+#]?)([!?]*)$/);
  const checkMark = suffixMatch?.[1] ?? "";
  const glyphs = suffixMatch?.[2] ?? "";
  const body = san.slice(0, san.length - checkMark.length - glyphs.length);
  const suffix = checkMark + glyphs;
  const check = checkMark === "+" || checkMark === "#" ? checkMark : undefined;
  const capture = body.includes("x");

  const castle = body.match(/^(O-O(-O)?|0-0(-0)?)$/);
  if (castle) {
    return {
      parts: [{ kind: "text", text: san }],
      castle: castle[2] || castle[3] ? "long" : "short",
      capture: false,
      check,
    };
  }

  const parts: SanPart[] = [];
  const pushText = (text: string) => {
    if (!text) return;
    const last = parts[parts.length - 1];
    if (last?.kind === "text") last.text += text;
    else parts.push({ kind: "text", text });
  };

  let rest = body;
  let piece: SanPiece | undefined;
  if (isPiece(rest[0])) {
    piece = rest[0];
    parts.push({ kind: "piece", piece });
    rest = rest.slice(1);
  }

  let promotion: SanPiece | undefined;
  // A pawn reaching the last rank: "e8=Q", "exd1=N", or the bare "e8Q".
  const promo = piece ? null : rest.match(/^(.*[18])(=?)([QRBN])$/);
  if (promo && isPiece(promo[3])) {
    promotion = promo[3];
    pushText(promo[1] + promo[2]);
    parts.push({ kind: "piece", piece: promotion });
  } else {
    pushText(rest);
  }
  pushText(suffix);

  return { parts, piece, promotion, capture, check };
};

/** "14." before a White move, "14..." before a Black move that opens a line. */
export const moveNumberLabel = (ply: number, forceBlack = false): string => {
  const n = Math.floor(ply / 2) + 1;
  return ply % 2 === 0 ? `${n}.` : forceBlack ? `${n}...` : "";
};

/** Side to move for a ply index (0 = White's first move). */
export const sideOfPly = (ply: number): "w" | "b" =>
  ply % 2 === 0 ? "w" : "b";
