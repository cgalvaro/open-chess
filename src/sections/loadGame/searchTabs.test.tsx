// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LoadedGame } from "@/types/game";
import { click, mount, setValue, settle } from "./testUtils";
import type { Mounted } from "./testUtils";

const mocks = vi.hoisted(() => ({
  chesscom: vi.fn(),
  lichess: vi.fn(),
}));
vi.mock("@/lib/chesscom", () => ({
  getChessComUserRecentGames: mocks.chesscom,
  importChessComGames: vi.fn(),
}));
vi.mock("@/lib/lichess", () => ({ getLichessUserRecentGames: mocks.lichess }));

import ChessComInput from "./chessComInput";
import LichessInput from "./lichessInput";

const game = (over: Partial<LoadedGame> = {}): LoadedGame => ({
  id: "1",
  pgn: "1. e4 e5 *",
  white: { name: "Casey" },
  black: { name: "Rival" },
  result: "1-0",
  ...over,
});

let mounted: Mounted | undefined;
const render = async (node: React.ReactNode) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retryDelay: 0 } },
  });
  mounted = await mount(
    <QueryClientProvider client={client}>{node}</QueryClientProvider>
  );
  return mounted.container;
};
const field = (label: string) =>
  document.body.querySelector<HTMLInputElement>('input[type="text"]') ??
  (() => {
    throw new Error(`no field ${label}`);
  })();
const rows = () =>
  Array.from(
    document.body.querySelectorAll<HTMLElement>(
      'ul[aria-label="Recent games"] [role="button"]'
    )
  );

beforeEach(() => {
  window.localStorage.clear();
  mocks.chesscom.mockReset().mockResolvedValue([game()]);
  mocks.lichess.mockReset().mockResolvedValue([game()]);
});
afterEach(async () => {
  vi.useRealTimers();
  await mounted?.unmount();
  mounted = undefined;
});

describe("name field", () => {
  it("is labelled and starts empty with no owner", async () => {
    const c = await render(<ChessComInput onSelect={vi.fn()} />);
    expect(c.textContent).toContain("Chess.com username");
    expect(field("x").value).toBe("");
    expect(mocks.chesscom).not.toHaveBeenCalled();
    const l = document.createElement("div");
    expect(l).toBeTruthy();
  });

  it("the Lichess field has its own label", async () => {
    const c = await render(<LichessInput onSelect={vi.fn()} />);
    expect(c.textContent).toContain("Lichess username");
  });

  it("pre-fills the owner and searches for it", async () => {
    window.localStorage.setItem("chesscom-username", '"Casey_Rook,magnus"');
    await render(<ChessComInput onSelect={vi.fn()} />);
    await settle();
    await settle(20);
    expect(field("x").value).toBe("Casey_Rook");
    expect(mocks.chesscom).toHaveBeenCalledTimes(1);
    expect(mocks.chesscom.mock.calls[0][0]).toBe("Casey_Rook");
    expect(mocks.chesscom.mock.calls[0][1]).toBeInstanceOf(AbortSignal);
  });

  it("after an edit the field is not filled again, and is trimmed", async () => {
    window.localStorage.setItem("chesscom-username", '"owner"');
    await render(<ChessComInput onSelect={vi.fn()} />);
    await settle();
    await setValue(field("x"), "  other ");
    expect(field("x").value).toBe("other");
    await setValue(field("x"), "");
    await settle(20);
    expect(field("x").value).toBe("");
  });
});

describe("debounce", () => {
  const typeTwice = async (delay: number, tab: "chesscom" | "lichess") => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    await render(
      tab === "chesscom" ? (
        <ChessComInput onSelect={vi.fn()} />
      ) : (
        <LichessInput onSelect={vi.fn()} />
      )
    );
    const fn = mocks[tab];
    await setValue(field("x"), "abc");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5);
    });
    expect(fn).toHaveBeenCalledTimes(1);
    await setValue(field("x"), "abcd");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(delay - 20);
    });
    expect(fn).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(40);
    });
    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn.mock.calls[1][0]).toBe("abcd");
  };

  it("chess.com waits 300 ms after the first", () =>
    typeTwice(300, "chesscom"));
  it("Lichess waits 500 ms after the first", () => typeTwice(500, "lichess"));
});

describe("result states", () => {
  const search = async (node: React.ReactNode) => {
    await render(node);
    await setValue(field("x"), "Casey");
    await settle(30);
  };

  it("loading", async () => {
    mocks.chesscom.mockReturnValue(new Promise(() => {}));
    await search(<ChessComInput onSelect={vi.fn()} />);
    const status = document.body.querySelector('[role="status"]');
    expect(status?.getAttribute("aria-label")).toBe("Loading games");
    expect(status?.children.length).toBe(3);
  });

  it("error after one retry", async () => {
    mocks.chesscom.mockRejectedValue(new Error("x"));
    await search(<ChessComInput onSelect={vi.fn()} />);
    await settle(50);
    expect(mocks.chesscom).toHaveBeenCalledTimes(2);
    expect(document.body.querySelector('[role="alert"]')?.textContent).toBe(
      "No player with this name. Check the spelling."
    );
  });

  it("empty", async () => {
    mocks.lichess.mockResolvedValue([]);
    await search(<LichessInput onSelect={vi.fn()} />);
    expect(document.body.querySelector('[role="status"]')?.textContent).toBe(
      "No recent games for this player."
    );
  });

  it("list in received order, tile from the searched side", async () => {
    mocks.chesscom.mockResolvedValue([
      game({ id: "a" }),
      game({
        id: "b",
        white: { name: "Rival" },
        black: { name: "casey" },
        result: "1-0",
      }),
    ]);
    await search(<ChessComInput onSelect={vi.fn()} />);
    const r = rows();
    expect(r.length).toBe(2);
    expect(r[0].querySelector('[role="img"]')?.textContent).toBe("W");
    expect(r[1].querySelector('[role="img"]')?.textContent).toBe("L");
  });
});

describe("picking", () => {
  const pick = async (
    games: LoadedGame[],
    onSelect: (pgn: string, orientation?: boolean, saved?: unknown) => void,
    tab: "chesscom" | "lichess" = "chesscom"
  ) => {
    mocks[tab].mockResolvedValue(games);
    await render(
      tab === "chesscom" ? (
        <ChessComInput onSelect={onSelect} />
      ) : (
        <LichessInput onSelect={onSelect} />
      )
    );
    await setValue(field("x"), "casey");
    await settle(30);
    await click(rows()[0]);
  };

  it("white at the bottom unless the searched name is Black (any case)", async () => {
    const onSelect = vi.fn();
    await pick([game({ black: { name: "CASEY" } })], onSelect);
    expect(onSelect).toHaveBeenCalledWith("1. e4 e5 *", false, undefined);
  });

  it("a missing Black name counts as not equal", async () => {
    const onSelect = vi.fn();
    await pick([game({ black: { name: "" } })], onSelect);
    expect(onSelect.mock.calls[0][1]).toBe(true);
  });

  it("passes the saved record on chess.com only", async () => {
    const saved = { uid: "u" };
    const onSelect = vi.fn();
    mocks.chesscom.mockResolvedValue([{ ...game(), saved }]);
    await render(<ChessComInput onSelect={onSelect} />);
    await setValue(field("x"), "casey");
    await settle(30);
    await click(rows()[0]);
    expect(onSelect.mock.calls[0][2]).toBe(saved);

    await mounted?.unmount();
    const onLichess = vi.fn();
    await pick([game()], onLichess, "lichess");
    expect(onLichess).toHaveBeenCalledWith("1. e4 e5 *", true);
  });

  it("a row opens with the keyboard", async () => {
    const onSelect = vi.fn();
    mocks.chesscom.mockResolvedValue([game()]);
    await render(<ChessComInput onSelect={onSelect} />);
    await setValue(field("x"), "casey");
    await settle(30);
    await act(async () => {
      rows()[0].dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true })
      );
    });
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});

describe("recent names", () => {
  const pickName = async (name: string) => {
    await render(<ChessComInput onSelect={vi.fn()} />);
    await settle();
    await setValue(field("x"), name);
    await settle(450);
    await settle(50);
    await click(rows()[0]);
  };

  it("writes the new name after the owner", async () => {
    window.localStorage.setItem("chesscom-username", '"casey,magnus"');
    mocks.chesscom.mockResolvedValue([game({ white: { name: "rival" } })]);
    await pickName("rival");
    expect(window.localStorage.getItem("chesscom-username")).toBe(
      '"casey,rival,magnus"'
    );
  });

  it("does not write when nothing changes", async () => {
    window.localStorage.setItem("chesscom-username", '"casey,magnus"');
    const spy = vi.spyOn(Storage.prototype, "setItem");
    await pickName("CASEY");
    expect(spy).not.toHaveBeenCalled();
  });

  it("does not remember searches without an owner", async () => {
    const spy = vi.spyOn(Storage.prototype, "setItem");
    await pickName("someone");
    expect(spy).not.toHaveBeenCalled();
    expect(window.localStorage.getItem("chesscom-username")).toBeNull();
  });

  it("forget buttons: none on the owner, one per other name", async () => {
    window.localStorage.setItem("chesscom-username", '"casey,magnus,anna"');
    await render(<ChessComInput onSelect={vi.fn()} />);
    await settle();
    const input = field("x");
    await act(async () => {
      input.focus();
      input.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })
      );
    });
    const options = document.body.querySelectorAll('[role="option"]');
    expect(options.length).toBe(3);
    expect(options[0].querySelector("button")).toBeNull();
    expect(options[1].querySelector("button")?.getAttribute("aria-label")).toBe(
      "Forget magnus"
    );
    await click(options[1].querySelector("button")!);
    expect(window.localStorage.getItem("chesscom-username")).toBe(
      '"casey,anna"'
    );
    expect(field("x").value).toBe("casey");
  });
});
