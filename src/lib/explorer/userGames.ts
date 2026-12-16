import { Chess } from "chess.js";
import { positionKey } from "./key";
import { splitPercent } from "./stats";
import type { UserExplorerMove, UserExplorerPosition } from "./types";

/** The parts of a saved game this module reads (a StoredGame fits). */
export interface UserGameInput {
  pgn: string;
  white: { name: string };
  black: { name: string };
  result?: string;
  date?: string;
  deleted?: boolean;
}

export interface UserExplorerOptions {
  /** Names the user plays under. "you" and "me" always count (local games). */
  names?: readonly string[];
  /** Plies to index per game (default 40). */
  maxPly?: number;
}

const DEFAULT_NAMES = ["you", "me"];

/** Which colour the user played, when the names tell. */
export const userSideOf = (
  game: Pick<UserGameInput, "white" | "black">,
  names: readonly string[] = []
): "w" | "b" | undefined => {
  const set = new Set(
    [...DEFAULT_NAMES, ...names].map((n) => n.trim().toLowerCase())
  );
  const white = set.has(game.white.name?.trim().toLowerCase() ?? "");
  const black = set.has(game.black.name?.trim().toLowerCase() ?? "");
  if (white && !black) return "w";
  if (black && !white) return "b";
  return undefined;
};

type Acc = {
  uci: string;
  san: string;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  byUser: boolean;
  userGames: number;
  lastDate?: string;
};

export interface UserExplorer {
  lookup(fen: string): UserExplorerPosition | undefined;
  /** Games used (right side known, finished, legal). */
  games: number;
  /** Games skipped because the user's side or the result is unknown, or the PGN is bad. */
  skipped: number;
  positions: number;
}

/**
 * Builds explorer statistics from the user's saved games. Results are from the
 * user's point of view. Games where the user's side cannot be told from the
 * names, unfinished games and unreadable PGNs are skipped and counted.
 */
export const buildUserExplorer = (
  games: readonly UserGameInput[],
  options: UserExplorerOptions = {}
): UserExplorer => {
  const maxPly = options.maxPly ?? 40;
  const table = new Map<string, Map<string, Acc>>();
  let used = 0;
  let skipped = 0;

  for (const game of games) {
    if (game.deleted) continue;
    const side = userSideOf(game, options.names);
    const outcome =
      game.result === "1/2-1/2"
        ? "draw"
        : game.result === "1-0"
          ? side === "w"
            ? "win"
            : "loss"
          : game.result === "0-1"
            ? side === "b"
              ? "win"
              : "loss"
            : undefined;
    if (!side || !outcome) {
      skipped++;
      continue;
    }
    let history;
    try {
      const chess = new Chess();
      chess.loadPgn(game.pgn);
      history = chess.history({ verbose: true });
    } catch {
      skipped++;
      continue;
    }
    if (history.length === 0) {
      skipped++;
      continue;
    }
    used++;
    const date =
      game.date && /^\d{4}/.test(game.date)
        ? game.date.replace(/\./g, "-")
        : undefined;
    // A custom start position makes the first moves unreachable from the
    // standard start, which is fine: keys come from each move's own FEN.
    for (const move of history.slice(0, maxPly)) {
      const key = positionKey(move.before);
      let moves = table.get(key);
      if (!moves) table.set(key, (moves = new Map()));
      const uci = move.from + move.to + (move.promotion ?? "");
      let acc = moves.get(uci);
      if (!acc) {
        acc = {
          uci,
          san: move.san,
          games: 0,
          wins: 0,
          draws: 0,
          losses: 0,
          byUser: false,
          userGames: 0,
        };
        moves.set(uci, acc);
      }
      acc.games++;
      if (move.color === side) {
        acc.byUser = true;
        acc.userGames++;
      }
      if (outcome === "win") acc.wins++;
      else if (outcome === "draw") acc.draws++;
      else acc.losses++;
      if (date && (!acc.lastDate || date > acc.lastDate)) acc.lastDate = date;
    }
  }

  const lookup = (fen: string): UserExplorerPosition | undefined => {
    const key = positionKey(fen);
    const found = table.get(key);
    if (!found) return undefined;
    const accs = [...found.values()].sort(
      (a, b) => b.games - a.games || (a.uci < b.uci ? -1 : 1)
    );
    const total = accs.reduce((s, a) => s + a.games, 0);
    const wins = accs.reduce((s, a) => s + a.wins, 0);
    const draws = accs.reduce((s, a) => s + a.draws, 0);
    const losses = accs.reduce((s, a) => s + a.losses, 0);
    const toPct = (w: number, d: number, l: number) => {
      const [a, b, c] = splitPercent(w, d, l);
      return { wins: a, draws: b, losses: c };
    };
    const moves: UserExplorerMove[] = accs.map((a) => ({
      uci: a.uci,
      san: a.san,
      games: a.games,
      wins: a.wins,
      draws: a.draws,
      losses: a.losses,
      sharePct: Math.round((a.games * 100) / total),
      resultPct: toPct(a.wins, a.draws, a.losses),
      byUser: a.byUser,
      userGames: a.userGames,
      lastDate: a.lastDate,
    }));
    return {
      key,
      games: total,
      wins,
      draws,
      losses,
      resultPct: toPct(wins, draws, losses),
      moves,
    };
  };

  return { lookup, games: used, skipped, positions: table.size };
};
