// @vitest-environment jsdom
import type { Chess } from "chess.js";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createStore, Provider } from "jotai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { boardOrientationAtom } from "@/sections/analysis/states";
import { byText, click, mount, setValue, settle } from "./testUtils";
import type { Mounted } from "./testUtils";

const mocks = vi.hoisted(() => ({
  addGame: vi.fn<(game: unknown, pgn?: string) => Promise<number>>(
    async () => 1
  ),
  findStoredGame: vi.fn(async (): Promise<unknown> => undefined),
  importChessComGames: vi.fn(async () => undefined),
  chesscom: vi.fn(async (): Promise<unknown[]> => []),
  lichess: vi.fn(async (): Promise<unknown[]> => []),
}));
vi.mock("@/hooks/useGameDatabase", () => ({
  useGameDatabase: () => ({ addGame: mocks.addGame }),
}));
vi.mock("./duplicates", () => ({ findStoredGame: mocks.findStoredGame }));
vi.mock("@/lib/chesscom", () => ({
  importChessComGames: mocks.importChessComGames,
  getChessComUserRecentGames: mocks.chesscom,
}));
vi.mock("@/lib/lichess", () => ({ getLichessUserRecentGames: mocks.lichess }));

import NewGameDialog from "./loadGameDialog";
import LoadGameButton from "./loadGameButton";

const PGN = '[Event "x"]\n\n1. e4 e5 2. Nf3 *';
let mounted: Mounted | undefined;
let store: ReturnType<typeof createStore>;

const open = async (
  props: { setGame?: (g: Chess, p: string) => Promise<void> } = {},
  onClose = vi.fn()
) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retryDelay: 0 } },
  });
  mounted = await mount(
    <Provider store={store}>
      <QueryClientProvider client={client}>
        <NewGameDialog open onClose={onClose} {...props} />
      </QueryClientProvider>
    </Provider>
  );
  return onClose;
};

const textarea = () =>
  document.body.querySelector<HTMLTextAreaElement>(
    'textarea[aria-label="PGN text"]'
  )!;
const chooseTab = async (name: string) => {
  await click(byText(document.body, "button", name)!);
};
const primary = (name: string) => byText(document.body, "button", name)!;
const alertText = () =>
  document.body.querySelector('[role="alert"]')?.textContent ?? "";

beforeEach(() => {
  store = createStore();
  window.localStorage.clear();
  vi.spyOn(console, "error").mockImplementation(() => {});
  for (const m of Object.values(mocks)) m.mockClear();
  mocks.findStoredGame.mockResolvedValue(undefined);
});
afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
});

describe("tabs", () => {
  it("defaults to Chess.com and never writes before a click", async () => {
    await open();
    const selected = document.body.querySelector('button[aria-pressed="true"]');
    expect(selected?.textContent).toBe("Chess.com");
    expect(window.localStorage.getItem("preferred-game-origin")).toBeNull();
    expect(document.body.textContent).toContain(
      "Only the username is sent to chess.com."
    );
    expect(document.body.querySelector("h2")?.textContent).toBe("Add a game");
  });

  it("reads the stored value and writes JSON text", async () => {
    window.localStorage.setItem("preferred-game-origin", '"lichess"');
    await open();
    await settle();
    expect(
      document.body.querySelector('button[aria-pressed="true"]')?.textContent
    ).toBe("Lichess");
    await chooseTab("PGN");
    expect(window.localStorage.getItem("preferred-game-origin")).toBe('"pgn"');
    expect(document.body.textContent).toContain(
      "Paste the PGN text or open a .pgn file. It stays on this device."
    );
  });

  it("a click on the chosen tab changes nothing", async () => {
    await open();
    await settle();
    await chooseTab("Chess.com");
    expect(window.localStorage.getItem("preferred-game-origin")).toBeNull();
    expect(
      document.body.querySelector('button[aria-pressed="true"]')?.textContent
    ).toBe("Chess.com");
  });

  it("choosing a tab clears the error", async () => {
    await open();
    await settle();
    await chooseTab("PGN");
    await click(primary("Add game"));
    expect(alertText()).toBe("Paste a PGN first.");
    await chooseTab("Lichess");
    expect(alertText()).toBe("");
  });
});

describe("add and load (rules of 5.3)", () => {
  const onPgnTab = async (props?: Parameters<typeof open>[0]) => {
    window.localStorage.setItem("preferred-game-origin", '"pgn"');
    const onClose = await open(props);
    await settle();
    return onClose;
  };

  it("whitespace-only text gives the paste message", async () => {
    const onClose = await onPgnTab();
    await setValue(textarea(), "  \n ");
    await click(primary("Add game"));
    expect(alertText()).toBe("Paste a PGN first.");
    expect(onClose).not.toHaveBeenCalled();
    expect(mocks.addGame).not.toHaveBeenCalled();
  });

  it("adds a pasted game and closes, orientation defaults to true", async () => {
    store.set(boardOrientationAtom, false);
    const onClose = await onPgnTab();
    await setValue(textarea(), PGN);
    await click(primary("Add game"));
    expect(mocks.findStoredGame).toHaveBeenCalledWith(PGN);
    expect(mocks.addGame).toHaveBeenCalledTimes(1);
    expect(mocks.addGame.mock.calls[0][1]).toBe(PGN);
    expect(store.get(boardOrientationAtom)).toBe(true);
    // The confirmation offers the review before the dialog closes.
    expect(onClose).not.toHaveBeenCalled();
    expect(byText(document.body, "a", "Review now")?.getAttribute("href")).toBe(
      "/analysis?gameId=1"
    );
    await click(primary("Stay here"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("a live match blocks and leaves the dialog open", async () => {
    mocks.findStoredGame.mockResolvedValue({ kind: "live", id: 1 });
    const onClose = await onPgnTab();
    await setValue(textarea(), PGN);
    await click(primary("Add game"));
    expect(alertText()).toBe("This game is already in Games.");
    expect(mocks.addGame).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("a deleted match does not block", async () => {
    mocks.findStoredGame.mockResolvedValue({ kind: "deleted" });
    const onClose = await onPgnTab();
    await setValue(textarea(), PGN);
    await click(primary("Add game"));
    expect(mocks.addGame).toHaveBeenCalledTimes(1);
    expect(byText(document.body, "a", "Review now")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("setGame gets the game and the raw text, no duplicate check", async () => {
    const setGame = vi.fn<(g: Chess, p: string) => Promise<void>>(
      async () => {}
    );
    const onClose = await onPgnTab({ setGame });
    expect(document.body.textContent).toContain("Load game");
    await setValue(textarea(), PGN);
    await click(primary("Load game"));
    expect(setGame).toHaveBeenCalledTimes(1);
    expect(setGame.mock.calls[0][1]).toBe(PGN);
    expect(mocks.findStoredGame).not.toHaveBeenCalled();
    expect(mocks.addGame).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("a rejecting setGame shows the read message", async () => {
    const setGame = vi.fn<(g: Chess, p: string) => Promise<void>>(async () => {
      throw new Error("boom");
    });
    const onClose = await onPgnTab({ setGame });
    await setValue(textarea(), PGN);
    await click(primary("Load game"));
    expect(alertText()).toBe("This PGN could not be read. boom");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("a non-Error throw gives the short message", async () => {
    const setGame = vi.fn<(g: Chess, p: string) => Promise<void>>(async () => {
      throw "nope";
    });
    await onPgnTab({ setGame });
    await setValue(textarea(), PGN);
    await click(primary("Load game"));
    expect(alertText()).toBe("This PGN could not be read.");
  });

  it("an unreadable PGN names the reason", async () => {
    const onClose = await onPgnTab();
    await setValue(textarea(), "this is not a game at all");
    await click(primary("Add game"));
    expect(alertText()).toMatch(/^This PGN could not be read\./);
    expect(console.error).toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("typing clears the error", async () => {
    await onPgnTab();
    await click(primary("Add game"));
    expect(alertText()).toBe("Paste a PGN first.");
    await setValue(textarea(), "1");
    expect(alertText()).toBe("");
  });

  it("Cancel closes and clears text and error", async () => {
    const onClose = await onPgnTab();
    await setValue(textarea(), "garbage text");
    await click(primary("Add game"));
    expect(alertText()).not.toBe("");
    await click(primary("Cancel"));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(textarea().value).toBe("");
    expect(alertText()).toBe("");
  });

  it("the title follows setGame", async () => {
    await onPgnTab({ setGame: async () => {} });
    expect(document.body.querySelector("h2")?.textContent).toBe("Load a game");
  });
});

describe("saved chess.com record", () => {
  it("is stored through importChessComGames, no duplicate check", async () => {
    window.localStorage.setItem("chesscom-username", '"casey"');
    const saved = { id: "s1" };
    mocks.chesscom.mockResolvedValue([
      {
        id: "1",
        pgn: PGN,
        white: { name: "casey" },
        black: { name: "Rival" },
        saved,
      },
    ]);
    const onClose = await open();
    await settle();
    await settle(20);
    await click(
      document.body.querySelector('[role="button"][class*="ListItem"]')!
    );
    expect(mocks.importChessComGames).toHaveBeenCalledWith([saved]);
    expect(mocks.findStoredGame).not.toHaveBeenCalled();
    expect(mocks.addGame).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("a Lichess pick without setGame goes through the lookup", async () => {
    window.localStorage.setItem("preferred-game-origin", '"lichess"');
    window.localStorage.setItem("lichess-username", '"casey"');
    mocks.lichess.mockResolvedValue([
      {
        id: "1",
        pgn: PGN,
        white: { name: "Rival" },
        black: { name: "Casey" },
      },
    ]);
    await open();
    await settle();
    await settle(20);
    await click(
      document.body.querySelector('[role="button"][class*="ListItem"]')!
    );
    expect(mocks.findStoredGame).toHaveBeenCalledWith(PGN);
    expect(mocks.addGame).toHaveBeenCalledTimes(1);
    expect(store.get(boardOrientationAtom)).toBe(false);
  });
});

describe("LoadGameButton", () => {
  it("opens the dialog with its label", async () => {
    const client = new QueryClient();
    mounted = await mount(
      <Provider store={store}>
        <QueryClientProvider client={client}>
          <LoadGameButton label="Add game" />
        </QueryClientProvider>
      </Provider>
    );
    expect(document.body.querySelector("h2")).toBeNull();
    await click(byText(document.body, "button", "Add game")!);
    expect(document.body.querySelector("h2")?.textContent).toBe("Add a game");
    await click(primary("Cancel"));
  });
});
