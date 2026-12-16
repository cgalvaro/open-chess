import type { LoadedGame } from "@/types/game";
import { logError } from "@/lib/errors";

/** Lichess game lists and single-game export. Called on user action only. */

interface RawPlayer {
  user?: { name?: string; title?: string };
  rating?: number;
}

interface RawGame {
  id: string;
  createdAt?: number;
  lastMoveAt?: number;
  status?: string;
  winner?: string;
  moves?: string;
  pgn?: string;
  clock?: { initial?: number; increment?: number };
  players: { white?: RawPlayer; black?: RawPlayer };
}

const NDJSON = { accept: "application/x-ndjson" };

const playerOf = (p: RawPlayer | undefined, fallback: string) => ({
  name: p?.user?.name ?? fallback,
  rating: p?.rating,
  title: p?.user?.title,
});

const resultOf = (g: RawGame): string => {
  if (g.status === "draw") return "1/2-1/2";
  if (g.winner === "white") return "1-0";
  if (g.winner === "black") return "0-1";
  return "*";
};

const toLoaded = (g: RawGame): LoadedGame => ({
  id: g.id,
  pgn: g.pgn ?? "",
  white: playerOf(g.players.white, "White"),
  black: playerOf(g.players.black, "Black"),
  result: resultOf(g),
  timeControl: `${Math.floor((g.clock?.initial ?? 0) / 60)}+${g.clock?.increment ?? 0}`,
  date: new Date(g.createdAt || (g.lastMoveAt as number)).toLocaleDateString(),
  movesNb: g.moves === undefined ? 0 : g.moves.split(" ").length,
  url: `https://lichess.org/${g.id}`,
});

export const getLichessUserRecentGames = async (
  username: string,
  signal?: AbortSignal
): Promise<LoadedGame[]> => {
  // Lichess user ids are the lowercase name; the typed case and stray
  // spaces must not change the request (or what is cached for it).
  const url =
    `https://lichess.org/api/games/user/${encodeURIComponent(username.trim().toLowerCase())}` +
    `?until=${Date.now()}&max=50&pgnInJson=true&sort=dateDesc&clocks=true`;
  const response = await fetch(url, {
    method: "GET",
    headers: NDJSON,
    signal,
  });
  if (response.status >= 400)
    throw new Error("Error fetching games from Lichess");
  const text = await response.text();
  return text
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => toLoaded(JSON.parse(line) as RawGame));
};

export const fetchLichessGame = async (
  gameId: string,
  signal?: AbortSignal
): Promise<string | { error: string }> => {
  try {
    const response = await fetch(
      `https://lichess.org/game/export/${gameId}?pgnInJson=true&clocks=true`,
      { method: "GET", headers: NDJSON, signal }
    );
    if (response.status >= 400) {
      throw new Error(`Error fetching game ${gameId} from Lichess`);
    }
    const body = await response.json();
    return body.pgn as string;
  } catch (error) {
    logError(error);
    return { error: error instanceof Error ? error.message : "Unknown error" };
  }
};
