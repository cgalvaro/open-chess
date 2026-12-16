import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetStorageForTests } from "@/lib/storage/testing";
import {
  addGame,
  deleteGame,
  getGameByUid,
  listGames,
} from "@/lib/storage/games";
import {
  ChessComError,
  ChessComSavedGame,
  ChessComStore,
  fetchArchiveUrls,
  getChessComAccountSummary,
  importChessComGames,
  mapChessComGame,
  syncChessComGames,
} from "./index";
import { formatTimeControl } from "./mapGame";
import {
  archiveUrl,
  blitzLoss,
  dailyDraw,
  fakeFetch,
  noPgnGame,
  OWNER,
  rapidWin,
  standardRoutes,
  T0,
  uuids,
  variantGame,
} from "./fixtures";

beforeEach(resetStorageForTests);
afterEach(resetStorageForTests);

const noSleep = async () => {};
const base = { username: OWNER, sleep: noSleep };

describe("mapChessComGame", () => {
  it("maps a win as white with a deterministic uid", () => {
    const g = mapChessComGame(rapidWin, OWNER) as ChessComSavedGame;
    expect(g.uid).toBe(`chesscom-${uuids.A}`);
    expect(g.ownerColor).toBe("white");
    expect(g.ownerResult).toBe("win");
    expect(g.result).toBe("1-0");
    expect(g.ownerRating).toBe(910);
    expect(g.opponentRating).toBe(940);
    expect(g.timeClass).toBe("rapid");
    expect(g.timeControl).toBe("10m");
    expect(g.url).toBe(rapidWin.url);
    expect(g.updatedAt).toBe(new Date(T0 * 1000).toISOString());
    expect(g.date).toBe("2026.12.10");
    expect(g.eco).toBe("C20");
    expect(g.source).toBe("chesscom");
    expect(g.accuracies).toBeUndefined();
    expect(mapChessComGame(rapidWin, OWNER)).toEqual(g);
  });

  it("maps a loss as black with accuracies", () => {
    const g = mapChessComGame(blitzLoss, OWNER) as ChessComSavedGame;
    expect(g.ownerColor).toBe("black");
    expect(g.ownerResult).toBe("loss");
    expect(g.result).toBe("1-0");
    expect(g.accuracies).toEqual({ white: 88.5, black: 71.2 });
    expect(g.ownerAccuracy).toBe(71.2);
    expect(g.white.title).toBe("NM");
    expect(g.timeControl).toBe("3m+2");
    expect(g.rated).toBe(true);
  });

  it("maps a daily draw and matches the owner name case-insensitively", () => {
    const g = mapChessComGame(dailyDraw, OWNER) as ChessComSavedGame;
    expect(g.uid).toBe(`chesscom-${uuids.C}`);
    expect(g.ownerColor).toBe("black");
    expect(g.ownerResult).toBe("draw");
    expect(g.result).toBe("1/2-1/2");
    expect(g.timeClass).toBe("daily");
    expect(g.timeControl).toBe("2d");
  });

  it("falls back to the game id when the uuid is missing", () => {
    const g = mapChessComGame({ ...rapidWin, uuid: undefined }, OWNER);
    expect(g?.uid).toBe("chesscom-live-900000000001");
  });

  it("skips variants and games without a PGN", () => {
    expect(mapChessComGame(variantGame, OWNER)).toBeNull();
    expect(mapChessComGame(noPgnGame, OWNER)).toBeNull();
  });

  it("formats time controls", () => {
    expect(formatTimeControl("60")).toBe("1m");
    expect(formatTimeControl("30")).toBe("30s");
    expect(formatTimeControl("900+10")).toBe("15m+10");
    expect(formatTimeControl("1/86400")).toBe("1d");
    expect(formatTimeControl("-")).toBeUndefined();
  });
});

describe("client", () => {
  it("rejects bad usernames before any request", async () => {
    const { fetch, calls } = fakeFetch({});
    await expect(
      fetchArchiveUrls("../etc", { fetch, sleep: noSleep })
    ).rejects.toMatchObject({ code: "invalid-username" });
    expect(calls).toHaveLength(0);
  });

  it("reports an unknown user as not-found", async () => {
    const { fetch } = fakeFetch({});
    await expect(
      syncChessComGames({ ...base, fetch, store: memoryStore([]) })
    ).rejects.toMatchObject({ code: "not-found", status: 404 });
  });

  it("backs off on 429 and then succeeds", async () => {
    const url = "https://api.chess.com/pub/player/casey_rook/games/archives";
    const { fetch, calls } = fakeFetch({
      [url]: [
        { status: 429, headers: { "retry-after": "2" } },
        { status: 429 },
        { body: { archives: [] } },
      ],
    });
    const sleep = vi.fn(async () => {});
    const urls = await fetchArchiveUrls(OWNER, { fetch, sleep });
    expect(urls).toEqual([]);
    expect(calls).toHaveLength(3);
    expect(sleep).toHaveBeenNthCalledWith(1, 2000);
    expect(sleep).toHaveBeenNthCalledWith(2, 2000);
  });

  it("gives up with rate-limited after the retries", async () => {
    const url = "https://api.chess.com/pub/player/casey_rook/games/archives";
    const { fetch, calls } = fakeFetch({ [url]: { status: 429 } });
    await expect(
      fetchArchiveUrls(OWNER, { fetch, sleep: noSleep, maxRetries: 2 })
    ).rejects.toMatchObject({ code: "rate-limited" });
    expect(calls).toHaveLength(3);
  });

  it("maps other failures to http, network and invalid-response", async () => {
    const url = "https://api.chess.com/pub/player/casey_rook/games/archives";
    await expect(
      fetchArchiveUrls(OWNER, {
        fetch: fakeFetch({ [url]: { status: 403 } }).fetch,
        sleep: noSleep,
      })
    ).rejects.toMatchObject({ code: "http", status: 403 });
    await expect(
      fetchArchiveUrls(OWNER, {
        fetch: (async () => {
          throw new TypeError("offline");
        }) as typeof fetch,
        sleep: noSleep,
      })
    ).rejects.toMatchObject({ code: "network" });
    await expect(
      fetchArchiveUrls(OWNER, {
        fetch: fakeFetch({ [url]: { body: { nope: 1 } } }).fetch,
        sleep: noSleep,
      })
    ).rejects.toBeInstanceOf(ChessComError);
  });
});

const memoryStore = (
  known: Awaited<ReturnType<ChessComStore["listKnown"]>>
): ChessComStore & { added: ChessComSavedGame[] } => {
  const added: ChessComSavedGame[] = [];
  return {
    added,
    listKnown: async () => [...known, ...added],
    addGames: async (games) => {
      added.push(...games);
      return games.length;
    },
  };
};

describe("syncChessComGames", () => {
  it("adds standard chess games only, newest months first, one request at a time", async () => {
    const { fetch, calls } = fakeFetch(standardRoutes());
    const store = memoryStore([]);
    const res = await syncChessComGames({ ...base, fetch, store });
    expect(res.added).toBe(4);
    expect(res.skippedVariant).toBe(1);
    expect(res.fetched).toBe(4);
    expect(res.monthsFetched).toBe(3);
    expect(calls[1]).toBe(archiveUrl(OWNER, 2026, 12));
    expect(store.added.map((g) => g.endTime)).toEqual(
      [...store.added.map((g) => g.endTime)].sort().reverse()
    );
  });

  it("stops reading months once it has enough games", async () => {
    const { fetch, calls } = fakeFetch(standardRoutes());
    const res = await syncChessComGames({
      ...base,
      fetch,
      store: memoryStore([]),
      limit: 2,
    });
    expect(res.added).toBe(2);
    expect(res.monthsFetched).toBe(1);
    expect(calls).toHaveLength(2);
  });

  it("honours sinceDays", async () => {
    const { fetch } = fakeFetch(standardRoutes());
    const res = await syncChessComGames({
      ...base,
      fetch,
      store: memoryStore([]),
      sinceDays: 7,
      now: () => (T0 + 3 * 86_400) * 1000,
    });
    expect(res.added).toBe(3);
    expect(res.monthsFetched).toBe(2);
  });

  it("is idempotent against the real games store", async () => {
    const { fetch } = fakeFetch(standardRoutes());
    const first = await syncChessComGames({ ...base, fetch });
    expect(first.added).toBe(4);
    expect(await listGames()).toHaveLength(4);
    const second = await syncChessComGames({ ...base, fetch });
    expect(second.added).toBe(0);
    expect(second.skippedExisting).toBe(4);
    expect(await listGames()).toHaveLength(4);
  });

  it("never revives a deleted game", async () => {
    const { fetch } = fakeFetch(standardRoutes());
    await syncChessComGames({ ...base, fetch });
    const stored = await getGameByUid(`chesscom-${uuids.A}`);
    await deleteGame(stored!.id);
    const again = await syncChessComGames({ ...base, fetch });
    expect(again.added).toBe(0);
    expect(again.skippedDeleted).toBe(1);
    expect(await getGameByUid(`chesscom-${uuids.A}`)).toBeUndefined();
    const live = await listGames();
    expect(live).toHaveLength(3);
  });

  it("does not duplicate a game saved earlier by the manual dialog", async () => {
    // The manual dialog saves with a random uid, the PGN and a Link header.
    await addGame({
      pgn: rapidWin.pgn as string,
      white: { name: OWNER },
      black: { name: "Pawn_Storm_77" },
    });
    const { fetch } = fakeFetch(standardRoutes());
    const res = await syncChessComGames({ ...base, fetch });
    expect(res.skippedExisting).toBe(1);
    expect(res.added).toBe(3);
  });

  it.each([
    ["a uuid", (pgn: string) => pgn],
    [
      "a numeric game id",
      (pgn: string) =>
        pgn.replace(/\[Link "[^"]*"\]/, `[Link "${rapidWin.url}"]`),
    ],
  ])(
    "keeps a pasted PGN game deleted when its Link has %s",
    async (_, edit) => {
      // A pasted PGN gets a random uid; only its Link header ties it to chess.com.
      const id = await addGame({
        pgn: edit(rapidWin.pgn as string),
        white: { name: OWNER },
        black: { name: "Pawn_Storm_77" },
      });
      await deleteGame(id);
      const [tombstone] = await listGames({ includeDeleted: true });
      expect(tombstone.pgn).toBe("");
      expect((tombstone as { url?: string }).url).toMatch(
        /chess\.com\/game\/live\//
      );
      const { fetch } = fakeFetch(standardRoutes());
      const res = await syncChessComGames({ ...base, fetch });
      expect(res.skippedDeleted).toBe(1);
      expect(res.added).toBe(3);
      expect(await listGames()).toHaveLength(3);
    }
  );

  it("dedupes inside one batch", async () => {
    const g = mapChessComGame(rapidWin, OWNER) as ChessComSavedGame;
    const store = memoryStore([]);
    const res = await importChessComGames([g, { ...g }], store);
    expect(res.added).toBe(1);
    expect(res.skippedExisting).toBe(1);
  });
});

describe("getChessComAccountSummary", () => {
  const statsUrl = "https://api.chess.com/pub/player/casey_rook/stats";

  it("reads ratings per class and suggests a starting rating", async () => {
    const { fetch } = fakeFetch({
      [statsUrl]: {
        body: {
          chess_blitz: { last: { rating: 1120 }, best: { rating: 1200 } },
          chess_rapid: {
            last: { rating: 1043 },
            best: { rating: 1100 },
            record: { win: 5, loss: 3, draw: 1 },
          },
          chess_daily: { last: { rating: 0 } },
          tactics: {},
        },
      },
    });
    const s = await getChessComAccountSummary({ username: OWNER, fetch });
    expect(s.ratings).toEqual({ rapid: 1043, blitz: 1120 });
    expect(s.best.blitz).toBe(1200);
    expect(s.record.rapid).toEqual({ win: 5, loss: 3, draw: 1 });
    expect(s.suggestedPlayRating).toBe(1043);
    expect(s.suggestedFrom).toBe("rapid");
  });

  it("has no suggestion for an account without rated games", async () => {
    const { fetch } = fakeFetch({ [statsUrl]: { body: { tactics: {} } } });
    const s = await getChessComAccountSummary({ username: OWNER, fetch });
    expect(s.suggestedPlayRating).toBeUndefined();
    expect(s.ratings).toEqual({});
  });

  it("surfaces API errors", async () => {
    const { fetch } = fakeFetch({ [statsUrl]: { status: 404 } });
    await expect(
      getChessComAccountSummary({ username: OWNER, fetch })
    ).rejects.toMatchObject({ code: "not-found" });
  });
});

describe("getChessComAccountSummary tactics", () => {
  const url = "https://api.chess.com/pub/player/casey_rook/stats";
  it("reads the tactics peak and lowest", async () => {
    const { fetch } = fakeFetch({
      [url]: {
        body: {
          tactics: {
            highest: { rating: 1830, date: 1700000000 },
            lowest: { rating: 1010, date: 1600000000 },
          },
        },
      },
    });
    const s = await getChessComAccountSummary({ username: OWNER, fetch });
    expect(s.tactics).toEqual({ highest: 1830, lowest: 1010 });
  });
});
