import { isWhitePly, moveNumberOfPly } from "./position";
import { GameTree, NodeId, TreeNode } from "./types";

export interface MoveToken {
  nodeId: NodeId;
  san: string;
  ply: number;
  moveNumber: number;
  isWhite: boolean;
  /**
   * Label to print before the move, or undefined when none is needed.
   * "12." before a white move, "12..." before a black move that opens a
   * row or follows a comment.
   */
  numberLabel?: string;
  nags: readonly number[];
  comment?: string;
  startingComment?: string;
  /** True when the node is on the game's main line. */
  isMainLine: boolean;
}

export interface MoveRow {
  /** Stable React key: id of the first move and the depth. */
  key: string;
  /** 0 for the main line, 1 for its variations, 2 for variations inside them. */
  depth: number;
  /** Id of the node the row's first move is played from. */
  parentId: NodeId;
  /** True when the row starts a variation (not a main line continuation). */
  isVariationStart: boolean;
  moves: MoveToken[];
}

export interface MoveListModel {
  /** Comment before the first move. */
  rootComment?: string;
  rows: MoveRow[];
}

/**
 * Flattens the tree into rows for an indented move list. Each row is a run
 * of moves at one depth. Variations to a move are emitted as rows at
 * depth + 1 right after the row holding that move, then the parent line
 * continues in a new row (whose first black move gets a "N..." label),
 * the same order as PGN.
 */
export const buildMoveList = (tree: GameTree): MoveListModel => {
  const rows: MoveRow[] = [];

  const token = (
    node: TreeNode,
    needsNumber: boolean,
    isMainLine: boolean
  ): MoveToken => {
    const moveNumber = moveNumberOfPly(node.ply);
    const isWhite = isWhitePly(node.ply);
    const numberLabel = isWhite
      ? `${moveNumber}.`
      : needsNumber
        ? `${moveNumber}...`
        : undefined;
    return {
      nodeId: node.id,
      san: node.move?.san ?? "",
      ply: node.ply,
      moveNumber,
      isWhite,
      ...(numberLabel ? { numberLabel } : {}),
      nags: node.nags,
      ...(node.comment ? { comment: node.comment } : {}),
      ...(node.startingComment
        ? { startingComment: node.startingComment }
        : {}),
      isMainLine,
    };
  };

  // Emits the line that starts with `first` (a child of `parent`).
  const emitLine = (
    parent: TreeNode,
    first: TreeNode,
    depth: number,
    isMainLine: boolean,
    isVariationStart: boolean
  ) => {
    let row: MoveRow | undefined;
    let rowParent = parent;
    let startsVariation = isVariationStart;
    let needsNumber = true;
    let node = first;
    let from = parent;

    for (;;) {
      if (!row) {
        row = {
          key: `${node.id}@${depth}`,
          depth,
          parentId: rowParent.id,
          isVariationStart: startsVariation,
          moves: [],
        };
        rows.push(row);
        needsNumber = true;
        startsVariation = false;
      }
      row.moves.push(
        token(node, needsNumber || !!node.startingComment, isMainLine)
      );
      needsNumber = !!node.comment;

      const alternatives = from.children.filter((c) => c !== node);
      if (from.children[0] === node && alternatives.length > 0) {
        row = undefined;
        for (const alternative of alternatives) {
          emitLine(from, alternative, depth + 1, false, true);
        }
      }

      if (node.children.length === 0) break;
      from = node;
      rowParent = node;
      node = node.children[0];
    }
  };

  const first = tree.root.children[0];
  if (first) emitLine(tree.root, first, 0, true, false);

  return {
    ...(tree.root.comment ? { rootComment: tree.root.comment } : {}),
    rows,
  };
};
