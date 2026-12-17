import { MoveClassification } from "@/types/enums";
import type { LineEval } from "@/types/eval";

/** "16.Qc2" for White, "16…Bxe3" for Black. `ply` counts from 1. */
export const formatMoveLabel = (ply: number, san: string): string => {
  const moveNumber = Math.ceil(ply / 2);
  return ply % 2 === 1 ? `${moveNumber}.${san}` : `${moveNumber}…${san}`;
};

/** Mono evaluation from White's side: "+0.22", "−1.40", "#3", "#−2". */
export const formatEval = (
  line: Pick<LineEval, "cp" | "mate"> | undefined
): string | undefined => {
  if (!line) return undefined;
  if (line.mate !== undefined && line.mate !== 0) {
    return line.mate > 0 ? `#${line.mate}` : `#−${Math.abs(line.mate)}`;
  }
  if (line.cp === undefined) return undefined;
  const value = (line.cp / 100).toFixed(2);
  if (line.cp > 0) return `+${value}`;
  if (line.cp < 0) return `−${value.slice(1)}`;
  return "0.00";
};

const VERDICT: Record<MoveClassification, string> = {
  [MoveClassification.Splendid]: "is brilliant, a sound sacrifice",
  [MoveClassification.Perfect]: "is the only good move",
  [MoveClassification.Best]: "is the best move",
  [MoveClassification.Excellent]: "is excellent",
  [MoveClassification.Okay]: "is a good move",
  [MoveClassification.Opening]: "is a book move",
  [MoveClassification.Forced]: "is forced",
  [MoveClassification.Inaccuracy]: "is an inaccuracy",
  [MoveClassification.Mistake]: "is a mistake",
  [MoveClassification.Blunder]: "is a blunder",
};

export const isErrorClassification = (c?: MoveClassification): boolean =>
  c === MoveClassification.Inaccuracy ||
  c === MoveClassification.Mistake ||
  c === MoveClassification.Blunder;

export interface ReviewHeadlineInput {
  ply: number;
  san: string;
  classification: MoveClassification;
  /** The engine's preferred move in the position before, in SAN. */
  bestSan?: string;
  opening?: string;
}

/** The headline in parts, so the moves can be drawn in figurine notation. */
export interface ReviewHeadlineParts {
  /** The move number prefix, "16." or "16…". */
  number: string;
  san: string;
  /** "is an inaccuracy", "is a book move" and so on. */
  verdict: string;
  /** The engine's preferred move, set for errors only. */
  bestSan?: string;
  /** The opening name, set for book moves only. */
  opening?: string;
}

export const reviewHeadlineParts = ({
  ply,
  san,
  classification,
  bestSan,
  opening,
}: ReviewHeadlineInput): ReviewHeadlineParts => {
  const label = formatMoveLabel(ply, san);
  const parts: ReviewHeadlineParts = {
    number: label.slice(0, label.length - san.length),
    san,
    verdict: VERDICT[classification],
  };
  if (isErrorClassification(classification) && bestSan && bestSan !== san) {
    parts.bestSan = bestSan;
  } else if (classification === MoveClassification.Opening && opening) {
    parts.opening = opening;
  }
  return parts;
};

/**
 * One plain sentence about the selected move, built only from data the
 * review already computed, e.g. "16.Qc2 is an inaccuracy: the engine
 * preferred Bxa7."
 */
export const buildReviewHeadline = (input: ReviewHeadlineInput): string => {
  const p = reviewHeadlineParts(input);
  const label = `${p.number}${p.san}`;
  if (p.bestSan)
    return `${label} ${p.verdict}: the engine preferred ${p.bestSan}.`;
  if (p.opening) return `${label} ${p.verdict}, ${p.opening}.`;
  return `${label} ${p.verdict}.`;
};

/** Short explanation of the evaluation swing for errors, or undefined. */
export const describeSwing = (
  before: Pick<LineEval, "cp" | "mate"> | undefined,
  after: Pick<LineEval, "cp" | "mate"> | undefined,
  moverIsWhite: boolean
): string | undefined => {
  if (!before || !after) return undefined;
  const score = (l: Pick<LineEval, "cp" | "mate">) =>
    l.mate !== undefined && l.mate !== 0
      ? Math.sign(l.mate) * 100000
      : (l.cp ?? 0);
  const mover = (v: number) => (moverIsWhite ? v : -v);
  const b = mover(score(before));
  const a = mover(score(after));

  if (a <= -100000) return "It allows a forced mate.";
  if (b >= 100000 && a < 100000) return "It lets a forced mate slip.";
  if (b >= 300 && a < 150) return "A winning position slips away.";
  if (b > -150 && a <= -300) return "A playable position becomes a losing one.";
  return undefined;
};

/**
 * The one description of the played move's quality, shared by the verdict,
 * the actions under it and the preview banner, so they never disagree.
 */
export interface PlayedMoveQuality {
  /** Annotation after the move in text: "?!", "?", "??", "!!" or "". */
  glyph: string;
  /** With its article, for "Why it's …": "an inaccuracy", "a good move". */
  word: string;
  /** Inaccuracy, mistake or blunder. */
  isError: boolean;
}

const QUALITY_WORD: Record<MoveClassification, string> = {
  [MoveClassification.Splendid]: "brilliant",
  [MoveClassification.Perfect]: "the only good move",
  [MoveClassification.Best]: "the best move",
  [MoveClassification.Excellent]: "excellent",
  [MoveClassification.Okay]: "a good move",
  [MoveClassification.Opening]: "a book move",
  [MoveClassification.Forced]: "forced",
  [MoveClassification.Inaccuracy]: "an inaccuracy",
  [MoveClassification.Mistake]: "a mistake",
  [MoveClassification.Blunder]: "a blunder",
};

const QUALITY_GLYPH: Partial<Record<MoveClassification, string>> = {
  [MoveClassification.Splendid]: "!!",
  [MoveClassification.Inaccuracy]: "?!",
  [MoveClassification.Mistake]: "?",
  [MoveClassification.Blunder]: "??",
};

export const playedMoveQuality = (
  classification?: MoveClassification
): PlayedMoveQuality | undefined =>
  classification
    ? {
        glyph: QUALITY_GLYPH[classification] ?? "",
        word: QUALITY_WORD[classification],
        isError: isErrorClassification(classification),
      }
    : undefined;

/**
 * What the review offers beside a played move that was not the engine's
 * choice: after an error, "Best" and "Why it's a mistake"; after a fine move,
 * only "Engine's choice", which does not suggest the move was wrong.
 */
export const reviewActions = (
  classification: MoveClassification | undefined,
  playedBest: boolean
): { alternative?: "Best" | "Engine's choice"; why?: string } => {
  if (playedBest) return {};
  const q = playedMoveQuality(classification);
  if (q?.isError) return { alternative: "Best", why: `Why it's ${q.word}` };
  return { alternative: "Engine's choice" };
};
