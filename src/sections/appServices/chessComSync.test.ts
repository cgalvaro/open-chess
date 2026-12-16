import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChessComSavedGame, ChessComStore } from "@/lib/chesscom";
import {
  archiveUrl,
  fakeFetch,
  OWNER,
  standardRoutes,
} from "@/lib/chesscom/fixtures";
import {
  cancelChessComImport,
  getChessComStatus,
  importFullChessComHistory,
  refreshChessComStatus,
} from "./chessComSync";

let local: Record<string, string>;

const memoryStore = (): ChessComStore & { added: ChessComSavedGame[] } => {
  const added: ChessComSavedGame[] = [];
  return {
    added,
    listKnown: async () => [...added],
    addGames: async (games) => {
      added.push(...games);
      return games.length;
    },
  };
};

beforeEach(() => {
  local = { "chesscom-username": JSON.stringify(OWNER) };
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => local[k] ?? null,
    setItem: (k: string, v: string) => {
      local[k] = v;
    },
  });
  vi.stubGlobal("navigator", { onLine: true });
  refreshChessComStatus();
});
afterEach(() => vi.unstubAllGlobals());

const noSleep = async () => {};

describe("importFullChessComHistory", () => {
  it("reads every month without a date window and reports the counts", async () => {
    const { fetch, calls } = fakeFetch(standardRoutes());
    const store = memoryStore();
    const status = await importFullChessComHistory({
      fetch,
      sleep: noSleep,
      store,
    });
    expect(status.phase).toBe("ok");
    expect(status.lastAdded).toBe(4);
    expect(status.message).toBe("Added 4 games, 0 already saved.");
    expect(calls[1]).toBe(archiveUrl(OWNER, 2026, 12));
    expect(store.added).toHaveLength(4);

    // Running again finds everything saved.
    const again = await importFullChessComHistory({
      fetch: fakeFetch(standardRoutes()).fetch,
      sleep: noSleep,
      store,
    });
    expect(again.message).toBe("Added 0 games, 4 already saved.");
  });

  it("explains a missing player in plain words", async () => {
    const { fetch } = fakeFetch({});
    const status = await importFullChessComHistory({
      fetch,
      sleep: noSleep,
      store: memoryStore(),
    });
    expect(status.phase).toBe("error");
    expect(status.errorCode).toBe("not-found");
    expect(status.message).toMatch(/no player/);
  });

  it("is cancel-safe: nothing is added and the status recovers", async () => {
    const routes = fakeFetch(standardRoutes());
    const store = memoryStore();
    const slow = (async (...args: Parameters<typeof fetch>) => {
      cancelChessComImport();
      const init = args[1] as { signal?: AbortSignal } | undefined;
      if (init?.signal?.aborted) throw new DOMException("x", "AbortError");
      return routes.fetch(...args);
    }) as typeof fetch;
    const p = importFullChessComHistory({ fetch: slow, sleep: noSleep, store });
    const status = await p;
    expect(status.phase).toBe("idle");
    expect(status.message).toBe("Import cancelled. Nothing was added.");
    expect(store.added).toHaveLength(0);
    expect(getChessComStatus().phase).toBe("idle");
  });

  it("shares the run slot: a second call joins the first", async () => {
    const a = importFullChessComHistory({
      fetch: fakeFetch(standardRoutes()).fetch,
      sleep: noSleep,
      store: memoryStore(),
    });
    const b = importFullChessComHistory();
    expect(await b).toBe(await a);
  });

  it("does nothing offline", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    const fetchSpy = vi.fn();
    const status = await importFullChessComHistory({
      fetch: fetchSpy as unknown as typeof fetch,
      store: memoryStore(),
    });
    expect(status.phase).toBe("offline");
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
