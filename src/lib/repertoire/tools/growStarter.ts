import type { Lookup } from "../shares";
import { fenOfKey, START_KEY, turnOf, type Side } from "../types";
import { playOnKey } from "../graph";

export interface StarterRecipe {
  side: Side;
  /** Lines in SAN that fix the owner's choices (what makes it this opening). */
  pins: string[];
  /** A reply is prepared when a game reaches it at least this often. */
  minReach: number;
  /** And when it is at least this share of the position's games... */
  minShare: number;
  /** ...or common enough in all games to need an answer whatever its share. */
  alwaysReach: number;
  /** The owner's moves per line, at most. */
  maxMoves: number;
}

/**
 * Grows a small repertoire from the master games: the pinned choices, the most
 * played master move everywhere else, against every reply that is common
 * enough. Returns lines of UCI moves, one per leaf.
 */
export const growStarter = async (
  { side, pins, minReach, minShare, alwaysReach, maxMoves }: StarterRecipe,
  lookup: Lookup
): Promise<string[][]> => {
  const pinned = new Map<string, string>();
  for (const pin of pins) {
    let key = START_KEY;
    for (const san of pin.split(" ")) {
      const stats = await lookup(fenOfKey(key));
      const move = stats?.moves.find((m) => m.san.replace(/[+#]/g, "") === san);
      if (!move) throw new Error(`"${san}" in "${pin}" is not a master move`);
      if (turnOf(key) === side) pinned.set(key, move.uci);
      key = playOnKey(key, move.uci)?.toKey ?? key;
    }
  }
  const lines: string[][] = [];
  const answered = new Set<string>();
  const onPath = new Set<string>();
  const grow = async (
    key: string,
    line: string[],
    reach: number,
    move: number
  ): Promise<boolean> => {
    const stats = await lookup(fenOfKey(key));
    if (turnOf(key) === side) {
      const uci = pinned.get(key) ?? stats?.moves[0]?.uci;
      if (!uci || move > maxMoves || onPath.has(key)) return false;
      const next = playOnKey(key, uci);
      if (!next) return false;
      onPath.add(key);
      const full = [...line, uci];
      const known = answered.has(key);
      answered.add(key);
      if (known || !(await grow(next.toKey, full, reach, move + 1)))
        lines.push(full);
      onPath.delete(key);
      return true;
    }
    let any = false;
    for (const m of stats?.moves ?? []) {
      const share = m.games / (stats?.games ?? 1);
      if (reach * share < minReach) continue;
      if (share < minShare && reach * share < alwaysReach) continue;
      const next = playOnKey(key, m.uci);
      if (!next) continue;
      if (await grow(next.toKey, [...line, m.uci], reach * share, move))
        any = true;
    }
    return any;
  };
  await grow(START_KEY, [], 1, 1);
  return lines;
};
