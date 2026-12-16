import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formatTimeControl } from "./mapGame";
import {
  getChessComUserAvatar,
  getChessComUserRecentGames,
  isChessComAvatarFetchEnabled,
} from "./games";

type Answer = { status?: number; body?: unknown; fail?: Error };
let answers: Record<string, Answer>;
let calls: { url: string; init: unknown[] }[];
let store: Record<string, string>;

const pgn = (result = "1-0") =>
  `[Result "${result}"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 ${result}`;

const raw = (n: number, extra: Record<string, unknown> = {}) => ({
  uuid: `00000000-aaaa-4bbb-8ccc-${String(n).padStart(12, "0")}`,
  url: `https://www.chess.com/game/live/${n}`,
  pgn: pgn(),
  end_time: 1_700_000_000 + n,
  time_control: "600",
  white: { username: "casey_rook", rating: 900 },
  black: { username: "other", rating: 950 },
  ...extra,
});

const month = (y: number, m: number) =>
  `https://api.chess.com/pub/player/casey_rook/games/${y}/${String(m).padStart(2, "0")}`;

beforeEach(() => {
  answers = {};
  calls = [];
  store = {};
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-16T10:00:00Z"));
  vi.stubGlobal("window", {
    localStorage: { getItem: (k: string) => store[k] ?? null },
  });
  vi.stubGlobal("fetch", async (...args: unknown[]) => {
    const [url, ...init] = args as [string, ...unknown[]];
    calls.push({ url, init });
    const a = answers[url] ?? { status: 404, body: {} };
    if (a.fail) throw a.fail;
    return {
      status: a.status ?? 200,
      json: async () => {
        if (a.body === "not json") throw new SyntaxError("bad json");
        return a.body;
      },
    };
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("recent games requests", () => {
  it("asks for the current UTC month then the previous one", async () => {
    answers[month(2026, 12)] = { body: { games: [raw(1)] } };
    answers[month(2026, 11)] = { body: { games: [raw(2)] } };
    const controller = new AbortController();
    const games = await getChessComUserRecentGames(
      "casey_rook",
      controller.signal
    );
    expect(calls.map((c) => c.url)).toEqual([month(2026, 12), month(2026, 11)]);
    expect(calls[0].init).toEqual([
      { method: "GET", signal: controller.signal },
    ]);
    expect(calls[1].init).toEqual([]);
    expect(games.map((g) => g.id)).toHaveLength(2);
  });

  it("sends no signal key value when the caller gives none", async () => {
    answers[month(2026, 12)] = { body: { games: [] } };
    await getChessComUserRecentGames("casey_rook");
    expect((calls[0].init[0] as { signal?: unknown }).signal).toBeUndefined();
    expect((calls[0].init[0] as { headers?: unknown }).headers).toBeUndefined();
  });

  it("goes from January to December of the previous year", async () => {
    vi.setSystemTime(new Date("2027-01-01T00:30:00Z"));
    answers[month(2027, 1)] = { body: { games: [] } };
    await getChessComUserRecentGames("casey_rook");
    expect(calls.map((c) => c.url)).toEqual([month(2027, 1), month(2026, 12)]);
  });

  it("uses UTC at midnight, not local time", async () => {
    vi.setSystemTime(new Date("2026-12-31T23:59:59Z"));
    answers[month(2026, 12)] = { body: { games: [] } };
    await getChessComUserRecentGames("casey_rook");
    expect(calls[0].url).toBe(month(2026, 12));
  });

  it("uses the username exactly as given", async () => {
    const odd = "https://api.chess.com/pub/player/ Odd Name/games/2026/12";
    answers[odd] = { body: { games: [] } };
    await getChessComUserRecentGames(" Odd Name");
    expect(calls[0].url).toBe(odd);
  });

  it("skips the second request at exactly 50 games, before filtering", async () => {
    const fifty = Array.from({ length: 50 }, (_, i) => raw(i + 1));
    answers[month(2026, 12)] = { body: { games: fifty } };
    const games = await getChessComUserRecentGames("casey_rook");
    expect(calls).toHaveLength(1);
    expect(games).toHaveLength(50);
  });

  it("counts games without a PGN toward the 50", async () => {
    const mixed = Array.from({ length: 50 }, (_, i) =>
      raw(i + 1, i === 0 ? { pgn: "" } : {})
    );
    answers[month(2026, 12)] = { body: { games: mixed } };
    const games = await getChessComUserRecentGames("casey_rook");
    expect(calls).toHaveLength(1);
    expect(games).toHaveLength(49);
  });

  it("cuts to the newest 50 entries", async () => {
    answers[month(2026, 12)] = {
      body: { games: Array.from({ length: 49 }, (_, i) => raw(i + 1)) },
    };
    answers[month(2026, 11)] = {
      body: { games: Array.from({ length: 10 }, (_, i) => raw(i + 100)) },
    };
    const games = await getChessComUserRecentGames("casey_rook");
    expect(games).toHaveLength(50);
    expect(games[0].url).toBe("https://www.chess.com/game/live/109");
  });
});

describe("recent games answers", () => {
  it("rejects with the fixed message on a client or server error", async () => {
    answers[month(2026, 12)] = { status: 500, body: { message: "oops" } };
    await expect(getChessComUserRecentGames("casey_rook")).rejects.toThrow(
      "Error fetching games from Chess.com"
    );
    expect(calls).toHaveLength(1);
  });

  it("treats the future-month answer as an empty month", async () => {
    answers[month(2026, 12)] = {
      status: 404,
      body: { code: 0, message: "Date cannot be set in the future" },
    };
    answers[month(2026, 11)] = { body: { games: [raw(3)] } };
    const games = await getChessComUserRecentGames("casey_rook");
    expect(calls).toHaveLength(2);
    expect(games).toHaveLength(1);
  });

  it("lets a body that is not JSON reject", async () => {
    answers[month(2026, 12)] = { body: "not json" };
    await expect(getChessComUserRecentGames("casey_rook")).rejects.toThrow(
      "bad json"
    );
  });

  it("treats a missing games list as no games", async () => {
    answers[month(2026, 12)] = { body: {} };
    answers[month(2026, 11)] = { status: 404, body: { message: "x" } };
    expect(await getChessComUserRecentGames("casey_rook")).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  it("lets network errors and aborts reject", async () => {
    answers[month(2026, 12)] = { fail: new TypeError("offline") };
    await expect(getChessComUserRecentGames("casey_rook")).rejects.toThrow(
      "offline"
    );
    answers[month(2026, 12)] = { body: { games: [] } };
    answers[month(2026, 11)] = { fail: new Error("late") };
    await expect(getChessComUserRecentGames("casey_rook")).rejects.toThrow(
      "late"
    );
  });
});

describe("list entries", () => {
  const first = async (game: Record<string, unknown>) => {
    answers[month(2026, 12)] = { body: { games: [game] } };
    return (await getChessComUserRecentGames("casey_rook"))[0];
  };

  it("drops games without PGN or end time, keeps variants without saved", async () => {
    answers[month(2026, 12)] = {
      body: {
        games: [
          raw(1, { pgn: undefined }),
          raw(2, { end_time: 0 }),
          raw(3, { rules: "chess960" }),
        ],
      },
    };
    const games = await getChessComUserRecentGames("casey_rook");
    expect(games).toHaveLength(1);
    expect(games[0].saved).toBeUndefined();
    expect("saved" in games[0]).toBe(false);
  });

  it("sorts newest first", async () => {
    answers[month(2026, 12)] = { body: { games: [raw(1), raw(3), raw(2)] } };
    const games = await getChessComUserRecentGames("casey_rook");
    expect(games.map((g) => g.url?.split("/").pop())).toEqual(["3", "2", "1"]);
  });

  it("builds the id, players, result, moves and url", async () => {
    const g = await first(
      raw(5, { white: { username: "", rating: 0, title: "GM" }, black: {} })
    );
    expect(g.id).toBe("00000000-aaaa-4bbb-8ccc-000000000005");
    expect(g.white).toEqual({ name: "White", rating: 0, title: "GM" });
    expect(g.black).toEqual({ name: "Black", rating: 0 });
    expect(g.result).toBe("1-0");
    expect(g.movesNb).toBe(6);
    expect(g.url).toBe("https://www.chess.com/game/live/5");
    expect(g.pgn).toBe(pgn());
  });

  it("falls back from uuid to the url segment to the id field", async () => {
    expect((await first(raw(5, { uuid: "" }))).id).toBe("5");
    expect(
      (await first(raw(5, { uuid: undefined, url: undefined, id: "x9" }))).id
    ).toBe("x9");
  });

  it("has no result without a tag and no movesNb without move numbers", async () => {
    const g = await first(raw(5, { pgn: "e4 e5" }));
    expect(g.result).toBeUndefined();
    expect(g.movesNb).toBeUndefined();
  });

  it("does not count black continuation numbers", async () => {
    const g = await first(raw(5, { pgn: "1. e4 1... e5 12. Nf3" }));
    expect(g.movesNb).toBe(4);
  });

  it("writes the date with the argument-less locale call", async () => {
    const spy = vi
      .spyOn(Date.prototype, "toLocaleDateString")
      .mockReturnValue("D");
    const g = await first(raw(5));
    expect(g.date).toBe("D");
    expect(spy).toHaveBeenCalledWith();
  });
});

describe("time control text", () => {
  const text = async (tc: string | undefined) => {
    answers[month(2026, 12)] = {
      body: { games: [raw(1, { time_control: tc })] },
    };
    return (await getChessComUserRecentGames("casey_rook"))[0].timeControl;
  };

  it.each([
    [undefined, undefined],
    ["", undefined],
    ["+2", undefined],
    ["30+1", "30s+1"],
    ["45", "45s"],
    ["600", "10m"],
    ["180+2", "3m+2"],
    ["65", "1m05s"],
    ["3600", "1h"],
    ["5400", "1h30m"],
    ["3660+5", "1h01m+5"],
  ])("%s gives %s", async (input, expected) => {
    expect(await text(input)).toBe(expected);
  });

  it("shows daily games like the saved record, not NaNh", async () => {
    expect(await text("1/172800")).toBe("2d");
    expect(formatTimeControl("1/172800")).toBe("2d");
  });
});

describe("avatar", () => {
  const url = "https://api.chess.com/pub/player/casey_rook";

  it("does nothing while the setting is off", async () => {
    for (const value of [undefined, "false", "yes", '"true"']) {
      store = value === undefined ? {} : { fetchChessComAvatars: value };
      expect(isChessComAvatarFetchEnabled()).toBe(false);
      expect(await getChessComUserAvatar("Casey_Rook")).toBeNull();
    }
    expect(calls).toHaveLength(0);
  });

  it("counts a storage that throws as off", async () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => {
          throw new Error("blocked");
        },
      },
    });
    expect(isChessComAvatarFetchEnabled()).toBe(false);
    expect(await getChessComUserAvatar("x")).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it("counts a missing window as off", () => {
    vi.stubGlobal("window", undefined);
    expect(isChessComAvatarFetchEnabled()).toBe(false);
  });

  it("requests the trimmed, lowercased, encoded name with no init", async () => {
    store = { fetchChessComAvatars: "true" };
    answers[url] = { body: { avatar: "https://img/a.png" } };
    expect(await getChessComUserAvatar("  Casey_Rook ")).toBe(
      "https://img/a.png"
    );
    expect(calls).toEqual([{ url, init: [] }]);
    await getChessComUserAvatar("we ird/name");
    expect(calls[1].url).toBe(
      "https://api.chess.com/pub/player/we%20ird%2Fname"
    );
  });

  it("gives null for a body without a string avatar, ignoring status", async () => {
    store = { fetchChessComAvatars: "true" };
    answers[url] = { status: 404, body: { code: 0 } };
    expect(await getChessComUserAvatar("casey_rook")).toBeNull();
    answers[url] = { body: { avatar: 3 } };
    expect(await getChessComUserAvatar("casey_rook")).toBeNull();
  });

  it("rejects on network errors and bodies that are not JSON", async () => {
    store = { fetchChessComAvatars: "true" };
    answers[url] = { fail: new TypeError("offline") };
    await expect(getChessComUserAvatar("casey_rook")).rejects.toThrow(
      "offline"
    );
    answers[url] = { body: "not json" };
    await expect(getChessComUserAvatar("casey_rook")).rejects.toThrow(
      "bad json"
    );
  });
});
