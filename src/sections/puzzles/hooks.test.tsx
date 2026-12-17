// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resetStorageForTests } from "@/lib/storage/testing";
import { foldRatings, ratingEvents, type RatingEvent } from "@/lib/rating";
import {
  PUZZLE_DEVIATION,
  PUZZLE_RATING_OPTIONS,
  replayPuzzleRating,
} from "@/lib/puzzles";
import { usePuzzleRatingSummary, useRecommendedPuzzleSession } from "./hooks";
import { recordPuzzleResult } from "./data";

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

function Probe() {
  const s = useRecommendedPuzzleSession();
  const r = usePuzzleRatingSummary();
  if (s.status !== "ready" || r.status !== "ready") return <p>loading</p>;
  return (
    <p>
      <span data-id="label">{s.data.label}</span>
      <span data-id="rating">{r.data.rating}</span>
      <span data-id="games">{r.data.games}</span>
    </p>
  );
}

const T0 = Date.now() - 86_400_000;

/**
 * Invented records whose stored deltas are nonsense (a big negative deviation
 * delta like the old 350-based records): only the replay reads them right.
 */
const storeOddHistory = async () => {
  for (let i = 0; i < 12; i++) {
    const event: RatingEvent = {
      kind: "puzzle",
      at: new Date(T0 + i * 60_000).toISOString(),
      score: i % 4 === 3 ? 0 : 1,
      opponent: { rating: 1050 + i * 10, deviation: PUZZLE_DEVIATION },
      before: { rating: 1000, deviation: 350, volatility: 0.06 },
      delta: { rating: -3, deviation: -40, volatility: 0 },
      source: "puzzles",
      ref: `q${i}`,
    };
    await ratingEvents.put(`r${String(i).padStart(2, "0")}`, event);
  }
};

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

const text = (id: string) =>
  container.querySelector(`[data-id="${id}"]`)?.textContent ?? "";

describe("puzzle rating readers", () => {
  it("suggest puzzles near the replayed rating, not the summed one", async () => {
    await storeOddHistory();
    const stored = await ratingEvents.list();
    const replayed = Math.round(replayPuzzleRating(stored).rating.rating);
    const summed = Math.round(
      foldRatings(stored, "puzzle", PUZZLE_RATING_OPTIONS).rating
    );
    expect(replayed).not.toBe(summed);
    act(() => root.render(<Probe />));
    await waitFor(() => text("label") !== "");
    expect(text("label")).toContain(`near ${replayed}`);
    expect(text("rating")).toBe(String(replayed));
    expect(text("games")).toBe("12");
  });

  it("writes a new event from the replayed rating", async () => {
    await storeOddHistory();
    const current = replayPuzzleRating(await ratingEvents.list()).rating;
    const res = await recordPuzzleResult({
      puzzle: {
        id: "new1",
        fen: "8/8/8/8/8/8/8/K6k w - - 0 1",
        moves: ["a1a2", "h1h2"],
        rating: 1300,
        themes: [],
        openingTags: [],
      },
      mode: "mixed",
      solved: true,
      ms: 1000,
    });
    const events = (await ratingEvents.list()).map((r) => r.data);
    const written = events.find((e) => e.ref === "new1");
    expect(written?.before.rating).toBeCloseTo(current.rating, 9);
    expect(written?.before.deviation).toBeCloseTo(current.deviation, 9);
    expect(res.after).toBeCloseTo(
      replayPuzzleRating(await ratingEvents.list()).rating.rating,
      9
    );
  });
});
