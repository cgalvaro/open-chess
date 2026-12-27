import { positionKey } from "@/lib/explorer/key";
import {
  addLine,
  createTree,
  getNode,
  parsePgn,
  ROOT_ID,
  setComment,
  splitPgnGames,
  writePgn,
  type GameTree,
  type NodeId,
  type TreeNode,
} from "@/lib/tree";
import type { Change } from "./edit";
import type { GraphMove, RepertoireGraph } from "./graph";
import { shareOf, type Shares } from "./shares";
import {
  moveId,
  NOTE_MAX,
  sideWord,
  START_KEY,
  turnOf,
  type RepertoireMove,
  type Side,
} from "./types";

/** Import stops here: a repertoire is an opening, not whole games. */
export const IMPORT_MAX_PLY = 40;

/** Written by the export where another line already covers the position. */
const TRANSPOSES = "Transposes to an earlier line";

export interface ImportedMove {
  key: string;
  uci: string;
  /** The first own move the file gives in a position is its main move. */
  main: boolean;
  note?: string;
}

export interface ParsedImport {
  moves: ImportedMove[];
  games: number;
  /** Games that could not be read. */
  unreadable: number;
  /** Games that start from a set-up position. */
  setUp: number;
  /** True when moves after move 20 were left out. */
  cut: boolean;
}

/** The words of a comment, without clock and drawing commands. */
const noteOf = (node: TreeNode): string | undefined => {
  const text = (node.comment ?? "")
    .replace(/\[%[^\]]*\]/g, "")
    .replace(TRANSPOSES, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, NOTE_MAX);
  return text || undefined;
};

/** Reads every game and variation of a PGN text as moves of one side's repertoire. */
export const parseRepertoirePgn = (text: string, side: Side): ParsedImport => {
  const moves = new Map<string, ImportedMove>();
  const decided = new Set<string>();
  const result = { games: 0, unreadable: 0, setUp: 0, cut: false };
  for (const pgn of splitPgnGames(text)) {
    let tree: GameTree;
    try {
      tree = parsePgn(pgn);
    } catch {
      result.unreadable++;
      continue;
    }
    if (positionKey(tree.root.fen) !== START_KEY) {
      result.setUp++;
      continue;
    }
    if (tree.root.children.length === 0) continue;
    result.games++;
    const stack: TreeNode[] = [tree.root];
    while (stack.length) {
      const node = stack.pop() as TreeNode;
      if (node.ply >= IMPORT_MAX_PLY) {
        if (node.children.length) result.cut = true;
        continue;
      }
      const key = positionKey(node.fen);
      for (const child of node.children) {
        const uci = child.move?.uci;
        if (!uci) continue;
        const id = `${key}:${uci}`;
        const known = moves.get(id);
        const note = noteOf(child);
        if (known) {
          if (!known.note && note) known.note = note;
        } else {
          const main = turnOf(key) === side && !decided.has(key);
          if (main) decided.add(key);
          moves.set(id, { key, uci, main, note });
        }
      }
      // Depth first in file order, so the first line of the file decides.
      stack.push(...[...node.children].reverse());
    }
  }
  return { ...result, moves: [...moves.values()] };
};

export interface ImportPlan {
  change: Change;
  /** Moves that were not in the repertoire yet. */
  added: number;
  addedOwn: number;
  /** Positions where the owner already plays something else. */
  conflicts: number;
}

/**
 * Merges imported moves. Where both have a main move, `prefer` decides; the
 * other one is kept, set aside. Nothing is ever removed.
 */
export const planImport = (
  graph: RepertoireGraph,
  parsed: Pick<ParsedImport, "moves">,
  prefer: "mine" | "file",
  now: Date
): ImportPlan => {
  const at = now.toISOString();
  const plan: ImportPlan = {
    change: { put: [], remove: [] },
    added: 0,
    addedOwn: 0,
    conflicts: 0,
  };
  for (const { key, uci, main, note } of parsed.moves) {
    const id = moveId(graph.side, key, uci);
    const existing = graph.moves.get(id);
    const current = graph.positions.get(key)?.main;
    const conflict = main && current !== undefined && current.uci !== uci;
    if (conflict) plan.conflicts++;
    const becomesMain =
      main && !existing?.main && (!current || prefer === "file");
    const addsNote = Boolean(note && !existing?.note);
    if (!existing) {
      plan.added++;
      if (turnOf(key) === graph.side) plan.addedOwn++;
    }
    if (existing && !becomesMain && !addsNote) continue;
    const data: RepertoireMove = {
      ...(existing?.data ?? { v: 1, side: graph.side, key, uci, addedAt: at }),
    };
    if (becomesMain) data.mainAt = at;
    if (addsNote) data.note = note;
    plan.change.put.push({ id, data });
  }
  return plan;
};

/**
 * One side as a single game with variations: the main line is the owner's
 * main moves against the most common replies. A position is written out once;
 * other move orders that reach it say so and stop there.
 */
export const exportRepertoirePgn = (
  graph: RepertoireGraph,
  shares: Shares = new Map()
): string => {
  let tree = createTree(undefined, {
    Event: `Open Chess repertoire, ${sideWord(graph.side)}`,
    Site: "Open Chess",
    White: graph.side === "w" ? "Repertoire" : "Opponent",
    Black: graph.side === "b" ? "Repertoire" : "Opponent",
    Result: "*",
  });
  const written = new Set<string>();
  const order = (moves: readonly GraphMove[]) => {
    const share = (m: GraphMove) => shareOf(shares.get(m.key), m.uci);
    return moves[0]?.own
      ? moves
      : [...moves].sort((a, b) => share(b) - share(a));
  };
  const write = (key: string, nodeId: NodeId) => {
    written.add(key);
    for (const move of order(graph.positions.get(key)?.moves ?? [])) {
      const added = addLine(tree, nodeId, [move.uci]);
      tree = added.tree;
      const again = written.has(move.toKey) && graph.positions.has(move.toKey);
      const comment = [move.note, again ? TRANSPOSES : undefined]
        .filter(Boolean)
        .join(" ");
      if (comment) tree = setComment(tree, added.nodeId, comment);
      if (!again) write(move.toKey, added.nodeId);
    }
  };
  write(START_KEY, ROOT_ID);
  return getNode(tree, ROOT_ID)?.children.length ? writePgn(tree) : "";
};
