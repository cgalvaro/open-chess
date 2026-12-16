import { requireNode, setNags } from "./tree";
import { GameTree, NodeId } from "./types";

/** Move assessment NAGs, written as suffixes after the move. */
export const NAG_GOOD = 1;
export const NAG_MISTAKE = 2;
export const NAG_BRILLIANT = 3;
export const NAG_BLUNDER = 4;
export const NAG_INTERESTING = 5;
export const NAG_DUBIOUS = 6;

/** PGN suffix annotations and the NAG each one stands for. */
export const SUFFIX_TO_NAG: Readonly<Record<string, number>> = {
  "!": NAG_GOOD,
  "?": NAG_MISTAKE,
  "!!": NAG_BRILLIANT,
  "??": NAG_BLUNDER,
  "!?": NAG_INTERESTING,
  "?!": NAG_DUBIOUS,
};

const NAG_TO_SUFFIX: Readonly<Record<number, string>> = Object.fromEntries(
  Object.entries(SUFFIX_TO_NAG).map(([suffix, nag]) => [nag, suffix])
);

/** PGN suffix for NAGs 1 to 6, undefined for the others. */
export const nagToSuffix = (nag: number): string | undefined =>
  NAG_TO_SUFFIX[nag];

/** Display glyphs for the common NAGs, as Lichess shows them. */
const NAG_GLYPHS: Readonly<Record<number, string>> = {
  1: "!",
  2: "?",
  3: "!!",
  4: "??",
  5: "!?",
  6: "?!",
  7: "□",
  10: "=",
  13: "∞",
  14: "⩲",
  15: "⩱",
  16: "±",
  17: "∓",
  18: "+−",
  19: "−+",
  22: "⨀",
  23: "⨀",
  32: "⟳",
  33: "⟳",
  36: "→",
  37: "→",
  40: "↑",
  41: "↑",
  132: "⇆",
  133: "⇆",
  140: "∆",
  146: "N",
};

/** Glyph to display for a NAG, falling back to "$n". */
export const nagToGlyph = (nag: number): string => NAG_GLYPHS[nag] ?? `$${nag}`;

export const isMoveAssessmentNag = (nag: number): boolean =>
  nag >= NAG_GOOD && nag <= NAG_DUBIOUS;

/**
 * Sets the move assessment (!, ?, !!, ??, !?, ?!) of a node, replacing any
 * previous one and keeping other NAGs. undefined clears it.
 */
export const setMoveAssessment = (
  tree: GameTree,
  id: NodeId,
  nag: number | undefined
): GameTree => {
  const others = requireNode(tree, id).nags.filter(
    (value) => !isMoveAssessmentNag(value)
  );
  return setNags(tree, id, nag === undefined ? others : [nag, ...others]);
};
