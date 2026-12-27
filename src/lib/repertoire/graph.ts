import { Chess } from "chess.js";
import { positionKey } from "@/lib/explorer/key";
import {
  fenOfKey,
  isRepertoireMove,
  moveId,
  START_KEY,
  turnOf,
  type RepertoireMove,
  type Side,
} from "./types";

/** A repertoire move with what the board needs to show it. */
export interface GraphMove {
  id: string;
  key: string;
  uci: string;
  san: string;
  /** Position after the move. */
  toKey: string;
  /** True for the owner's moves, false for replies to prepare for. */
  own: boolean;
  /** Own moves: this is the one to play here. Replies are always true. */
  main: boolean;
  note?: string;
  data: RepertoireMove;
}

export interface GraphPosition {
  key: string;
  /** True when it is the owner's turn. */
  own: boolean;
  /** Main move first, then by the time they were added. */
  moves: GraphMove[];
  main?: GraphMove;
}

export interface RepertoireGraph {
  side: Side;
  positions: Map<string, GraphPosition>;
  /** Every legal move of this side's records, by id. */
  moves: Map<string, GraphMove>;
  /** Positions reached from the start through main moves and replies. */
  reachable: Set<string>;
  /** The owner's main moves in reachable positions: what gets trained. */
  ownMoves: GraphMove[];
  /** Replies in reachable positions. */
  replies: GraphMove[];
}

const played = new Map<string, { san: string; toKey: string } | null>();

/** Plays a UCI move on a position key. Cached: the answer never changes. */
export const playOnKey = (
  key: string,
  uci: string
): { san: string; toKey: string } | undefined => {
  const cacheKey = `${key}:${uci}`;
  const known = played.get(cacheKey);
  if (known !== undefined) return known ?? undefined;
  let result: { san: string; toKey: string } | null = null;
  try {
    const move = new Chess(fenOfKey(key)).move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci.slice(4, 5) || undefined,
    });
    result = { san: move.san, toKey: positionKey(move.after) };
  } catch {
    // A record that is not a legal move is left out of the graph.
  }
  played.set(cacheKey, result);
  return result ?? undefined;
};

const byChoice = (a: GraphMove, b: GraphMove): number =>
  (b.data.mainAt ?? "").localeCompare(a.data.mainAt ?? "") ||
  a.data.addedAt.localeCompare(b.data.addedAt) ||
  (a.uci < b.uci ? -1 : 1);

const walk = (
  positions: Map<string, GraphPosition>,
  follow: (move: GraphMove) => boolean,
  from = START_KEY
): Set<string> => {
  const seen = new Set([from]);
  const stack = [from];
  while (stack.length) {
    const position = positions.get(stack.pop() as string);
    for (const move of position?.moves ?? []) {
      if (!follow(move) || seen.has(move.toKey)) continue;
      seen.add(move.toKey);
      stack.push(move.toKey);
    }
  }
  return seen;
};

/** Builds one side's repertoire from raw record data (both sides may be mixed in). */
export const buildGraph = (
  data: readonly unknown[],
  side: Side
): RepertoireGraph => {
  const positions = new Map<string, GraphPosition>();
  const moves = new Map<string, GraphMove>();
  for (const item of data) {
    if (!isRepertoireMove(item) || item.side !== side) continue;
    const result = playOnKey(item.key, item.uci);
    if (!result) continue;
    const own = turnOf(item.key) === side;
    const move: GraphMove = {
      id: moveId(side, item.key, item.uci),
      key: item.key,
      uci: item.uci,
      san: result.san,
      toKey: result.toKey,
      own,
      main: !own,
      note: item.note,
      data: item,
    };
    moves.set(move.id, move);
    const position = positions.get(item.key) ?? {
      key: item.key,
      own,
      moves: [],
    };
    position.moves.push(move);
    positions.set(item.key, position);
  }
  for (const position of positions.values()) {
    position.moves.sort(byChoice);
    const first = position.moves[0];
    if (position.own && first.data.mainAt) {
      first.main = true;
      position.main = first;
    }
  }
  const reachable = walk(positions, (m) => m.main);
  const active = [...moves.values()].filter(
    (m) => m.main && reachable.has(m.key)
  );
  return {
    side,
    positions,
    moves,
    reachable,
    ownMoves: active.filter((m) => m.own),
    replies: active.filter((m) => !m.own),
  };
};

/** Positions reached from `key` through main moves and replies, itself included. */
export const reachableFrom = (
  graph: RepertoireGraph,
  key: string
): Set<string> => walk(graph.positions, (m) => m.main, key);

/** Every position connected to the start by any recorded move, set aside ones too. */
export const connected = (
  graph: RepertoireGraph,
  without?: string
): Set<string> => walk(graph.positions, (m) => m.id !== without);

/**
 * True when a reply leads to a position the repertoire answers, recorded here
 * or reached by another move order.
 */
export const isAnswered = (graph: RepertoireGraph, toKey: string): boolean =>
  graph.reachable.has(toKey) && Boolean(graph.positions.get(toKey)?.main);

/** The owner's moves that come after a move, the move itself not counted. */
export const ownMovesAfter = (
  graph: RepertoireGraph,
  move: GraphMove
): number => {
  const keys = walk(graph.positions, (m) => m.main, move.toKey);
  let count = 0;
  for (const key of keys) {
    const main = graph.positions.get(key)?.main;
    if (main && main.id !== move.id) count++;
  }
  return count;
};
