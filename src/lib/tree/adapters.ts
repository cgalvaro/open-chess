import { Chess } from "chess.js";
import { treeFromChess } from "./chessjs";
import { TreeError } from "./errors";
import { getMainLine, getPath, lastId, mainLineEndId } from "./navigation";
import { parsePgn, writePgn } from "./pgn";
import { normalizeFen } from "./position";
import { addLine, createTree } from "./tree";
import { GameTree, NodeId, ROOT_ID, TreeNode, TreeUpdate } from "./types";

/*
 * Glue between the tree and the code that still speaks chess.js: the
 * analysis board, PGN loading, saved games and links from other screens.
 */

/**
 * Reads a PGN into a tree, keeping variations, comments and NAGs. Inputs
 * the tree parser rejects but chess.js accepts (odd exports) fall back to
 * chess.js, which keeps the main line and its comments. Throws TreeError
 * when neither can read it.
 */
export const loadTree = (pgn: string): GameTree => {
  try {
    return parsePgn(pgn);
  } catch (error) {
    const chess = new Chess();
    try {
      chess.loadPgn(pgn);
    } catch {
      throw error instanceof TreeError
        ? error
        : new TreeError("This PGN could not be read");
    }
    return treeFromChess(chess);
  }
};

export interface ChessWriteResult extends TreeUpdate {
  /** True when the tree was replaced (a different starting position). */
  replaced: boolean;
}

/**
 * What writing a chess.js game to the board means for the tree. A game
 * from the same starting position is a line: existing moves are followed,
 * a new move becomes a variation, and the cursor lands on its last move.
 * A game from another starting position replaces the tree.
 */
export const applyChessToTree = (
  tree: GameTree,
  chess: Chess
): ChessWriteResult => {
  const history = chess.history({ verbose: true });
  const startFen = history[0]?.before ?? chess.fen();
  if (sameFen(startFen, tree.root.fen)) {
    const uciMoves = history.map(
      (move) => move.from + move.to + (move.promotion ?? "")
    );
    return { ...addLine(tree, ROOT_ID, uciMoves), replaced: false };
  }
  const replacement = treeFromChess(chess);
  return {
    tree: replacement,
    nodeId: mainLineEndId(replacement),
    replaced: true,
  };
};

/** Compares the board part, side, castling and en passant of two FENs. */
const sameFen = (a: string, b: string): boolean =>
  a.split(" ").slice(0, 4).join(" ") === b.split(" ").slice(0, 4).join(" ");

/** The main line as UCI moves joined by spaces: a key for a reviewed line. */
export const mainLineKey = (tree: GameTree): string =>
  getMainLine(tree)
    .slice(1)
    .map((node) => node.move?.uci ?? "")
    .join(" ");

/**
 * True when a review of the line `reviewedKey` still matches the tree: the
 * tree starts from the same position and its main line begins with that
 * line. Adding variations or extending the main line keeps a review;
 * promoting a variation or deleting main line moves does not.
 */
export const reviewStillValid = (
  reviewed: { rootFen: string; key: string },
  tree: GameTree
): boolean => {
  if (!sameFen(reviewed.rootFen, tree.root.fen)) return false;
  const current = mainLineKey(tree);
  if (reviewed.key === "") return true;
  return current === reviewed.key || current.startsWith(`${reviewed.key} `);
};

/**
 * One line as PGN without variations: the moves from the start to the
 * node, then its main continuation to the end. Comments and NAGs on the
 * line are kept, the game headers too.
 */
export const linePgn = (tree: GameTree, id: NodeId): string => {
  const end = lastId(tree, id);
  const path = getPath(tree, end);
  // Rebuild the path as a single chain, bottom up. A starting comment only
  // makes sense at the start of a variation, so it is dropped.
  const strip = (node: TreeNode): TreeNode => {
    const copy: { -readonly [K in keyof TreeNode]: TreeNode[K] } = { ...node };
    delete copy.startingComment;
    return copy;
  };
  let chain: TreeNode = { ...strip(path[path.length - 1]), children: [] };
  for (let i = path.length - 2; i >= 0; i -= 1) {
    chain = { ...strip(path[i]), children: [chain] };
  }
  return writePgn({ ...tree, root: chain });
};

export interface LinkedPosition {
  tree: GameTree;
  /** Where the board should open. */
  nodeId: NodeId;
}

/**
 * Reads a position or a line passed by another screen through the URL:
 * `pgn` (a full PGN or bare movetext), `moves` (SAN or UCI moves separated
 * by commas or spaces, as the explorer writes them) and `fen` (a starting
 * position, also the start for `moves`). `ply` opens the main line at that
 * index; by default the board opens at the end of the line. Returns
 * undefined when nothing usable is given. Throws TreeError on bad input.
 */
export const treeFromLink = (params: {
  fen?: string;
  pgn?: string;
  moves?: string;
  ply?: string;
}): LinkedPosition | undefined => {
  const { fen, pgn, moves, ply } = params;
  let tree: GameTree | undefined;
  if (pgn && pgn.trim()) {
    tree = loadTree(pgn);
  } else if ((fen && fen.trim()) || (moves && moves.trim())) {
    tree = createTree(fen && fen.trim() ? normalizeFen(fen) : undefined);
    const list = (moves ?? "")
      .split(/[\s,]+/)
      .map((m) => m.trim())
      .filter(Boolean);
    if (list.length > 0) tree = addLine(tree, ROOT_ID, list).tree;
  }
  if (!tree) return undefined;

  const line = getMainLine(tree);
  const index = ply !== undefined ? Number.parseInt(ply, 10) : NaN;
  const nodeId =
    Number.isInteger(index) && index >= 0
      ? line[Math.min(index, line.length - 1)].id
      : line[line.length - 1].id;
  return { tree, nodeId };
};

/**
 * The line next to the current one, for the up and down keys. Finds the
 * nearest move at or above the node that has alternatives (the branch
 * point of the line the node is on) and returns the previous (-1) or next
 * (1) alternative there. Undefined when that branch has nothing further in
 * that direction or the line never branches.
 */
export const neighbourLineId = (
  tree: GameTree,
  id: NodeId,
  direction: -1 | 1
): NodeId | undefined => {
  const path = getPath(tree, id);
  for (let i = path.length - 1; i > 0; i -= 1) {
    const siblings = path[i - 1].children;
    if (siblings.length < 2) continue;
    const index = siblings.indexOf(path[i]);
    const neighbour = siblings[index + direction];
    if (neighbour) return neighbour.id;
  }
  return undefined;
};
