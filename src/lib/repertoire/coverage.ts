import { isAnswered, playOnKey, type RepertoireGraph } from "./graph";
import { type Shares } from "./shares";
import { START_KEY } from "./types";

/**
 * Coverage: how far a game stays in the repertoire when the owner follows it
 * and the opponent chooses replies as often as masters do. Every figure comes
 * from game counts in the explorer data; see docs/REPERTOIRE.md.
 */

export interface Gap {
  /** Position and reply, unique. */
  id: string;
  /**
   * first: no first move chosen. answer: the reply is in the repertoire but
   * the owner has no move against it. reply: the reply is not in it.
   */
  kind: "first" | "answer" | "reply";
  /** Position where something is missing: before the reply, or the owner's turn. */
  key: string;
  /** The uncovered reply (kind "reply"). */
  reply?: { uci: string; san: string; toKey: string };
  /** The most likely way to get there, in UCI and SAN. */
  ucis: string[];
  sans: string[];
  /** Chance of meeting it in a game, 0 to 1. */
  probability: number;
  /** Which of the owner's moves is missing (1 is the first). */
  move: number;
}

export interface Coverage {
  /** curve[n - 1]: chance that the owner has an answer for each of the first n moves. */
  curve: number[];
  /** The part of the curve where the master games had already run out. */
  beyond: number[];
  /** Most likely first. */
  gaps: Gap[];
}

interface Reach {
  mass: number;
  best: number;
  ucis: string[];
  sans: string[];
}

const merge = (layer: Map<string, Reach>, key: string, next: Reach): void => {
  const old = layer.get(key);
  if (!old) {
    layer.set(key, next);
    return;
  }
  const leading = next.best > old.best ? next : old;
  layer.set(key, { ...leading, mass: old.mass + next.mass });
};

/** Coverage of the owner's first `moves` moves. */
export const analyseCoverage = (
  graph: RepertoireGraph,
  shares: Shares,
  moves: number
): Coverage => {
  const curve: number[] = [];
  const beyondAt: number[] = [];
  const gaps = new Map<string, Gap>();
  const note = (gap: Gap) => {
    const old = gaps.get(gap.id);
    if (!old) gaps.set(gap.id, gap);
    else
      gaps.set(gap.id, {
        ...(gap.probability > old.probability ? gap : old),
        move: Math.min(old.move, gap.move),
        probability: old.probability + gap.probability,
      });
  };
  let beyond = 0;

  /** The opponent's turn: spreads each position over the replies masters play. */
  const reply = (layer: Map<string, Reach>, move: number) => {
    const next = new Map<string, Reach>();
    for (const [key, at] of layer) {
      const stats = shares.get(key);
      if (!stats || stats.games <= 0) {
        beyond += at.mass;
        continue;
      }
      const recorded = graph.positions.get(key)?.moves ?? [];
      for (const m of stats.moves) {
        const share = m.games / stats.games;
        const mass = at.mass * share;
        const known = recorded.find((r) => r.uci === m.uci);
        const toKey = known?.toKey ?? playOnKey(key, m.uci)?.toKey;
        if (!toKey) continue;
        // Another move order may already have an answer to this position.
        const answered = isAnswered(graph, toKey);
        if (known || answered) {
          merge(next, toKey, {
            mass,
            best: at.best * share,
            ucis: [...at.ucis, m.uci],
            sans: [...at.sans, m.san],
          });
        } else {
          note({
            id: `${key}:${m.uci}`,
            kind: "reply",
            key,
            reply: { uci: m.uci, san: m.san, toKey },
            ucis: at.ucis,
            sans: at.sans,
            probability: mass,
            move,
          });
        }
      }
    }
    return next;
  };

  let layer = new Map<string, Reach>([
    [START_KEY, { mass: 1, best: 1, ucis: [], sans: [] }],
  ]);
  if (graph.side === "b") layer = reply(layer, 1);

  for (let move = 1; move <= moves; move++) {
    const after = new Map<string, Reach>();
    let answered = 0;
    for (const [key, at] of layer) {
      const main = graph.positions.get(key)?.main;
      if (!main) {
        note({
          id: key,
          kind: at.ucis.length === 0 ? "first" : "answer",
          key,
          ucis: at.ucis,
          sans: at.sans,
          probability: at.mass,
          move,
        });
        continue;
      }
      answered += at.mass;
      merge(after, main.toKey, {
        mass: at.mass,
        best: at.best,
        ucis: [...at.ucis, main.uci],
        sans: [...at.sans, main.san],
      });
    }
    curve.push(Math.min(1, answered + beyond));
    beyondAt.push(beyond);
    if (move === moves) break;
    layer = reply(after, move + 1);
  }

  return {
    curve,
    beyond: beyondAt,
    gaps: [...gaps.values()].sort(
      (a, b) => b.probability - a.probability || a.id.localeCompare(b.id)
    ),
  };
};

/** Chance of reaching each position when the owner follows the repertoire, 0 to 1. */
export const reachOf = (
  graph: RepertoireGraph,
  shares: Shares,
  maxPly = 40
): Map<string, number> => {
  const total = new Map<string, number>();
  let layer = new Map([[START_KEY, 1]]);
  for (let ply = 0; ply <= maxPly && layer.size > 0; ply++) {
    const next = new Map<string, number>();
    for (const [key, mass] of layer) {
      total.set(key, Math.min(1, (total.get(key) ?? 0) + mass));
      const position = graph.positions.get(key);
      if (!position) continue;
      const stats = shares.get(key);
      for (const move of position.moves) {
        if (!move.main) continue;
        const games = stats?.moves.find((m) => m.uci === move.uci)?.games ?? 0;
        const share = move.own ? 1 : stats ? games / stats.games : 0;
        if (share > 0)
          next.set(move.toKey, (next.get(move.toKey) ?? 0) + mass * share);
      }
    }
    layer = next;
  }
  return total;
};
