import { Chess } from "chess.js";
import { positionKey } from "@/lib/explorer/key";
import { userSideOf } from "@/lib/explorer/userGames";
import type { RepertoireGraph } from "./graph";
import { START_KEY, turnOf, type Side } from "./types";

/** The opening of a saved game, read once and kept in memory. */
export interface GameLine {
  /** Local id, for the /analysis?gameId= link. */
  id: number;
  side: Side;
  outcome?: "win" | "draw" | "loss";
  opponent: string;
  /** As saved, "2026.12.13" or "2026-12-13"; may hold "??". */
  date?: string;
  ucis: string[];
  sans: string[];
  /** Position before the first move and after each: ucis.length + 1 keys. */
  keys: string[];
}

export interface SavedGame {
  id: number;
  uid?: string;
  updatedAt?: string;
  pgn: string;
  white: { name: string };
  black: { name: string };
  result?: string;
  date?: string;
  deleted?: boolean;
}

/** Deeper than any repertoire line and any master statistics. */
const MAX_PLY = 40;

type Moves = Pick<GameLine, "ucis" | "sans" | "keys">;

const parsed = new Map<string, Moves | null>();

const readMoves = (game: SavedGame): Moves | null => {
  const cacheKey = `${game.uid ?? game.id}:${game.updatedAt ?? ""}`;
  const known = parsed.get(cacheKey);
  if (known !== undefined) return known;
  let moves: Moves | null = null;
  try {
    const chess = new Chess();
    chess.loadPgn(game.pgn);
    const history = chess.history({ verbose: true }).slice(0, MAX_PLY);
    if (history.length > 0 && positionKey(history[0].before) === START_KEY)
      moves = {
        ucis: history.map((m) => m.from + m.to + (m.promotion ?? "")),
        sans: history.map((m) => m.san),
        keys: [START_KEY, ...history.map((m) => positionKey(m.after))],
      };
  } catch {
    // An unreadable game says nothing about the repertoire.
  }
  parsed.set(cacheKey, moves);
  return moves;
};

/** The opening of one game, when the owner's side is known and it starts normally. */
export const gameLine = (
  game: SavedGame,
  names: readonly string[]
): GameLine | undefined => {
  if (game.deleted) return undefined;
  const side = userSideOf(game, names);
  if (!side) return undefined;
  const moves = readMoves(game);
  if (!moves) return undefined;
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
  return {
    id: game.id,
    side,
    outcome,
    opponent: (side === "w" ? game.black.name : game.white.name) || "Unknown",
    date: game.date,
    ...moves,
  };
};

export interface OwnResult {
  games: number;
  wins: number;
  draws: number;
  losses: number;
}

/** position key to UCI move to the owner's results, for games played as one side. */
export type OwnResults = ReadonlyMap<string, ReadonlyMap<string, OwnResult>>;

export const ownResults = (
  lines: readonly GameLine[],
  side: Side
): OwnResults => {
  const table = new Map<string, Map<string, OwnResult>>();
  for (const line of lines) {
    if (line.side !== side || !line.outcome) continue;
    const seen = new Set<string>();
    line.ucis.forEach((uci, i) => {
      const key = line.keys[i];
      // A repeated position counts once per game.
      if (seen.has(`${key}:${uci}`)) return;
      seen.add(`${key}:${uci}`);
      const moves = table.get(key) ?? new Map<string, OwnResult>();
      const r = moves.get(uci) ?? { games: 0, wins: 0, draws: 0, losses: 0 };
      r.games++;
      if (line.outcome === "win") r.wins++;
      else if (line.outcome === "draw") r.draws++;
      else r.losses++;
      moves.set(uci, r);
      table.set(key, moves);
    });
  }
  return table;
};

export interface Departure {
  game: GameLine;
  /**
   * you: the owner played something else than the repertoire says.
   * opponent: a reply that is not in the repertoire.
   */
  who: "you" | "opponent";
  /** Moves before the departure. */
  ply: number;
  key: string;
  played: { uci: string; san: string };
  /** The repertoire's move (who "you") or the replies it covers. */
  expected: string[];
  /** How many of the games in the list left in this same way. */
  times: number;
}

export interface GamesReport {
  /** Games played as this side that could be compared. */
  compared: number;
  /** Games that stayed inside, or went past the end of a line. */
  followed: number;
  /** In the order of the games given. */
  departures: Departure[];
}

/**
 * Where a game left the repertoire for good. Another move order that comes
 * back to a known position is not a departure, so the check starts from the
 * last position of the game that the repertoire reaches.
 */
export const findDeparture = (
  line: GameLine,
  graph: RepertoireGraph
): Omit<Departure, "times"> | undefined => {
  let ply = -1;
  line.keys.forEach((key, i) => {
    if (graph.reachable.has(key)) ply = i;
  });
  if (ply < 0 || ply >= line.ucis.length) return undefined;
  const key = line.keys[ply];
  const position = graph.positions.get(key);
  const own = turnOf(key) === graph.side;
  const expected = own
    ? position?.main
      ? [position.main.san]
      : []
    : (position?.moves ?? []).map((m) => m.san);
  // Nothing recorded here: the line simply ends, nobody left it.
  if (expected.length === 0) return undefined;
  return {
    game: line,
    who: own ? "you" : "opponent",
    ply,
    key,
    played: { uci: line.ucis[ply], san: line.sans[ply] },
    expected,
  };
};

export const compareGames = (
  lines: readonly GameLine[],
  graph: RepertoireGraph
): GamesReport => {
  const mine = lines.filter((l) => l.side === graph.side);
  const found = mine
    .map((line) => findDeparture(line, graph))
    .filter((d) => d !== undefined);
  const sameWay = (d: { key: string; played: { uci: string } }) =>
    `${d.key}:${d.played.uci}`;
  const times = new Map<string, number>();
  for (const d of found)
    times.set(sameWay(d), (times.get(sameWay(d)) ?? 0) + 1);
  return {
    compared: mine.length,
    followed: mine.length - found.length,
    departures: found.map((d) => ({ ...d, times: times.get(sameWay(d)) ?? 1 })),
  };
};
