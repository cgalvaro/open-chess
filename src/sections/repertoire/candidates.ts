import type { ExplorerMove, ExplorerPosition } from "@/lib/explorer";
import {
  isAnswered,
  playOnKey,
  type GraphMove,
  type OwnResult,
  type OwnResults,
  type RepertoireGraph,
} from "@/lib/repertoire";

/** One move that could be played here, from every source at once. */
export interface Candidate {
  uci: string;
  san: string;
  masters?: ExplorerMove;
  mine?: OwnResult;
  recorded?: GraphMove;
  /**
   * main: the owner's move here. aside: recorded, but another move is played.
   * covered: a reply with an answer. open: a reply still without one.
   * none: not in the repertoire.
   */
  status: "main" | "aside" | "covered" | "open" | "none";
}

export const candidatesAt = (
  graph: RepertoireGraph,
  key: string,
  masters: ExplorerPosition | undefined,
  own: OwnResults
): Candidate[] => {
  const position = graph.positions.get(key);
  const mine = own.get(key);
  const ucis = new Set([
    ...(masters?.moves ?? []).map((m) => m.uci),
    ...(mine?.keys() ?? []),
    ...(position?.moves ?? []).map((m) => m.uci),
  ]);
  const list: Candidate[] = [];
  for (const uci of ucis) {
    const played = playOnKey(key, uci);
    if (!played) continue;
    const recorded = position?.moves.find((m) => m.uci === uci);
    const answered = isAnswered(graph, played.toKey);
    const ownTurn = key.split(" ")[1] === graph.side;
    list.push({
      uci,
      san: played.san,
      masters: masters?.moves.find((m) => m.uci === uci),
      mine: mine?.get(uci),
      recorded,
      status: ownTurn
        ? recorded?.main
          ? "main"
          : recorded
            ? "aside"
            : "none"
        : answered
          ? "covered"
          : recorded
            ? "open"
            : "none",
    });
  }
  const first = (c: Candidate) => Number(c.status === "main");
  return list.sort(
    (a, b) =>
      first(b) - first(a) ||
      (b.masters?.games ?? 0) - (a.masters?.games ?? 0) ||
      (b.mine?.games ?? 0) - (a.mine?.games ?? 0) ||
      (a.uci < b.uci ? -1 : 1)
  );
};

/** A reply worth preparing: at least this share of the master games here. */
export const SUGGEST_SHARE = 0.05;
const SUGGEST_MAX = 4;

/** Common replies the repertoire has no answer to, most played first. */
export const suggestReplies = (
  candidates: readonly Candidate[],
  masters: ExplorerPosition | undefined
): Candidate[] =>
  candidates
    .filter(
      (c) =>
        c.status === "none" &&
        c.masters !== undefined &&
        masters !== undefined &&
        c.masters.games / masters.games >= SUGGEST_SHARE
    )
    .slice(0, SUGGEST_MAX);

/** Points scored, 0 to 100. */
export const scoreOf = (r: OwnResult): number =>
  Math.round(((r.wins + r.draws / 2) * 100) / r.games);
