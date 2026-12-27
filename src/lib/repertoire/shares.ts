import type { ExplorerMove, ExplorerPosition } from "@/lib/explorer/types";
import type { RepertoireGraph } from "./graph";
import { fenOfKey, START_KEY } from "./types";

/**
 * Master statistics by position key. null: looked up, fewer than five master
 * games got there, so nothing is known. A missing key was not looked up.
 */
export type Shares = ReadonlyMap<string, ExplorerPosition | null>;

export type Lookup = (fen: string) => Promise<ExplorerPosition | undefined>;

/** How often masters choose a move here, 0 to 1. */
export const shareOf = (
  position: ExplorerPosition | null | undefined,
  uci: string
): number => {
  if (!position || position.games <= 0) return 0;
  const move = position.moves.find((m) => m.uci === uci);
  return move ? move.games / position.games : 0;
};

/** The move masters play most from a position. */
export const mostPlayed = (
  position: ExplorerPosition | null | undefined
): ExplorerMove | undefined => position?.moves[0];

/** Positions of a repertoire where the opponent is to move: the ones that need master statistics. */
export const opponentPositions = (graph: RepertoireGraph): string[] => {
  const keys = [...graph.reachable].filter(
    (key) => key.split(" ")[1] !== graph.side
  );
  // The start matters for Black even before anything is recorded.
  if (graph.side === "b" && !keys.includes(START_KEY)) keys.push(START_KEY);
  return keys;
};

const cache = new WeakMap<Lookup, Map<string, ExplorerPosition | null>>();

/** Looks up every key once per session. Throws when the data cannot be read. */
export const loadShares = async (
  keys: readonly string[],
  lookup: Lookup
): Promise<Shares> => {
  const known = cache.get(lookup) ?? new Map<string, ExplorerPosition | null>();
  cache.set(lookup, known);
  await Promise.all(
    keys
      .filter((key) => !known.has(key))
      .map(async (key) => {
        known.set(key, (await lookup(fenOfKey(key))) ?? null);
      })
  );
  return new Map(keys.map((key) => [key, known.get(key) ?? null]));
};
