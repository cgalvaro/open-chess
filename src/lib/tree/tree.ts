import { Chess } from "chess.js";
import { NodeNotFoundError, TreeError } from "./errors";
import { applyMove, normalizeFen, plyFromFen, STARTING_FEN } from "./position";
import {
  GameResult,
  GameTree,
  MoveInput,
  NodeId,
  ROOT_ID,
  TreeMove,
  TreeNode,
  TreeUpdate,
} from "./types";

// Ids

/** UCI moves from the root to the node. The root gives []. */
export const idSegments = (id: NodeId): string[] =>
  id === ROOT_ID ? [] : id.split("/").slice(1);

export const childId = (parentId: NodeId, uci: string): NodeId =>
  parentId === ROOT_ID ? `/${uci}` : `${parentId}/${uci}`;

/** Parent id computed from the path, undefined for the root. */
export const parentIdOf = (id: NodeId): NodeId | undefined => {
  if (id === ROOT_ID) return undefined;
  const idx = id.lastIndexOf("/");
  return idx <= 0 ? ROOT_ID : id.slice(0, idx);
};

/** True when `id` is `ancestorId` itself or lies in its subtree. */
export const isSameOrDescendant = (id: NodeId, ancestorId: NodeId): boolean =>
  ancestorId === ROOT_ID ||
  id === ancestorId ||
  id.startsWith(`${ancestorId}/`);

// Creation

export const createRootNode = (fen: string): TreeNode => ({
  id: ROOT_ID,
  ply: plyFromFen(fen),
  fen,
  nags: [],
  children: [],
});

/**
 * New empty tree. A non standard FEN is validated with chess.js and the
 * SetUp and FEN headers are added.
 */
export const createTree = (
  fen: string = STARTING_FEN,
  headers: Record<string, string> = {}
): GameTree => {
  const rootFen = normalizeFen(fen);
  const allHeaders: Record<string, string> = { ...headers };
  if (rootFen !== STARTING_FEN) {
    allHeaders.SetUp = "1";
    allHeaders.FEN = rootFen;
  }
  const result = (allHeaders.Result as GameResult | undefined) ?? "*";
  return {
    headers: allHeaders,
    root: createRootNode(rootFen),
    result: isGameResult(result) ? result : "*",
  };
};

export const isGameResult = (value: string): value is GameResult =>
  value === "1-0" || value === "0-1" || value === "1/2-1/2" || value === "*";

export const makeNode = (
  parent: TreeNode,
  move: TreeMove,
  fen: string
): TreeNode => ({
  id: childId(parent.id, move.uci),
  ply: parent.ply + 1,
  fen,
  move,
  nags: [],
  children: [],
});

// Lookup

/** Node for an id, or undefined when it does not exist. */
export const getNode = (tree: GameTree, id: NodeId): TreeNode | undefined => {
  let node: TreeNode | undefined = tree.root;
  for (const uci of idSegments(id)) {
    node = node.children.find((child) => child.move?.uci === uci);
    if (!node) return undefined;
  }
  return node;
};

/** Node for an id. Throws NodeNotFoundError when it does not exist. */
export const requireNode = (tree: GameTree, id: NodeId): TreeNode => {
  const node = getNode(tree, id);
  if (!node) throw new NodeNotFoundError(id);
  return node;
};

export const hasNode = (tree: GameTree, id: NodeId): boolean =>
  getNode(tree, id) !== undefined;

// Immutable update

/**
 * Replaces the node at `id` by fn(node), copying only its ancestors.
 * When fn returns the same node the original tree object is returned.
 */
export const updateNode = (
  tree: GameTree,
  id: NodeId,
  fn: (node: TreeNode) => TreeNode
): GameTree => {
  const segments = idSegments(id);
  const visit = (node: TreeNode, depth: number): TreeNode => {
    if (depth === segments.length) return fn(node);
    const idx = node.children.findIndex(
      (child) => child.move?.uci === segments[depth]
    );
    if (idx < 0) throw new NodeNotFoundError(id);
    const child = node.children[idx];
    const updated = visit(child, depth + 1);
    if (updated === child) return node;
    const children = node.children.slice();
    children[idx] = updated;
    return { ...node, children };
  };
  const root = visit(tree.root, 0);
  return root === tree.root ? tree : { ...tree, root };
};

// Moves

/**
 * Plays a move at a node. If the node already has a child with that move
 * the tree is returned unchanged and nodeId points at that child. Otherwise
 * the move is appended: it becomes the main continuation when the node has
 * no children, a new variation when it has.
 * Throws IllegalMoveError or NodeNotFoundError.
 */
export const playMove = (
  tree: GameTree,
  nodeId: NodeId,
  move: MoveInput
): TreeUpdate => addLine(tree, nodeId, [move]);

/**
 * Adds a sequence of moves starting at a node, following existing children
 * where they match and branching off where they do not. Used to insert an
 * engine line as a variation. The whole line is validated before the tree
 * changes, so an illegal move leaves the tree untouched.
 * Returns the id of the last move of the line.
 */
export const addLine = (
  tree: GameTree,
  nodeId: NodeId,
  moves: readonly MoveInput[]
): TreeUpdate => {
  const start = requireNode(tree, nodeId);

  // Validate the whole line first.
  const steps: { move: TreeMove; fen: string }[] = [];
  let fen = start.fen;
  const board = moves.length > 1 ? new Chess(fen) : undefined;
  for (const input of moves) {
    const step = applyMove(fen, input, board);
    steps.push(step);
    fen = step.fen;
  }
  if (steps.length === 0) return { tree, nodeId };

  // Follow existing children as far as they match.
  let node = start;
  let i = 0;
  while (i < steps.length) {
    const existing = node.children.find(
      (child) => child.move?.uci === steps[i].move.uci
    );
    if (!existing) break;
    node = existing;
    i += 1;
  }
  if (i === steps.length) return { tree, nodeId: node.id };

  // Build the missing tail as one chain and attach it.
  const branchParent = node;
  const build = (parent: TreeNode, j: number): TreeNode => {
    const child = makeNode(parent, steps[j].move, steps[j].fen);
    if (j === steps.length - 1) return child;
    return { ...child, children: [build(child, j + 1)] };
  };
  const chain = build(branchParent, i);
  const newTree = updateNode(tree, branchParent.id, (n) => ({
    ...n,
    children: [...n.children, chain],
  }));

  let lastId = chain.id;
  for (let j = i + 1; j < steps.length; j += 1) {
    lastId = childId(lastId, steps[j].move.uci);
  }
  return { tree: newTree, nodeId: lastId };
};

// Variations

interface BranchPoint {
  parentId: NodeId;
  index: number;
}

/** Positions along the path where the path leaves the main continuation. */
const branchPoints = (tree: GameTree, id: NodeId): BranchPoint[] => {
  const points: BranchPoint[] = [];
  let node = tree.root;
  for (const uci of idSegments(id)) {
    const index = node.children.findIndex((child) => child.move?.uci === uci);
    if (index < 0) throw new NodeNotFoundError(id);
    if (index > 0) points.push({ parentId: node.id, index });
    node = node.children[index];
  }
  return points;
};

const moveChild = (
  tree: GameTree,
  parentId: NodeId,
  from: number,
  to: number
): GameTree =>
  updateNode(tree, parentId, (parent) => {
    const children = parent.children.slice();
    const [moved] = children.splice(from, 1);
    children.splice(to, 0, moved);
    return { ...parent, children };
  });

/**
 * Moves the variation containing the node one step up: at the deepest point
 * where the path leaves the main continuation, the branch swaps places with
 * its previous sibling. A node already on the main line is a no-op (the same
 * tree object is returned).
 */
export const promoteVariation = (tree: GameTree, id: NodeId): GameTree => {
  const points = branchPoints(tree, id);
  const last = points[points.length - 1];
  if (!last) return tree;
  return moveChild(tree, last.parentId, last.index, last.index - 1);
};

/**
 * Makes the line through the node the main line: at every branch point on
 * its path the branch becomes the first child. Other variations keep their
 * relative order. No-op on a node already on the main line.
 */
export const makeMainLine = (tree: GameTree, id: NodeId): GameTree =>
  branchPoints(tree, id).reduce(
    (acc, point) => moveChild(acc, point.parentId, point.index, 0),
    tree
  );

/**
 * Deletes a node with its whole subtree. The root cannot be deleted.
 * Use cursorAfterDelete to move a cursor that was inside the subtree.
 */
export const deleteNode = (tree: GameTree, id: NodeId): GameTree => {
  const parentId = parentIdOf(id);
  if (parentId === undefined) throw new TreeError("The root cannot be deleted");
  requireNode(tree, id);
  return updateNode(tree, parentId, (parent) => ({
    ...parent,
    children: parent.children.filter((child) => child.id !== id),
  }));
};

/** Where a cursor should go after deleting `deletedId`. */
export const cursorAfterDelete = (
  cursorId: NodeId,
  deletedId: NodeId
): NodeId =>
  deletedId !== ROOT_ID && isSameOrDescendant(cursorId, deletedId)
    ? (parentIdOf(deletedId) ?? ROOT_ID)
    : cursorId;

/** Deletes every child of a node (the rest of the line and its variations). */
export const deleteChildren = (tree: GameTree, id: NodeId): GameTree =>
  updateNode(tree, id, (node) =>
    node.children.length === 0 ? node : { ...node, children: [] }
  );

// Annotations

const withOptionalText = (
  node: TreeNode,
  key: "comment" | "startingComment",
  text: string | undefined
): TreeNode => {
  const value = text?.trim() ? text.trim() : undefined;
  if (node[key] === value) return node;
  const copy: { -readonly [K in keyof TreeNode]: TreeNode[K] } = { ...node };
  if (value === undefined) delete copy[key];
  else copy[key] = value;
  return copy;
};

/** Sets or clears (empty string or undefined) the comment after a move. */
export const setComment = (
  tree: GameTree,
  id: NodeId,
  comment: string | undefined
): GameTree =>
  updateNode(tree, id, (node) => withOptionalText(node, "comment", comment));

/** Sets or clears the comment written before a move that starts a variation. */
export const setStartingComment = (
  tree: GameTree,
  id: NodeId,
  comment: string | undefined
): GameTree =>
  updateNode(tree, id, (node) =>
    withOptionalText(node, "startingComment", comment)
  );

const sameNags = (a: readonly number[], b: readonly number[]): boolean =>
  a.length === b.length && a.every((value, i) => value === b[i]);

/** Replaces the NAGs of a node. Duplicates and values outside 1..255 are dropped. */
export const setNags = (
  tree: GameTree,
  id: NodeId,
  nags: readonly number[]
): GameTree => {
  if (id === ROOT_ID) throw new TreeError("The root cannot have NAGs");
  const clean = [...new Set(nags)].filter(
    (nag) => Number.isInteger(nag) && nag >= 1 && nag <= 255
  );
  return updateNode(tree, id, (node) =>
    sameNags(node.nags, clean) ? node : { ...node, nags: clean }
  );
};

// Headers and result

/** Sets a header, or removes it when value is undefined. "Result" also sets result. */
export const setHeader = (
  tree: GameTree,
  key: string,
  value: string | undefined
): GameTree => {
  if (key === "Result") {
    return setResult(tree, value && isGameResult(value) ? value : "*");
  }
  const headers = { ...tree.headers };
  if (value === undefined) delete headers[key];
  else headers[key] = value;
  return { ...tree, headers };
};

export const setResult = (tree: GameTree, result: GameResult): GameTree => {
  if (tree.result === result && tree.headers.Result === result) return tree;
  return { ...tree, result, headers: { ...tree.headers, Result: result } };
};
