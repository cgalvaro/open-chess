import { EvaluateGameParams } from "@/types/eval";
import { Chess } from "chess.js";
import { getMainLine, getPath, mainLineEndId } from "./navigation";
import { addLine, createTree, isGameResult, setComment } from "./tree";
import { GameTree, NodeId, ROOT_ID, TreeNode } from "./types";

/**
 * Builds a tree from a chess.js game: its headers, the starting position,
 * the moves as the main line and the comments chess.js keeps (keyed by FEN,
 * so a comment is attached to the first node reaching that position).
 */
export const treeFromChess = (chess: Chess): GameTree => {
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(chess.getHeaders())) {
    if (value !== null && value !== undefined) headers[key] = value;
  }
  const history = chess.history({ verbose: true });
  const rootFen = history[0]?.before ?? chess.fen();

  let tree = createTree(rootFen, headers);
  const result = headers.Result;
  if (result && isGameResult(result)) tree = { ...tree, result };

  const uciMoves = history.map(
    (move) => move.from + move.to + (move.promotion ?? "")
  );
  tree = addLine(tree, ROOT_ID, uciMoves).tree;

  const comments = new Map<string, string>();
  for (const { fen, comment } of chess.getComments()) {
    if (comment) comments.set(fen, comment);
  }
  if (comments.size > 0) {
    for (const node of getMainLine(tree)) {
      const comment = comments.get(node.fen);
      if (comment === undefined) continue;
      tree = setComment(tree, node.id, comment);
      comments.delete(node.fen);
    }
  }
  return tree;
};

/**
 * A chess.js game positioned at a node: the tree's headers, the moves from
 * the root to the node as history (so history() and pgn() keep working)
 * and the comments along that path.
 */
export const chessAtNode = (tree: GameTree, id: NodeId): Chess => {
  const path = getPath(tree, id);
  const chess = new Chess(tree.root.fen);
  for (const [key, value] of Object.entries(tree.headers)) {
    chess.setHeader(key, value);
  }
  if (tree.root.comment) chess.setComment(tree.root.comment);
  for (const node of path.slice(1)) {
    const move = node.move as NonNullable<TreeNode["move"]>;
    chess.move({ from: move.from, to: move.to, promotion: move.promotion });
    if (node.comment) chess.setComment(node.comment);
  }
  return chess;
};

/** chess.js game for the whole main line, the replacement for gameAtom. */
export const chessForMainLine = (tree: GameTree): Chess =>
  chessAtNode(tree, mainLineEndId(tree));

/**
 * FENs and UCI moves of the line from the root to a node (the main line end
 * by default), in the shape evaluateGame expects: fens has one more entry
 * than uciMoves, fens[0] is the starting position. Same output as
 * getEvaluateGameParams(chessForMainLine(tree)) for a game with moves.
 */
export const getEvaluateParams = (
  tree: GameTree,
  id: NodeId = mainLineEndId(tree)
): Pick<EvaluateGameParams, "fens" | "uciMoves"> => {
  const path = getPath(tree, id);
  return {
    fens: path.map((node) => node.fen),
    uciMoves: path.slice(1).map((node) => node.move?.uci ?? ""),
  };
};
