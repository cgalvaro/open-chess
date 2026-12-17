// @vitest-environment jsdom
import { createStore } from "jotai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Chess } from "chess.js";
import { treeFromChess } from "@/lib/tree";
import { evaluationProgressAtom, gameLoadedAtom, treeAtom } from "../states";
import { byRole, mount, type Mounted } from "../panelTestUtils";
import PanelHeader from ".";

const database = vi.hoisted(() => ({
  gameFromUrl: undefined as Record<string, unknown> | undefined,
}));
vi.mock("@/hooks/useGameDatabase", () => ({
  useGameDatabase: () => ({ gameFromUrl: database.gameFromUrl }),
}));
vi.mock("@/hooks/usePlayersData", () => ({
  usePlayersData: () => ({
    white: { name: "Ann" },
    black: { name: "Bob" },
  }),
}));
vi.mock("./loadGame", () => ({
  default: () => <button type="button">Load a game</button>,
}));
vi.mock("./recentShortcuts", () => ({ default: () => null }));
vi.mock("./analyzeButton", () => ({
  default: () => <button type="button">Analyze</button>,
}));

let view: Mounted | undefined;
afterEach(async () => {
  database.gameFromUrl = undefined;
  await view?.unmount();
  view = undefined;
});

const withHeaders = (headers: Record<string, string>, moves = ["e4"]) => {
  const chess = new Chess();
  for (const [k, v] of Object.entries(headers)) chess.setHeader(k, v);
  for (const m of moves) chess.move(m);
  const store = createStore();
  store.set(treeAtom, treeFromChess(chess));
  return store;
};

const facts = () => view!.container.querySelector("header p")?.textContent;

describe("PanelHeader", () => {
  it("shows the empty state before anything is loaded", async () => {
    view = await mount(<PanelHeader />);
    expect(byRole(view.container, "heading").textContent).toBe("Analysis");
    expect(view.container.textContent).toContain(
      "Load a game and the engine marks every move, then says in plain words where it turned. It runs on this device; nothing is uploaded."
    );
    byRole(view.container, "button", "Load a game");
    byRole(view.container, "button", "Analyze");
  });

  it("calls moves without a game Your analysis, and a nameless game Game", async () => {
    view = await mount(<PanelHeader />, withHeaders({}));
    expect(byRole(view.container, "heading").textContent).toBe("Your analysis");
    expect(facts()).toBeUndefined();
    await view.unmount();
    const store = withHeaders({});
    store.set(gameLoadedAtom, true);
    view = await mount(<PanelHeader />, store);
    expect(byRole(view.container, "heading").textContent).toBe("Game");
  });

  it("titles a game with names and joins result, site and date", async () => {
    view = await mount(
      <PanelHeader />,
      withHeaders({
        White: "Ann",
        Black: "Bob",
        Result: "1/2-1/2",
        Termination: "Draw by agreement",
        Site: "https://www.chess.com/game/live/1/",
        Date: "1858.11.02",
      })
    );
    expect(byRole(view.container, "heading").textContent).toBe("Ann vs Bob");
    expect(facts()).toBe(
      "½-½ Draw by agreement, chess.com/game/live/1, 2 Nov 1858"
    );
  });

  it("formats partial dates and hides empty facts", async () => {
    const date = async (value: string) => {
      view = await mount(
        <PanelHeader />,
        withHeaders({ White: "Ann", Black: "Bob", Date: value })
      );
      const text = facts();
      await view.unmount();
      view = undefined;
      return text;
    };
    expect(await date("1858.11.??")).toBe("Nov 1858");
    expect(await date("1858.??.??")).toBe("1858");
    expect(await date("????.??.??")).toBeUndefined();
    expect(await date("?")).toBeUndefined();
    expect(await date("2020-03-09")).toBe("9 Mar 2020");
    view = await mount(
      <PanelHeader />,
      withHeaders({ White: "Ann", Black: "Bob", Result: "*", Site: "?" })
    );
    expect(facts()).toBeUndefined();
  });

  it("prefers the saved game and shows a progress bar while reviewing", async () => {
    database.gameFromUrl = {
      id: 1,
      result: "1-0",
      site: "lichess.org",
      date: "2024.01.05",
      termination: "Normal",
    };
    const store = createStore();
    store.set(evaluationProgressAtom, 40);
    view = await mount(<PanelHeader />, store);
    expect(byRole(view.container, "heading").textContent).toBe("Ann vs Bob");
    expect(facts()).toBe("1-0 Normal, lichess.org, 5 Jan 2024");
    expect(view.container.textContent).toContain("Reviewing the game");
  });
});
