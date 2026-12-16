// Finds chess moves inside lesson prose so the UI can draw them in figurine
// notation. Pure.
//
// - Piece moves ("Nf3", "Bxc6+", "Qd2") are always moves.
// - Pawn moves only count with a move number ("1.e4", "3...exd4"); a bare
//   "e4" stays text because lessons use it for squares too, and a pawn move
//   looks the same in both notations anyway.
// - Castling stays text (it has no figurine).
// The side that plays a piece move comes from its move number, or from the
// position given: the side to move if the move is legal for it, else the
// other side if legal for that one, else the side named last in the same
// sentence ("White" or "Black"), else `fallback`.
import { Chess } from "chess.js";

export type TextSegment =
  | { kind: "text"; text: string }
  | {
      kind: "move";
      san: string;
      side: "w" | "b";
      /** The move number as written, e.g. "12." or "3...", if any. */
      number?: string;
    };

const SAN_CORE =
  "[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|[a-h](?:x[a-h])?[1-8](?:=[QRBN])?[+#]?";
// A number ("12." or "12...") then a move, or a bare piece move.
const MOVE_RE = new RegExp(
  `(?<![\\w.])(?:(\\d{1,3}\\.(?:\\.\\.)?\\s?)(${SAN_CORE})|([KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?))(?![\\w])`,
  "g"
);

const withTurn = (fen: string, side: "w" | "b"): string => {
  const parts = fen.split(" ");
  if (parts.length < 2) return fen;
  parts[1] = side;
  if (parts.length > 3) parts[3] = "-";
  return parts.join(" ");
};

const legalFor = (fen: string, side: "w" | "b", san: string): boolean => {
  try {
    const chess = new Chess(withTurn(fen, side));
    chess.move(san);
    return true;
  } catch {
    return false;
  }
};

/** Side that plays `san` in `fen`, see the header. */
export const sideForMove = (
  san: string,
  fen: string | undefined,
  fallback: "w" | "b"
): "w" | "b" => {
  if (!fen) return fallback;
  const toMove = fen.split(" ")[1] === "b" ? "b" : "w";
  const other = toMove === "w" ? "b" : "w";
  if (legalFor(fen, toMove, san)) return toMove;
  if (legalFor(fen, other, san)) return other;
  return fallback;
};

/** The side named last ("White" or "Black") in the sentence before `index`. */
export const sideNamedBefore = (
  text: string,
  index: number
): "w" | "b" | undefined => {
  const before = text.slice(0, index);
  const sentence = before.slice(
    Math.max(
      before.lastIndexOf(". "),
      before.lastIndexOf("! "),
      before.lastIndexOf("? ")
    ) + 1
  );
  const w = sentence.lastIndexOf("White");
  const b = sentence.lastIndexOf("Black");
  if (w < 0 && b < 0) return undefined;
  return w > b ? "w" : "b";
};

/** Splits prose into text and move segments. */
export const splitMoveText = (
  text: string,
  options: { fen?: string; fallback?: "w" | "b" } = {}
): TextSegment[] => {
  const fallback = options.fallback ?? "w";
  const out: TextSegment[] = [];
  let last = 0;
  for (const m of text.matchAll(MOVE_RE)) {
    const index = m.index ?? 0;
    if (index > last) out.push({ kind: "text", text: text.slice(last, index) });
    const number = m[1];
    if (number) {
      const san = m[2];
      out.push({
        kind: "move",
        san,
        side: number.includes("...") ? "b" : "w",
        number,
      });
    } else {
      const san = m[3];
      // The position decides when it can; else a side named in the sentence.
      const named = sideNamedBefore(text, index);
      const side = sideForMove(san, options.fen, named ?? fallback);
      out.push({ kind: "move", san, side });
    }
    last = index + m[0].length;
  }
  if (last < text.length) out.push({ kind: "text", text: text.slice(last) });
  return out;
};
