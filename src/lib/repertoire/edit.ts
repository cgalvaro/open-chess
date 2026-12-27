import { nextTimestamp } from "@/lib/storage/ids";
import {
  connected,
  playOnKey,
  type GraphMove,
  type RepertoireGraph,
} from "./graph";
import {
  moveId,
  NOTE_MAX,
  START_KEY,
  turnOf,
  type RepertoireMove,
} from "./types";

/** Records to write and records to remove, as one step that can be undone. */
export interface Change {
  put: { id: string; data: RepertoireMove }[];
  remove: string[];
}

export const isEmptyChange = (change: Change): boolean =>
  change.put.length === 0 && change.remove.length === 0;

export interface LinePlan {
  change: Change;
  /** Main moves that are set aside because the line plays something else. */
  setAside: GraphMove[];
  /** Position after the last move. */
  endKey: string;
}

/**
 * Adds a line from the starting position. The owner's moves on it become the
 * main moves of their positions; a main move they replace is kept, with
 * everything after it, and can be chosen again. Stops at an illegal move.
 */
export const planLine = (
  graph: RepertoireGraph,
  ucis: readonly string[],
  now: Date
): LinePlan => {
  const put: Change["put"] = [];
  const setAside: GraphMove[] = [];
  let key = START_KEY;
  for (const uci of ucis) {
    const result = playOnKey(key, uci);
    if (!result) break;
    const id = moveId(graph.side, key, uci);
    const existing = graph.moves.get(id);
    const own = turnOf(key) === graph.side;
    const base: RepertoireMove = existing?.data ?? {
      v: 1,
      side: graph.side,
      key,
      uci,
      addedAt: now.toISOString(),
    };
    if (own && !existing?.main) {
      const current = graph.positions.get(key)?.main;
      if (current) setAside.push(current);
      const latest = current?.data.mainAt;
      const stamp =
        latest && latest >= now.toISOString()
          ? nextTimestamp(latest)
          : now.toISOString();
      put.push({ id, data: { ...base, mainAt: stamp } });
    } else if (!own && !existing) {
      put.push({ id, data: base });
    }
    key = result.toKey;
  }
  return { change: { put, remove: [] }, setAside, endKey: key };
};

export interface RemovalPlan {
  change: Change;
  /** The owner's moves that go with it (set aside ones included), the move itself not counted. */
  ownAfter: number;
  /** The set aside move that takes over, when the main move is removed. */
  successor?: GraphMove;
}

/**
 * Removes a move and what only it leads to. Positions that another move order
 * still reaches stay, with their moves.
 */
export const planRemoval = (
  graph: RepertoireGraph,
  id: string
): RemovalPlan => {
  const move = graph.moves.get(id);
  if (!move) return { change: { put: [], remove: [] }, ownAfter: 0 };
  const before = connected(graph);
  const after = connected(graph, id);
  const orphans = [...graph.moves.values()].filter(
    (m) => m.id !== id && before.has(m.key) && !after.has(m.key)
  );
  const siblings = graph.positions.get(move.key)?.moves ?? [];
  return {
    change: { put: [], remove: [id, ...orphans.map((m) => m.id)] },
    ownAfter: orphans.filter((m) => m.own).length,
    successor: move.main
      ? siblings.find((m) => m.own && m.id !== id && m.data.mainAt)
      : undefined,
  };
};

export const planNote = (move: GraphMove, note: string): Change => {
  const text = note.trim().slice(0, NOTE_MAX);
  if (text === (move.note ?? "")) return { put: [], remove: [] };
  const { note: _old, ...rest } = move.data;
  void _old;
  return {
    put: [{ id: move.id, data: text ? { ...rest, note: text } : rest }],
    remove: [],
  };
};
