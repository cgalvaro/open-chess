// Opening moves for the Maia bots. Maia-2 was trained without the first 10
// plies of each game (docs/MAIA.md), so its opening moves are not human:
// plies 1 to 10 come from the opening book (book.ts) or, when the book has
// no line, from the moves database (public/explorer, CC0), weighted by the
// number of games. Maia only plays when both have nothing.
//
// Rating band: the shipped database holds one band, games between players
// rated 2200 to 2900 (public/explorer/index.json), so that band is the
// nearest to every bot. A source with several bands uses the elo argument of
// lookup() to answer from the band nearest the bot.

import type { Rng } from "@/lib/rng";
import type { ExplorerPosition } from "@/lib/explorer/types";

/** Plies 1 to 10 (positions with 0 to 9 moves played) are opening plies. */
export const OPENING_PLIES = 10;

/**
 * Moves played in fewer than 2% of the position's games are left out (the
 * most played move always stays), like the floor of Maia's sampling rule.
 */
export const EXPLORER_MIN_SHARE = 0.02;

export interface OpeningExplorer {
  /** Database statistics of a position for a bot of this rating. */
  lookup(fen: string, elo: number): Promise<ExplorerPosition | undefined>;
}

export interface ExplorerCandidate {
  uci: string;
  weight: number;
}

/** Legal database moves of a position with their weights, most played first. */
export const explorerCandidates = (
  position: ExplorerPosition | undefined,
  legal: readonly string[]
): ExplorerCandidate[] => {
  if (!position) return [];
  const allowed = new Set(legal);
  const moves = position.moves
    .filter((m) => m.games > 0 && allowed.has(m.uci))
    .sort((a, b) => b.games - a.games || (a.uci < b.uci ? -1 : 1));
  const total = moves.reduce((s, m) => s + m.games, 0);
  return moves
    .filter((m, i) => i === 0 || m.games >= total * EXPLORER_MIN_SHARE)
    .map((m) => ({ uci: m.uci, weight: m.games }));
};

/** Samples one candidate by weight. Null when there is none. */
export const pickWeighted = (
  candidates: readonly ExplorerCandidate[],
  rng: Rng
): string | null => {
  const total = candidates.reduce((s, c) => s + c.weight, 0);
  if (total <= 0) return null;
  let r = rng() * total;
  for (const c of candidates) {
    r -= c.weight;
    if (r < 0) return c.uci;
  }
  return candidates[candidates.length - 1].uci;
};

/**
 * A database move for the position, or null when the position is not in
 * the database or the database cannot be read (offline before the first
 * load, for example): the bot then falls back to its engine.
 */
export const getExplorerMove = async (
  explorer: OpeningExplorer,
  fen: string,
  elo: number,
  legal: readonly string[],
  rng: Rng
): Promise<string | null> => {
  let position: ExplorerPosition | undefined;
  try {
    position = await explorer.lookup(fen, elo);
  } catch {
    return null;
  }
  return pickWeighted(explorerCandidates(position, legal), rng);
};
