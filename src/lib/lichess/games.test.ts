import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchLichessGame, getLichessUserRecentGames } from "./games";

type Answer = { status?: number; body?: unknown; text?: string; fail?: Error };
let answers: Record<string, Answer>;
let calls: { url: string; init: unknown }[];

const ndjson = (games: unknown[]) =>
  games.map((g) => JSON.stringify(g)).join("\n") + "\n";

const listUrl = (name: string) =>
  `https://lichess.org/api/games/user/${name}?until=1797415200000&max=50&pgnInJson=true&sort=dateDesc&clocks=true`;

const game = (extra: Record<string, unknown> = {}) => ({
  id: "abc12345",
  createdAt: 1_796_900_400_000,
  lastMoveAt: 1_796_900_880_000,
  status: "mate",
  winner: "white",
  moves: "e4 e5 Nf3",
  pgn: "1. e4 e5 2. Nf3",
  clock: { initial: 300, increment: 3 },
  players: {
    white: { user: { name: "Casey_Rook", title: "FM" }, rating: 1500 },
    black: { user: { name: "Lila" }, rating: 1480 },
  },
  ...extra,
});

beforeEach(() => {
  answers = {};
  calls = [];
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-16T10:00:00Z"));
  vi.stubGlobal("fetch", async (url: string, init?: unknown) => {
    calls.push({ url, init });
    const a = answers[url] ?? { status: 404, body: {} };
    if (a.fail) throw a.fail;
    const text = a.text ?? JSON.stringify(a.body ?? {});
    return {
      status: a.status ?? 200,
      text: async () => text,
      json: async () => JSON.parse(text),
    };
  });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("getLichessUserRecentGames", () => {
  it("sends the exact URL and init", async () => {
    answers[listUrl("casey_rook")] = { text: ndjson([game()]) };
    const controller = new AbortController();
    await getLichessUserRecentGames("casey_rook", controller.signal);
    expect(calls).toEqual([
      {
        url: listUrl("casey_rook"),
        init: {
          method: "GET",
          headers: { accept: "application/x-ndjson" },
          signal: controller.signal,
        },
      },
    ]);
  });

  it("normalises the name (trimmed, lowercase, encoded) and uses the current time", async () => {
    vi.setSystemTime(new Date(1_000_000));
    await getLichessUserRecentGames("  Casey_Rook ").catch(() => undefined);
    await getLichessUserRecentGames("A b").catch(() => undefined);
    expect(calls[0].url).toBe(
      "https://lichess.org/api/games/user/casey_rook?until=1000000&max=50&pgnInJson=true&sort=dateDesc&clocks=true"
    );
    expect(calls[1].url).toBe(
      "https://lichess.org/api/games/user/a%20b?until=1000000&max=50&pgnInJson=true&sort=dateDesc&clocks=true"
    );
  });

  it("rejects with the fixed message from status 400 up", async () => {
    answers[listUrl("x")] = { status: 400, text: "" };
    await expect(getLichessUserRecentGames("x")).rejects.toThrow(
      "Error fetching games from Lichess"
    );
  });

  it("rejects on a line that is not JSON and drops empty lines", async () => {
    answers[listUrl("x")] = { text: `${JSON.stringify(game())}\n\n{oops\n` };
    await expect(getLichessUserRecentGames("x")).rejects.toThrow(SyntaxError);
    answers[listUrl("y")] = { text: `\n${JSON.stringify(game())}\n\n` };
    expect(await getLichessUserRecentGames("y")).toHaveLength(1);
  });

  it("keeps the received order", async () => {
    answers[listUrl("x")] = {
      text: ndjson([game({ id: "b" }), game({ id: "a" }), game({ id: "c" })]),
    };
    const games = await getLichessUserRecentGames("x");
    expect(games.map((g) => g.id)).toEqual(["b", "a", "c"]);
  });

  it("maps a game", async () => {
    answers[listUrl("x")] = { text: ndjson([game()]) };
    const [g] = await getLichessUserRecentGames("x");
    expect(g).toEqual({
      id: "abc12345",
      pgn: "1. e4 e5 2. Nf3",
      white: { name: "Casey_Rook", rating: 1500, title: "FM" },
      black: { name: "Lila", rating: 1480 },
      result: "1-0",
      timeControl: "5+3",
      date: new Date(1_796_900_400_000).toLocaleDateString(),
      movesNb: 3,
      url: "https://lichess.org/abc12345",
    });
  });

  it.each([
    [{ status: "draw", winner: undefined }, "1/2-1/2"],
    [{ status: "draw", winner: "white" }, "1/2-1/2"],
    [{ winner: "black" }, "0-1"],
    [{ status: "stalemate", winner: undefined }, "*"],
  ])("result of %o is %s", async (extra, expected) => {
    answers[listUrl("x")] = { text: ndjson([game(extra)]) };
    expect((await getLichessUserRecentGames("x"))[0].result).toBe(expected);
  });

  it("names anonymous players and keeps a missing rating missing", async () => {
    answers[listUrl("x")] = {
      text: ndjson([game({ players: { white: {}, black: { rating: 1000 } } })]),
    };
    const [g] = await getLichessUserRecentGames("x");
    expect(g.white).toEqual({ name: "White" });
    expect(g.black).toEqual({ name: "Black", rating: 1000 });
  });

  it("handles missing clock, the date fallback and plies", async () => {
    answers[listUrl("x")] = {
      text: ndjson([
        game({ clock: undefined, createdAt: 0, moves: "" }),
        game({ moves: undefined, clock: { initial: 90 } }),
      ]),
    };
    const [a, b] = await getLichessUserRecentGames("x");
    expect(a.timeControl).toBe("0+0");
    expect(a.date).toBe(new Date(1_796_900_880_000).toLocaleDateString());
    expect(a.movesNb).toBe(1);
    expect(b.movesNb).toBe(0);
    expect(b.timeControl).toBe("1+0");
  });

  it("uses an empty PGN when there is none", async () => {
    answers[listUrl("x")] = { text: ndjson([game({ pgn: undefined })]) };
    expect((await getLichessUserRecentGames("x"))[0].pgn).toBe("");
  });
});

describe("fetchLichessGame", () => {
  const url = (id: string) =>
    `https://lichess.org/game/export/${id}?pgnInJson=true&clocks=true`;

  it("returns the PGN with the observed request shape", async () => {
    answers[url("g1")] = { body: { pgn: "1. e4" } };
    expect(await fetchLichessGame("g1")).toBe("1. e4");
    expect(calls[0]).toEqual({
      url: url("g1"),
      init: {
        method: "GET",
        headers: { accept: "application/x-ndjson" },
        signal: undefined,
      },
    });
  });

  it("passes the caller's signal", async () => {
    answers[url("g1")] = { body: { pgn: "x" } };
    const controller = new AbortController();
    await fetchLichessGame("g1", controller.signal);
    expect((calls[0].init as { signal: unknown }).signal).toBe(
      controller.signal
    );
  });

  it("never rejects: bad status", async () => {
    expect(await fetchLichessGame("missing")).toEqual({
      error: "Error fetching game missing from Lichess",
    });
    expect(console.error).toHaveBeenCalledTimes(1);
    expect(vi.mocked(console.error).mock.calls[0][0]).toBeInstanceOf(Error);
  });

  it("never rejects: network failure and non-JSON body", async () => {
    answers[url("a")] = { fail: new TypeError("offline") };
    expect(await fetchLichessGame("a")).toEqual({ error: "offline" });
    answers[url("b")] = { text: "<html>" };
    const result = await fetchLichessGame("b");
    expect(result).toHaveProperty("error");
    expect(console.error).toHaveBeenCalledTimes(2);
  });

  it("says Unknown error for a thrown non-Error", async () => {
    vi.stubGlobal("fetch", async () => {
      throw "boom";
    });
    expect(await fetchLichessGame("a")).toEqual({ error: "Unknown error" });
  });
});
