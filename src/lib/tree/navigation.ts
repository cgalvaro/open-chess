import { NodeNotFoundError } from "./errors";
import { idSegments, parentIdOf, requireNode } from "./tree";
import { GameTree, NodeId, ROOT_ID, TreeMove, TreeNode } from "./types";

// Cursor moves. Each returns undefined when there is nowhere to go.

/** Parent node id (previous move). Undefined on the root. */
export const previousId = (tree: GameTree, id: NodeId): NodeId | undefined => {
  requireNode(tree, id);
  return parentIdOf(id);
};

/** Main continuation (first child). */
export const nextId = (tree: GameTree, id: NodeId): NodeId | undefined =>
  requireNode(tree, id).children[0]?.id;

/** The starting position. */
export const firstId = (): NodeId => ROOT_ID;

/** End of the current line: follows first children from the node. */
export const lastId = (tree: GameTree, id: NodeId): NodeId => {
  let node = requireNode(tree, id);
  while (node.children.length > 0) node = node.children[0];
  return node.id;
};

/** Last node of the main line (the root when the game has no moves). */
export const mainLineEndId = (tree: GameTree): NodeId => lastId(tree, ROOT_ID);

const siblingAt = (
  tree: GameTree,
  id: NodeId,
  offset: number
): NodeId | undefined => {
  const parentId = parentIdOf(id);
  if (parentId === undefined) return undefined;
  const siblings = requireNode(tree, parentId).children;
  const index = siblings.findIndex((child) => child.id === id);
  if (index < 0) throw new NodeNotFoundError(id);
  return siblings[index + offset]?.id;
};

/** Next alternative to this move (next child of the same parent). */
export const nextSiblingId = (tree: GameTree, id: NodeId): NodeId | undefined =>
  siblingAt(tree, id, 1);

/** Previous alternative to this move (previous child of the same parent). */
export const previousSiblingId = (
  tree: GameTree,
  id: NodeId
): NodeId | undefined => siblingAt(tree, id, -1);

// Lines

/** Nodes from the root to the node, both included. */
export const getPath = (tree: GameTree, id: NodeId): TreeNode[] => {
  const path: TreeNode[] = [tree.root];
  let node = tree.root;
  for (const uci of idSegments(id)) {
    const child = node.children.find((c) => c.move?.uci === uci);
    if (!child) throw new NodeNotFoundError(id);
    path.push(child);
    node = child;
  }
  return path;
};

/** Main line nodes, root first. */
export const getMainLine = (tree: GameTree): TreeNode[] => {
  const line: TreeNode[] = [tree.root];
  let node = tree.root;
  while (node.children.length > 0) {
    node = node.children[0];
    line.push(node);
  }
  return line;
};

const movesOf = (nodes: TreeNode[]): TreeMove[] =>
  nodes.flatMap((node) => (node.move ? [node.move] : []));

/** Moves from the root to the node. */
export const getLineMoves = (tree: GameTree, id: NodeId): TreeMove[] =>
  movesOf(getPath(tree, id));

/** FENs from the root to the node: the root FEN, then one per move. */
export const getLineFens = (tree: GameTree, id: NodeId): string[] =>
  getPath(tree, id).map((node) => node.fen);

export const getMainLineMoves = (tree: GameTree): TreeMove[] =>
  movesOf(getMainLine(tree));

/** The root FEN, then the FEN after each main line move. */
export const getMainLineFens = (tree: GameTree): string[] =>
  getMainLine(tree).map((node) => node.fen);

/** True when every move from the root to the node is a first child. */
export const isOnMainLine = (tree: GameTree, id: NodeId): boolean => {
  let node = tree.root;
  for (const uci of idSegments(id)) {
    const index = node.children.findIndex((c) => c.move?.uci === uci);
    if (index < 0) throw new NodeNotFoundError(id);
    if (index > 0) return false;
    node = node.children[index];
  }
  return true;
};

/**
 * Index of a main line node in getMainLineFens (0 for the root), which is
 * also its index in GameEval.positions after a main line review.
 * Undefined for a node outside the main line.
 */
export const mainLineIndex = (
  tree: GameTree,
  id: NodeId
): number | undefined =>
  isOnMainLine(tree, id) ? idSegments(id).length : undefined;

/** Main line node id at a given index of getMainLineFens. */
export const mainLineIdAt = (
  tree: GameTree,
  index: number
): NodeId | undefined => getMainLine(tree)[index]?.id;

/** Depth-first walk over every node, root first, main continuations first. */
export const walkTree = (
  tree: GameTree,
  visit: (node: TreeNode) => void
): void => {
  const stack: TreeNode[] = [tree.root];
  while (stack.length > 0) {
    const node = stack.pop() as TreeNode;
    visit(node);
    for (let i = node.children.length - 1; i >= 0; i -= 1) {
      stack.push(node.children[i]);
    }
  }
};

/** Number of moves in the tree, all variations included. */
export const countMoves = (tree: GameTree): number => {
  let count = 0;
  walkTree(tree, () => {
    count += 1;
  });
  return count - 1;
};
