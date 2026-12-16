// Raw UCI engine output (`info` and `bestmove` lines) to a stored evaluation.
import { formatUciPv } from "@/lib/chess";
import type { LineEval, PositionEval } from "@/types/eval";

/** The token after the first token equal to `property`, if any. */
export const getResultProperty = (
  result: string,
  property: string
): string | undefined => {
  const tokens = result.split(" ");
  const at = tokens.indexOf(property);
  if (at === -1 || at + 1 >= tokens.length) return undefined;
  return tokens[at + 1];
};

/**
 * Comparator: winning mates first (shortest first), then centipawns from high
 * to low, then losing mates (longest first). Scores from the side to move.
 */
export const sortLines = (a: LineEval, b: LineEval): number => {
  if (a.mate !== undefined && b.mate !== undefined) {
    if (a.mate > 0 && b.mate < 0) return -1;
    if (a.mate < 0 && b.mate > 0) return 1;
    return a.mate - b.mate;
  }
  if (a.mate !== undefined) return -a.mate;
  if (b.mate !== undefined) return b.mate;
  return (b.cp ?? 0) - (a.cp ?? 0);
};

const optionalInt = (text: string | undefined): number | undefined =>
  text === undefined ? undefined : parseInt(text, 10);

/** One candidate line from an `info` line, or nothing when it is not one. */
const readInfoLine = (text: string, fen: string): LineEval | undefined => {
  const tokens = text.split(" ");
  const pvAt = tokens.indexOf("pv");
  if (pvAt === -1 || pvAt + 1 >= tokens.length) return undefined;

  const multiPv = getResultProperty(text, "multipv");
  const depth = getResultProperty(text, "depth");
  if (multiPv === undefined || depth === undefined) return undefined;

  return {
    pv: formatUciPv(fen, tokens.slice(pvAt + 1)),
    cp: optionalInt(getResultProperty(text, "cp")),
    mate: optionalInt(getResultProperty(text, "mate")),
    depth: parseInt(depth, 10),
    multiPv: parseInt(multiPv, 10),
  };
};

/** Negates a non-zero score; 0 and undefined are kept as they are. */
const flip = (score: number | undefined): number | undefined =>
  score ? -score : score;

export const parseEvaluationResults = (
  results: string[],
  fen: string
): PositionEval => {
  const byMultiPv = new Map<number, LineEval>();
  let bestMove: string | undefined;

  for (const text of results) {
    if (text.startsWith("bestmove")) {
      const move = getResultProperty(text, "bestmove");
      if (move !== undefined) bestMove = move;
      continue;
    }
    if (!text.startsWith("info")) continue;

    const candidate = readInfoLine(text, fen);
    if (!candidate) continue;
    const stored = byMultiPv.get(candidate.multiPv);
    if (!stored || candidate.depth >= stored.depth) {
      byMultiPv.set(candidate.multiPv, candidate);
    }
  }

  // Sorted on the scores as printed (side to move), then turned to White's.
  const sorted = [...byMultiPv.values()]
    .sort((a, b) => a.multiPv - b.multiPv)
    .sort(sortLines);
  const whiteToMove = fen.split(" ")[1] === "w";
  const lines = whiteToMove
    ? sorted
    : sorted.map((line) => ({
        pv: line.pv,
        cp: flip(line.cp),
        mate: flip(line.mate),
        depth: line.depth,
        multiPv: line.multiPv,
      }));

  const evaluation: PositionEval = { lines };
  if (bestMove !== undefined) evaluation.bestMove = bestMove;
  return evaluation;
};
