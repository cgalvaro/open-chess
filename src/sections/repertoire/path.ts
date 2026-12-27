import { Chess, DEFAULT_POSITION } from "chess.js";
import { formatMovesParam, parseMovesParam } from "@/lib/explorer";
import type { Side } from "@/lib/repertoire";

export type View = "overview" | "build" | "train";

/** A line from the starting position: every move twice, and the FENs around them. */
export interface Line {
  sans: string[];
  ucis: string[];
  /** Before the first move and after every move. */
  fens: string[];
}

/** Everything the address says about the page. */
export interface Place {
  side: Side;
  view: View;
  line: Line;
  /** Training moves that are not due yet. */
  practice: boolean;
}

type Query = Record<string, string | string[] | undefined>;

/** Plays moves from the start and stops at the first illegal one. */
export const readLine = (moves: readonly string[]): Line => {
  const chess = new Chess();
  const line: Line = { sans: [], ucis: [], fens: [DEFAULT_POSITION] };
  for (const san of moves) {
    try {
      const move = chess.move(san);
      line.sans.push(move.san);
      line.ucis.push(move.from + move.to + (move.promotion ?? ""));
      line.fens.push(chess.fen());
    } catch {
      break;
    }
  }
  return line;
};

export const readPlace = (query: Query): Place => ({
  side: query.side === "black" ? "b" : "w",
  view:
    query.view === "build" || query.view === "train" ? query.view : "overview",
  line: readLine(parseMovesParam(query.moves)),
  practice: query.practice === "1",
});

export const placeHref = ({
  side,
  view = "overview",
  sans = [],
  practice = false,
}: {
  side: Side;
  view?: View;
  sans?: readonly string[];
  practice?: boolean;
}): string => {
  const parts = [`side=${side === "b" ? "black" : "white"}`];
  if (view !== "overview") parts.push(`view=${view}`);
  // "=" of a promotion would end the value.
  if (sans.length)
    parts.push(`moves=${formatMovesParam(sans).replace(/=/g, "%3D")}`);
  if (practice) parts.push("practice=1");
  return `/repertoire?${parts.join("&")}`;
};
