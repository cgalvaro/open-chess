// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resetStorageForTests } from "@/lib/storage/testing";
import { useLadderState, usePlayRating } from "./hooks";
import { LADDER } from "./ladder";
import { recordLadderGame } from "./record";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

const waitFor = async (check: () => boolean) => {
  for (let i = 0; i < 100; i++) {
    if (check()) return;
    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });
  }
  throw new Error(`Timed out; DOM is: ${container.textContent}`);
};

function Ladder() {
  const { ladder, loading } = useLadderState();
  if (loading) return <p>loading</p>;
  return (
    <p>
      {ladder.bots
        .slice(0, 3)
        .map((b) => `${b.bot.id}:${b.status}:${b.match.playerScore}`)
        .join(" ")}
    </p>
  );
}

function Rating() {
  const { rating, history, loading } = usePlayRating();
  if (loading) return <p>loading</p>;
  return (
    <p>
      {Math.round(rating.rating)} {rating.games} {history.length}
    </p>
  );
}

beforeEach(async () => {
  await resetStorageForTests();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  act(() => root.unmount());
  container.remove();
  await resetStorageForTests();
});

describe("ladder hooks", () => {
  const [pip, mara, theo] = LADDER;

  it("useLadderState follows recorded games", async () => {
    act(() => root.render(<Ladder />));
    await waitFor(
      () =>
        container.textContent ===
        `${pip.id}:current:0 ${mara.id}:locked:0 ${theo.id}:locked:0`
    );
    await act(() =>
      recordLadderGame({ botId: pip.id, playerColor: "white", result: "win" })
    );
    await waitFor(
      () =>
        container.textContent ===
        `${pip.id}:current:1 ${mara.id}:locked:0 ${theo.id}:locked:0`
    );
    await act(() =>
      recordLadderGame({ botId: pip.id, playerColor: "black", result: "win" })
    );
    await waitFor(
      () =>
        container.textContent ===
        `${pip.id}:beaten:0 ${mara.id}:current:0 ${theo.id}:locked:0`
    );
  });

  it("usePlayRating shows the rating and its history", async () => {
    act(() => root.render(<Rating />));
    await waitFor(() => container.textContent === "1500 0 0");
    await act(() =>
      recordLadderGame({ botId: theo.id, playerColor: "white", result: "loss" })
    );
    await waitFor(() => /^\d+ 1 1$/.test(container.textContent ?? ""));
    const [rating] = (container.textContent ?? "").split(" ").map(Number);
    expect(rating).toBeLessThan(1500);
  });
});
