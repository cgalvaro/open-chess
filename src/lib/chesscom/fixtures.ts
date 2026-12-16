/** Invented chess.com data for tests. No real accounts. */
import { ChessComRawGame } from "./types";

export const OWNER = "Casey_Rook";

const pgnFor = (o: {
  date: string;
  white: string;
  black: string;
  result: string;
  welo: number;
  belo: number;
  tc: string;
  termination: string;
  link: string;
  eco?: string;
}) =>
  [
    `[Event "${o.tc.includes("/") ? "Daily Chess" : "Live Chess"}"]`,
    '[Site "Chess.com"]',
    `[Date "${o.date}"]`,
    '[Round "-"]',
    `[White "${o.white}"]`,
    `[Black "${o.black}"]`,
    `[Result "${o.result}"]`,
    `[ECO "${o.eco ?? "C20"}"]`,
    `[WhiteElo "${o.welo}"]`,
    `[BlackElo "${o.belo}"]`,
    `[TimeControl "${o.tc}"]`,
    `[Termination "${o.termination}"]`,
    `[Link "${o.link}"]`,
    "",
    `1. e4 {[%clk 0:09:58]} 1... e5 {[%clk 0:09:57]} 2. Qh5 {[%clk 0:09:50]} 2... Nc6 {[%clk 0:09:40]} ${o.result}`,
  ].join("\n");

const UUID_A = "11111111-aaaa-4bbb-8ccc-000000000001";
const UUID_B = "22222222-aaaa-4bbb-8ccc-000000000002";
const UUID_C = "33333333-aaaa-4bbb-8ccc-000000000003";
const UUID_D = "44444444-aaaa-4bbb-8ccc-000000000004";
const UUID_E = "55555555-aaaa-4bbb-8ccc-000000000005";
const UUID_F = "66666666-aaaa-4bbb-8ccc-000000000006";

/** 2026-12-10 10:00 UTC. */
export const T0 = 1_796_896_800;

/** Rapid win as white, no accuracies. */
export const rapidWin: ChessComRawGame = {
  url: "https://www.chess.com/game/live/900000000001",
  pgn: pgnFor({
    date: "2026.12.10",
    white: OWNER,
    black: "Pawn_Storm_77",
    result: "1-0",
    welo: 910,
    belo: 940,
    tc: "600",
    termination: `${OWNER} won by resignation`,
    link: `https://www.chess.com/game/live/${UUID_A}`,
    eco: "C20",
  }),
  time_control: "600",
  end_time: T0,
  rated: true,
  time_class: "rapid",
  rules: "chess",
  uuid: UUID_A,
  white: { username: OWNER, rating: 910, result: "win" },
  black: { username: "Pawn_Storm_77", rating: 940, result: "resigned" },
  eco: "https://www.chess.com/openings/Kings-Pawn-Opening",
};

/** Blitz loss as black with accuracies and a title. */
export const blitzLoss: ChessComRawGame = {
  url: "https://www.chess.com/game/live/900000000002",
  pgn: pgnFor({
    date: "2026.12.11",
    white: "Knight_Fork_Fan",
    black: OWNER,
    result: "1-0",
    welo: 1500,
    belo: 925,
    tc: "180+2",
    termination: "Knight_Fork_Fan won on time",
    link: `https://www.chess.com/game/live/${UUID_B}`,
  }),
  time_control: "180+2",
  end_time: T0 + 86_400,
  rated: true,
  time_class: "blitz",
  rules: "chess",
  uuid: UUID_B,
  white: {
    username: "Knight_Fork_Fan",
    rating: 1500,
    result: "win",
    title: "NM",
  },
  black: { username: OWNER, rating: 925, result: "timeout" },
  accuracies: { white: 88.5, black: 71.2 },
};

/** Daily game drawn by agreement, owner is black. */
export const dailyDraw: ChessComRawGame = {
  url: "https://www.chess.com/game/daily/900000000003",
  pgn: pgnFor({
    date: "2026.12.12",
    white: "Slow_Bishop",
    black: OWNER,
    result: "1/2-1/2",
    welo: 1010,
    belo: 1000,
    tc: "1/172800",
    termination: "Game drawn by agreement",
    link: "https://www.chess.com/game/daily/900000000003",
  }),
  time_control: "1/172800",
  end_time: T0 + 2 * 86_400,
  rated: false,
  time_class: "daily",
  rules: "chess",
  uuid: UUID_C,
  white: { username: "Slow_Bishop", rating: 1010, result: "agreed" },
  black: { username: OWNER.toLowerCase(), rating: 1000, result: "agreed" },
};

/** Chess960 game: must be skipped. */
export const variantGame: ChessComRawGame = {
  ...rapidWin,
  url: "https://www.chess.com/game/live/900000000004",
  uuid: UUID_D,
  rules: "chess960",
  end_time: T0 + 3 * 86_400,
};

/** A game without a PGN: must be skipped. */
export const noPgnGame: ChessComRawGame = {
  ...rapidWin,
  url: "https://www.chess.com/game/live/900000000005",
  uuid: UUID_E,
  pgn: undefined,
};

export const uuids = { A: UUID_A, B: UUID_B, C: UUID_C, D: UUID_D, E: UUID_E };

export const archiveUrl = (user: string, y: number, m: number) =>
  `https://api.chess.com/pub/player/${user.toLowerCase()}/games/${y}/${String(m).padStart(2, "0")}`;

interface FakeRoute {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
}

/**
 * A fetch that answers from a map of URL to route (or a list of routes, used
 * one per call, the last one repeating). Records every URL requested.
 */
export const fakeFetch = (routes: Record<string, FakeRoute | FakeRoute[]>) => {
  const calls: string[] = [];
  const counters = new Map<string, number>();
  const impl = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    const entry = routes[url];
    if (!entry) return new Response("{}", { status: 404 });
    const list = Array.isArray(entry) ? entry : [entry];
    const n = counters.get(url) ?? 0;
    counters.set(url, n + 1);
    const route = list[Math.min(n, list.length - 1)];
    return new Response(JSON.stringify(route.body ?? {}), {
      status: route.status ?? 200,
      headers: route.headers,
    });
  }) as typeof fetch;
  return { fetch: impl, calls };
};

/** Standard routes: archives list plus two months of games. */
export const standardRoutes = (): Record<string, FakeRoute> => ({
  "https://api.chess.com/pub/player/casey_rook/games/archives": {
    body: {
      archives: [
        archiveUrl(OWNER, 2026, 11),
        archiveUrl(OWNER, 2026, 12),
        archiveUrl(OWNER, 2026, 10),
      ],
    },
  },
  [archiveUrl(OWNER, 2026, 12)]: {
    body: { games: [rapidWin, blitzLoss, dailyDraw, variantGame, noPgnGame] },
  },
  [archiveUrl(OWNER, 2026, 11)]: {
    body: {
      games: [
        {
          ...rapidWin,
          pgn: (rapidWin.pgn as string).replace(UUID_A, UUID_F),
          uuid: UUID_F,
          url: "https://www.chess.com/game/live/900000000006",
          end_time: T0 - 40 * 86_400,
        },
      ],
    },
  },
  [archiveUrl(OWNER, 2026, 10)]: { body: { games: [] } },
});
