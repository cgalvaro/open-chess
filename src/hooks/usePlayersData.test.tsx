// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";
import { act, type ReactElement, ReactNode } from "react";
import { Chess } from "chess.js";
import { Provider, atom, createStore } from "jotai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ game: undefined as unknown }));
vi.mock("./useGameDatabase", () => ({
  useGameDatabase: () => ({ gameFromUrl: db.game }),
}));

const avatar = vi.hoisted(() => ({
  calls: [] as string[],
  answer: (name: string): string | null => `https://img/${name}.png`,
}));
vi.mock("@/lib/chesscom", async () => {
  const { atomWithStorage } = await import("jotai/utils");
  return {
    fetchChessComAvatarsAtom: atomWithStorage("fetchChessComAvatars", false),
    getChessComUserAvatar: async (name: string) => {
      avatar.calls.push(name);
      return avatar.answer(name);
    },
  };
});

import { usePlayersData } from "./usePlayersData";

const setup = (headers: Record<string, string>, optIn = false) => {
  localStorage.clear();
  if (optIn) localStorage.setItem("fetchChessComAvatars", "true");
  const game = new Chess();
  for (const [k, v] of Object.entries(headers)) game.setHeader(k, v);
  const gameAtom = atom(game);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const store = createStore();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Provider store={store}>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </Provider>
  );
  return { gameAtom, wrapper, store, client };
};

beforeEach(() => {
  avatar.calls = [];
  avatar.answer = (name) => `https://img/${name}.png`;
  db.game = undefined;
});
afterEach(() => {
  db.game = undefined;
});

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const render = (headers: Record<string, string>, optIn = false) => {
  const s = setup(headers, optIn);
  const result = {
    current: undefined as unknown as ReturnType<typeof usePlayersData>,
  };
  const Probe = () => {
    result.current = usePlayersData(s.gameAtom);
    return null;
  };
  const root = createRoot(document.createElement("div"));
  act(() => {
    root.render(s.wrapper({ children: <Probe /> }) as ReactElement);
  });
  return { ...s, result };
};

const waitFor = async (check: () => void) => {
  for (let i = 0; ; i++) {
    try {
      await act(async () => {
        await new Promise((r) => setTimeout(r, 5));
      });
      check();
      return;
    } catch (e) {
      if (i > 40) throw e;
    }
  }
};

describe("names", () => {
  it("falls back to White and Black", () => {
    const { result } = render({});
    expect(result.current.white.name).toBe("White");
    expect(result.current.black.name).toBe("Black");
  });

  it("never shows a question mark", () => {
    const { result } = render({ White: "?", Black: "?" });
    expect(result.current.white.name).toBe("White");
    expect(result.current.black.name).toBe("Black");
  });

  it("uses headers, untrimmed", () => {
    const { result } = render({ White: "Casey", Black: " ? " });
    expect(result.current.white.name).toBe("Casey");
    expect(result.current.black.name).toBe(" ? ");
  });

  it("prefers the saved game unless it is just a question mark", () => {
    db.game = { white: { name: "Stored_White" }, black: { name: " ? " } };
    const { result } = render({ White: "Header_White", Black: "Header_Black" });
    expect(result.current.white.name).toBe("Stored_White");
    expect(result.current.black.name).toBe("Header_Black");
  });
});

describe("ratings", () => {
  it("reads the header, ignoring text and zero", () => {
    const a = render({ WhiteElo: "1500", BlackElo: "x" });
    expect(a.result.current.white.rating).toBe(1500);
    expect(a.result.current.black.rating).toBeUndefined();
    const b = render({ WhiteElo: "0", BlackElo: "0" });
    expect(b.result.current.white.rating).toBeUndefined();
    expect(b.result.current.black.rating).toBeUndefined();
  });

  it("prefers a non-zero saved rating and returns no title", () => {
    db.game = {
      white: { name: "S", rating: 1710 },
      black: { name: "T", rating: 0 },
    };
    const { result } = render({ WhiteElo: "1500", BlackElo: "1333" });
    expect(result.current.white.rating).toBe(1710);
    expect(result.current.black.rating).toBe(1333);
    expect(result.current.white).not.toHaveProperty("title");
  });
});

describe("avatars", () => {
  const chessCom = {
    White: "Casey_Rook",
    Black: "Lila",
    Site: "https://www.chess.com/game/live/1",
  };

  it("looks up both players of a chess.com game when opted in", async () => {
    const { result } = render(chessCom, true);
    await waitFor(() =>
      expect(result.current.white.avatarUrl).toBe("https://img/Casey_Rook.png")
    );
    expect(result.current.black.avatarUrl).toBe("https://img/Lila.png");
    expect(avatar.calls.sort()).toEqual(["Casey_Rook", "Lila"]);
  });

  it("makes no call with the setting off", async () => {
    const { result } = render(chessCom, false);
    await act(async () => {});
    expect(avatar.calls).toEqual([]);
    expect(result.current.white.avatarUrl).toBeUndefined();
  });

  it("makes no call for other sites, case aside", async () => {
    render({ ...chessCom, Site: "https://lichess.org/abc" }, true);
    await act(async () => {});
    expect(avatar.calls).toEqual([]);
    render({ ...chessCom, Site: "CHESS.COM" }, true);
    await waitFor(() => expect(avatar.calls.length).toBe(2));
  });

  it("uses the saved game's site, else the header, else unknown", async () => {
    db.game = { site: "Chess.com", white: { name: "A" }, black: { name: "B" } };
    render({ Site: "https://lichess.org/x" }, true);
    await waitFor(() => expect(avatar.calls.sort()).toEqual(["A", "B"]));
    avatar.calls = [];
    db.game = undefined;
    render({ White: "A", Black: "B" }, true);
    await act(async () => {});
    expect(avatar.calls).toEqual([]);
  });

  it("skips the fallback names and a real player called White", async () => {
    render({ Site: "Chess.com" }, true);
    render({ Site: "Chess.com", White: "White", Black: "Black" }, true);
    await act(async () => {});
    expect(avatar.calls).toEqual([]);
  });

  it("shows no avatar for null or errors", async () => {
    avatar.answer = () => null;
    const a = render(chessCom, true);
    await waitFor(() => expect(avatar.calls.length).toBe(2));
    expect(a.result.current.white.avatarUrl).toBeUndefined();
  });

  it("caches per displayed name for an hour, keeps for a day", async () => {
    const { client } = render(chessCom, true);
    await waitFor(() => expect(avatar.calls.length).toBe(2));
    const query = client
      .getQueryCache()
      .find({ queryKey: ["CCAvatar", "Casey_Rook"] });
    expect(query).toBeDefined();
    const options = query!.options as { staleTime?: number; gcTime?: number };
    expect(options.staleTime).toBe(3_600_000);
    expect(options.gcTime).toBe(86_400_000);
  });
});
