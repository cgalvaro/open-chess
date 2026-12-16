// @vitest-environment jsdom
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LoadedGame } from "@/types/game";
import { click, mount } from "../testUtils";
import type { Mounted } from "../testUtils";
import { GameItem } from ".";

const game = (over: Partial<LoadedGame> = {}): LoadedGame => ({
  id: "1",
  pgn: "1. e4",
  white: { name: "Ann", rating: 1500, title: "NM" },
  black: { name: "Bob", rating: 0 },
  result: "1-0",
  timeControl: "10m",
  movesNb: 5,
  date: "2026.12.13",
  ...over,
});

let mounted: Mounted | undefined;
afterEach(async () => {
  await mounted?.unmount();
  mounted = undefined;
});

const render = async (
  g: LoadedGame,
  side: "white" | "black" = "white",
  onClick = () => {}
) => {
  mounted = await mount(
    <GameItem game={g} onClick={onClick} perspectiveUserColor={side} />
  );
  return mounted.container;
};

describe("GameItem result tile", () => {
  it.each([
    ["1-0", "white", "W", "Won"],
    ["1-0", "black", "L", "Lost"],
    ["0-1", "white", "L", "Lost"],
    ["0-1", "black", "W", "Won"],
    ["1/2-1/2", "white", "D", "Drawn"],
    ["1/2-1/2", "black", "D", "Drawn"],
  ] as const)("%s from %s", async (result, side, letter, label) => {
    const c = await render(game({ result }), side);
    const tile = c.querySelector('[role="img"]');
    expect(tile?.textContent).toBe(letter);
    expect(tile?.getAttribute("aria-label")).toBe(label);
  });

  it.each(["*", undefined, "garbage"])("no tile for %s", async (result) => {
    const c = await render(game({ result }));
    expect(c.querySelector('[role="img"]')).toBeNull();
  });
});

describe("GameItem text", () => {
  it("shows title and ratings only when positive", async () => {
    const c = await render(game());
    expect(c.textContent).toContain("NM Ann 1500 vs Bob");
    expect(c.textContent).not.toContain("Bob 0");
  });

  it("writes the details line in order", async () => {
    const c = await render(game());
    expect(c.textContent).toContain("1-0, 10m, 3 moves, 2026.12.13");
  });

  it("leaves out missing parts", async () => {
    const c = await render(
      game({ timeControl: undefined, movesNb: 0, date: undefined })
    );
    expect(c.textContent).toContain("1-0");
    expect(c.textContent).not.toContain("moves");
    expect(c.textContent).not.toContain(",");
  });

  it("rounds plies up and says 1 move for one ply", async () => {
    let c = await render(game({ movesNb: 2 }));
    expect(c.textContent).toContain("1 move,");
    expect(c.textContent).not.toContain("1 moves");
    await mounted?.unmount();
    c = await render(game({ movesNb: 1 }));
    expect(c.textContent).toContain("1 move,");
  });
});

describe("GameItem activation", () => {
  it("is a list-item button and clicks", async () => {
    const onClick = vi.fn();
    const c = await render(game(), "white", onClick);
    const row = c.querySelector('[role="button"]') as HTMLElement;
    expect(row.tagName).not.toBe("BUTTON");
    await click(row);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("activates with Enter and Space", async () => {
    const onClick = vi.fn();
    const c = await render(game(), "white", onClick);
    const row = c.querySelector('[role="button"]') as HTMLElement;
    await act(async () => {
      row.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true })
      );
    });
    await act(async () => {
      row.dispatchEvent(
        new KeyboardEvent("keydown", { key: " ", bubbles: true })
      );
      row.dispatchEvent(
        new KeyboardEvent("keyup", { key: " ", bubbles: true })
      );
    });
    expect(onClick).toHaveBeenCalledTimes(2);
  });
});
