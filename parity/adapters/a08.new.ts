// Adapter for A08 (game import and player data), new implementation. Output
// shape follows parity/golden/a08.json; the scenarios are those of
// docs/cleanroom/specs/A08.md section 10.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Chess } from "chess.js";
import { Provider, createStore } from "jotai";
import { createElement, type ReactNode } from "react";
import { vi } from "vitest";
import { FIXTURES, readJson } from "../lib/common";
import { installDom, renderHook, flush } from "../lib/dom";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const item = "a08";

export const sources = [
  "src/lib/chesscom/games.ts",
  "src/lib/chesscom/index.ts",
  "src/lib/lichess/index.ts",
  "src/lib/lichess/games.ts",
  "src/lib/lichess/cloudEval.ts",
  "src/hooks/usePlayersData.ts",
];

const stored = vi.hoisted(() => ({ game: undefined as unknown }));
vi.mock("@/hooks/useGameDatabase", () => ({
  useGameDatabase: () => ({ gameFromUrl: stored.game }),
}));

interface Route {
  status?: number;
  body?: unknown;
  text?: string;
  throws?: string;
}
type Call = { url: string; init: unknown };

const http = (name: string) => join(FIXTURES, "http", name);
const json = <T>(name: string) => readJson<T>(http(name));

/** Replaces fetch with canned answers per exact URL and records every call. */
const installFetch = (routes: Record<string, Route>) => {
  const calls: Call[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (...args: unknown[]) => {
    const url = String(args[0]);
    const init = args[1] as
      | { method?: string; headers?: unknown; signal?: unknown }
      | undefined;
    calls.push({
      url,
      init:
        args.length < 2
          ? null
          : {
              method: init?.method ?? null,
              headers: init?.headers ?? null,
              signal: init?.signal ? "AbortSignal" : null,
            },
    });
    const route = routes[url] ?? { status: 404, body: {} };
    if (route.throws) {
      const error = new Error(route.throws);
      error.name = route.throws;
      throw error;
    }
    const text = route.text ?? JSON.stringify(route.body ?? {});
    return {
      status: route.status ?? 200,
      ok: (route.status ?? 200) < 400,
      json: async () => JSON.parse(text),
      text: async () => text,
    };
  }) as typeof fetch;
  return {
    calls,
    urls: () => calls.map((c) => c.url),
    restore: () => {
      globalThis.fetch = original;
    },
  };
};

const show = (part: unknown): string =>
  part instanceof Error
    ? `Error:${part.message}`
    : typeof part === "string"
      ? part
      : JSON.stringify(part);

export const run = async (): Promise<unknown> => {
  const dom = installDom();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-16T10:00:00Z"));
  const dateText = Date.prototype.toLocaleDateString;
  Date.prototype.toLocaleDateString = function () {
    return dateText.call(this, "en-US", { timeZone: "UTC" });
  };
  const logged: string[] = [];
  const realError = console.error;
  console.error = (...parts: unknown[]) => {
    logged.push(parts.map(show).join(" "));
  };

  const chesscom = await import("../../src/lib/chesscom");
  const lichess = await import("../../src/lib/lichess");
  const { usePlayersData } = await import("../../src/hooks/usePlayersData");

  const setFlag = (key: string, value: string | null) => {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  };
  const out: Record<string, unknown> = {};

  try {
    const routes = json<{ routes: Record<string, Route> }>(
      "chesscom-routes.json"
    ).routes;
    const base = "https://api.chess.com/pub/player/casey_rook/games/2026";

    {
      const f = installFetch(routes);
      const games = await chesscom.getChessComUserRecentGames("casey_rook");
      out.chesscomRecent = { calls: f.calls, games };
      f.restore();
    }
    {
      const f = installFetch({ [`${base}/12`]: routes[`${base}/12`] });
      const games = await chesscom.getChessComUserRecentGames(
        "casey_rook",
        new AbortController().signal
      );
      out.chesscomRecentWithSignal = { calls: f.calls, count: games.length };
      f.restore();
    }
    {
      const f = installFetch({
        [`${base}/12`]: { status: 404, body: json("chesscom-error.json") },
        [`${base}/11`]: { body: { games: [] } },
      });
      out.chesscomFutureMonth = (
        await chesscom.getChessComUserRecentGames("casey_rook")
      ).length;
      f.restore();
    }
    {
      const f = installFetch({
        [`${base}/12`]: { status: 500, body: { message: "oops" } },
      });
      out.chesscomServerError = await chesscom
        .getChessComUserRecentGames("casey_rook")
        .then(
          () => ({ throws: null }),
          (e: Error) => ({ throws: e.message })
        );
      f.restore();
    }

    const avatar = json("chesscom-avatar.json");
    const avatarRoutes: Record<string, Route> = {
      "https://api.chess.com/pub/player/casey_rook": { body: avatar },
      "https://api.chess.com/pub/player/we%20ird%2Fname": { body: {} },
    };
    {
      setFlag(chesscom.CHESS_COM_AVATARS_KEY, null);
      const f = installFetch(avatarRoutes);
      out.avatarOff = {
        calls: f.calls,
        enabled: chesscom.isChessComAvatarFetchEnabled(),
        result: await chesscom.getChessComUserAvatar("Casey_Rook"),
      };
      f.restore();
    }
    {
      setFlag(chesscom.CHESS_COM_AVATARS_KEY, "true");
      const f = installFetch(avatarRoutes);
      const result = await chesscom.getChessComUserAvatar("  Casey_Rook ");
      const noAvatarField = await chesscom.getChessComUserAvatar("we ird/name");
      out.avatarOn = {
        calls: f.calls,
        enabled: chesscom.isChessComAvatarFetchEnabled(),
        noAvatarField,
        result,
      };
      f.restore();
    }
    setFlag(chesscom.CHESS_COM_AVATARS_KEY, "yes");
    out.avatarBadFlag = chesscom.isChessComAvatarFetchEnabled();
    setFlag(chesscom.CHESS_COM_AVATARS_KEY, null);

    {
      const listUrl =
        "https://lichess.org/api/games/user/casey_rook?until=1797415200000&max=50&pgnInJson=true&sort=dateDesc&clocks=true";
      const text = readFileSync(http("lichess-games-user.ndjson"), "utf8");
      const f = installFetch({ [listUrl]: { text } });
      out.lichessRecent = {
        calls: f.calls,
        games: await lichess.getLichessUserRecentGames("casey_rook"),
      };
      f.restore();
    }
    {
      const f = installFetch({});
      out.lichessRecentError = await lichess
        .getLichessUserRecentGames("casey_rook")
        .then(
          () => ({ throws: null }),
          (e: Error) => ({ throws: e.message })
        );
      f.restore();
    }
    {
      const exportUrl =
        "https://lichess.org/game/export/parityg01?pgnInJson=true&clocks=true";
      const f = installFetch({
        [exportUrl]: { body: json("lichess-game-export.json") },
      });
      const first = await lichess.fetchLichessGame("parityg01");
      const second = await lichess.fetchLichessGame("parityg01");
      out.lichessGame = {
        calls: f.calls,
        result: first,
        samePgn: first === second,
      };
      f.restore();
    }
    {
      const f = installFetch({});
      out.lichessGameNotFound = {
        result: await lichess.fetchLichessGame("missing"),
      };
      f.restore();
    }

    const blackFen =
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
    const whiteFen =
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1";
    const evalUrl = (fen: string, n: number) =>
      `https://lichess.org/api/cloud-eval?fen=${fen}&multiPv=${n}`;
    {
      setFlag(lichess.LICHESS_CLOUD_EVAL_KEY, null);
      const f = installFetch({});
      out.cloudEvalOff = {
        calls: f.calls,
        result: await lichess.getLichessEval(blackFen, 3),
      };
      f.restore();
    }
    {
      setFlag(lichess.LICHESS_CLOUD_EVAL_KEY, "true");
      const f = installFetch({
        [evalUrl(blackFen, 3)]: { body: json("lichess-cloud-eval.json") },
        [evalUrl(blackFen, 1)]: { body: json("lichess-cloud-eval.json") },
        [evalUrl(blackFen, 2)]: {
          status: 404,
          body: json("lichess-cloud-eval-notfound.json"),
        },
      });
      const multiPv3 = await lichess.getLichessEval(blackFen, 3);
      const multiPv1 = await lichess.getLichessEval(blackFen, 1);
      const notFound = await lichess.getLichessEval(blackFen, 2);
      const whiteToMove = await lichess.getLichessEval(whiteFen, 3);
      out.cloudEvalOn = {
        calls: f.calls,
        multiPv1,
        multiPv3,
        notFound,
        whiteToMove,
      };
      f.restore();
    }
    {
      const attempt = async (route: Route) => {
        const f = installFetch({ [evalUrl(blackFen, 3)]: route });
        const result = await lichess.getLichessEval(blackFen, 3);
        f.restore();
        return result;
      };
      out.cloudEvalErrors = {
        errorBody: await attempt({
          status: 429,
          body: { error: "Too many requests" },
        }),
        network: await attempt({ throws: "TypeError" }),
        timeout: await attempt({ throws: "TimeoutError" }),
      };
    }
    setFlag(lichess.LICHESS_CLOUD_EVAL_KEY, null);
    out.consoleErrors = [...logged];

    // usePlayersData
    interface Case {
      name: string;
      headers: Record<string, string>;
      optIn: boolean;
      gameId: string | null;
      saved?: unknown;
    }
    const cases: Case[] = [
      { name: "no headers", headers: {}, optIn: false, gameId: null },
      {
        name: "names and ratings",
        headers: {
          White: "Casey_Rook",
          Black: "Lila_Fianchetto",
          WhiteElo: "1500",
          BlackElo: "x",
        },
        optIn: false,
        gameId: null,
      },
      {
        name: "question marks",
        headers: { White: "?", Black: "?", WhiteElo: "0" },
        optIn: false,
        gameId: null,
      },
      {
        name: "chess.com, avatars off",
        headers: {
          White: "Casey_Rook",
          Black: "Lila_Fianchetto",
          Site: "Chess.com",
        },
        optIn: false,
        gameId: null,
      },
      {
        name: "chess.com, avatars on",
        headers: {
          White: "Casey_Rook",
          Black: "Lila_Fianchetto",
          Site: "https://www.chess.com/game/live/1",
        },
        optIn: true,
        gameId: null,
      },
      {
        name: "lichess, avatars on",
        headers: {
          White: "Casey_Rook",
          Black: "Lila_Fianchetto",
          Site: "https://lichess.org/abc",
        },
        optIn: true,
        gameId: null,
      },
      {
        name: "chess.com, default names, avatars on",
        headers: { Site: "Chess.com" },
        optIn: true,
        gameId: null,
      },
      {
        name: "saved game from the URL",
        headers: {
          White: "Header_White",
          Black: "Header_Black",
          BlackElo: "1333",
        },
        optIn: true,
        gameId: "1",
        saved: {
          id: 1,
          white: { name: "Stored_White", rating: 1710 },
          black: { name: " ? " },
          site: "Chess.com",
        },
      },
    ];
    const players: Record<string, unknown> = {};
    for (const c of cases) {
      setFlag(chesscom.CHESS_COM_AVATARS_KEY, c.optIn ? "true" : null);
      stored.game = c.saved;
      const f = installFetch({
        "https://api.chess.com/pub/player/casey_rook": { body: avatar },
      });
      const game = new Chess();
      for (const [k, v] of Object.entries(c.headers)) game.setHeader(k, v);
      const { atom } = await import("jotai");
      const gameAtom = atom(game);
      const store = createStore();
      const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });
      const wrapper = (children: ReactNode) =>
        createElement(
          Provider,
          { store },
          createElement(QueryClientProvider, { client }, children)
        );
      const handle = await renderHook(() => usePlayersData(gameAtom), wrapper);
      await flush(20);
      await flush(20);
      players[c.name] = {
        avatarsOptIn: c.optIn,
        calls: f.urls(),
        gameId: c.gameId,
        headers: c.headers,
        result: handle.current,
      };
      await handle.unmount();
      client.clear();
      f.restore();
    }
    stored.game = undefined;
    out.playersData = players;
  } finally {
    console.error = realError;
    Date.prototype.toLocaleDateString = dateText;
    vi.useRealTimers();
    dom.restore();
  }
  return out;
};
