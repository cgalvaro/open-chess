/**
 * Node ids are paths of UCI moves from the root, separated by "/".
 * The root is "/", its child 1. e4 is "/e2e4", then 1... e5 is "/e2e4/e7e5".
 * Ids never change when siblings are promoted or deleted, so UI state can
 * keep pointing at a node. Two nodes reaching the same position by
 * different move orders have different ids (transpositions are not merged).
 */
export type NodeId = string;

export const ROOT_ID: NodeId = "/";

export type PromotionPiece = "q" | "r" | "b" | "n";

export interface TreeMove {
  readonly san: string;
  /** from + to + promotion, for example "e2e4", "e1g1", "e7e8q". */
  readonly uci: string;
  readonly from: string;
  readonly to: string;
  readonly promotion?: PromotionPiece;
}

export interface TreeNode {
  readonly id: NodeId;
  /**
   * Half-moves played since the standard game start, derived from the FEN
   * move counters. The root of a normal game has ply 0, 1. e4 has ply 1.
   * Odd plies are white moves. Move number is Math.ceil(ply / 2).
   */
  readonly ply: number;
  /** Position after the move (the starting position for the root). */
  readonly fen: string;
  /** Undefined only on the root. */
  readonly move?: TreeMove;
  /** Comment written after the move. On the root: comment before the first move. */
  readonly comment?: string;
  /**
   * Comment written before the move at the start of a variation, as in
   * "( {Better is} 12... Nf6 )". Only kept on nodes that start a variation.
   */
  readonly startingComment?: string;
  /** Numeric Annotation Glyphs, for example 1 for "!" and 4 for "??". */
  readonly nags: readonly number[];
  /** First child is the main continuation, the others are variations. */
  readonly children: readonly TreeNode[];
}

export type GameResult = "1-0" | "0-1" | "1/2-1/2" | "*";

export interface GameTree {
  /** PGN headers in insertion order. "Result" is kept in sync with result. */
  readonly headers: Readonly<Record<string, string>>;
  readonly root: TreeNode;
  readonly result: GameResult;
}

/** A move as the board or an engine line gives it. */
export type MoveInput =
  | string
  | { from: string; to: string; promotion?: string };

/** Return value of operations that also move the cursor. */
export interface TreeUpdate {
  readonly tree: GameTree;
  /** Node the cursor should point at after the operation. */
  readonly nodeId: NodeId;
}
