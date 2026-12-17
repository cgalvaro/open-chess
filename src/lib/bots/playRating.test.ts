import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createRatingEvent,
  DEFAULT_RATING,
  RatingEvent,
  ratingEvents,
  Score,
} from "@/lib/rating";
import { resetStorageForTests } from "@/lib/storage/testing";
import { LADDER } from "./ladder";
import {
  PLAY_MAX_CHANGE,
  playRating,
  playRatingEvent,
  playRatingSeries,
  replayPlayRating,
} from "./playRating";
import { BOT_RATING_DEVIATION, recordLadderGame } from "./record";

beforeEach(resetStorageForTests);
afterEach(resetStorageForTests);

const [pip, mara] = LADDER;
const T0 = Date.parse("2026-12-01T10:00:00.000Z");
const at = (minutes: number) => new Date(T0 + minutes * 60_000).toISOString();

/** A seed as the app stores it, with any deviation (old seeds used 300/250). */
const seed = (
  rating: number,
  deviation: number,
  ref = "default"
): { id: string; data: RatingEvent } => ({
  id: "play-seed",
  data: {
    kind: "play",
    at: at(0),
    score: 0.5,
    opponent: { rating, deviation: DEFAULT_RATING.deviation },
    before: { ...DEFAULT_RATING },
    delta: {
      rating: rating - DEFAULT_RATING.rating,
      deviation: deviation - DEFAULT_RATING.deviation,
      volatility: 0,
    },
    source: "seed",
    ref,
  },
});

const game = (
  id: string,
  minutes: number,
  opponent: number,
  score: Score,
  delta = 0
): { id: string; data: RatingEvent } => ({
  id,
  data: {
    kind: "play",
    at: at(minutes),
    score,
    opponent: { rating: opponent, deviation: BOT_RATING_DEVIATION },
    before: { ...DEFAULT_RATING },
    delta: { rating: delta, deviation: 0, volatility: 0 },
    source: "ladder",
    ref: id,
  },
});

describe("play rating rules", () => {
  it("starts a fresh player at deviation 200 and a chess.com start at 150", () => {
    expect(playRating([seed(800, 200)]).deviation).toBe(200);
    expect(playRating([seed(900, 150, "chesscom:rapid:me")]).deviation).toBe(
      150
    );
    // No seed at all (records from before seeds): 1500 at deviation 200.
    const none = playRating([game("g1", 1, 1500, 0.5)]);
    expect(none.games).toBe(1);
    expect(Math.abs(none.rating - 1500)).toBeLessThan(1);
    expect(none.deviation).toBeLessThan(200);
  });

  it("caps one game at 40 points: the first loss to Pip costs 40, not 252", () => {
    const r = playRating([seed(800, 200), game("g1", 3, pip.elo, 0)]);
    expect(r.rating).toBe(800 - PLAY_MAX_CHANGE);
    const win = playRating([seed(800, 200), game("g1", 3, mara.elo, 1)]);
    expect(win.rating).toBe(800 + PLAY_MAX_CHANGE);
  });

  it("moves a settled rating by Glicko-2 alone, under the cap", () => {
    const events = [seed(800, 200)];
    for (let i = 1; i <= 30; i++)
      events.push(
        game(`g${String(i).padStart(2, "0")}`, i, 800, i % 2 ? 1 : 0)
      );
    const before = playRating(events);
    expect(before.provisional).toBe(false);
    const { event } = playRatingEvent(before, {
      opponent: { rating: 800, deviation: BOT_RATING_DEVIATION },
      score: 1,
      at: at(31),
    });
    expect(event.delta.rating).toBeGreaterThan(0);
    expect(event.delta.rating).toBeLessThan(PLAY_MAX_CHANGE);
  });

  it("is provisional while the deviation is above 110", () => {
    const events = [seed(800, 200)];
    let r = playRating(events);
    expect(r.provisional).toBe(true);
    let n = 0;
    while (r.provisional && n < 40) {
      n++;
      events.push(game(`g${String(n).padStart(2, "0")}`, n, 800, 0.5));
      r = playRating(events);
    }
    expect(r.deviation).toBeLessThanOrEqual(110);
    expect(n).toBeGreaterThan(1);
    expect(n).toBeLessThan(40);
  });
});

describe("re-scoring older records", () => {
  it("applies the new seed deviations to stored seeds", () => {
    expect(playRating([seed(800, 300)]).deviation).toBe(200);
    expect(playRating([seed(813, 250, "chesscom:rapid:me")]).deviation).toBe(
      150
    );
    // A seed already narrower than the rule keeps its deviation.
    expect(playRating([seed(813, 120, "chesscom:rapid:me")]).deviation).toBe(
      120
    );
  });

  it("ignores the stored deltas and scores each result again", () => {
    // A loss recorded under the old rules stored -251.5.
    const old = [seed(800, 300), game("g1", 3, pip.elo, 0, -251.5)];
    const replay = replayPlayRating(old);
    expect(replay.rating.rating).toBe(760);
    expect(replay.steps).toHaveLength(1);
    expect(replay.steps[0].before.rating).toBe(800);
    expect(replay.steps[0].after.rating).toBe(760);
    expect(playRatingSeries(old).map((p) => p.rating)).toEqual([800, 760]);
  });

  it("skips a malformed result without inventing a number", () => {
    const bad = game("g1", 3, pip.elo, 0);
    (bad.data as { score: unknown }).score = 7;
    const r = replayPlayRating([seed(800, 200), bad]);
    expect(r.rating.rating).toBe(800);
    expect(r.steps[0].after).toEqual(r.steps[0].before);
  });
});

describe("two devices", () => {
  /** What one device stores: each event from its own replayed rating. */
  const play = (
    stored: { id: string; data: RatingEvent }[],
    games: [string, number, number, Score][]
  ) => {
    const out = [...stored];
    for (const [id, minutes, opponent, score] of games) {
      const { event } = createRatingEvent(
        playRating(out),
        {
          kind: "play",
          opponent: { rating: opponent, deviation: BOT_RATING_DEVIATION },
          score,
          at: at(minutes),
          source: "ladder",
          ref: id,
        },
        { maxRatingChange: PLAY_MAX_CHANGE }
      );
      out.push({ id, data: event });
    }
    return out;
  };

  it("converge on the same rating after a sync, in any order", () => {
    const base = [seed(800, 200)];
    const a = play(base, [
      ["a1", 10, 600, 1],
      ["a2", 20, 800, 0],
      ["a3", 40, 800, 1],
    ]);
    const b = play(base, [
      ["b1", 15, 600, 0],
      ["b2", 30, 1000, 0.5],
    ]);
    const merged = [...a, ...b.slice(1)];
    const reversed = [...merged].reverse();
    const ra = playRating(merged);
    const rb = playRating(reversed);
    expect(ra).toEqual(rb);
    expect(ra.games).toBe(6);
    // The same as one device that had played the five games in time order.
    const single = play(base, [
      ["a1", 10, 600, 1],
      ["b1", 15, 600, 0],
      ["a2", 20, 800, 0],
      ["b2", 30, 1000, 0.5],
      ["a3", 40, 800, 1],
    ]);
    expect(playRating(single).rating).toBeCloseTo(ra.rating, 9);
  });
});

describe("recordLadderGame under the play rules", () => {
  it("stores a capped event and replays it after a reload", async () => {
    await ratingEvents.put("play-seed", seed(800, 300).data);
    const first = await recordLadderGame({
      botId: pip.id,
      playerColor: "white",
      result: "loss",
      at: at(3),
      id: "game-1",
    });
    expect(first.ratingBefore.rating).toBe(800);
    expect(first.ratingAfter.rating).toBe(760);
    expect(first.ratingEvent?.delta.rating).toBe(-40);
    const again = await recordLadderGame({
      botId: pip.id,
      playerColor: "white",
      result: "loss",
      at: at(3),
      id: "game-1",
    });
    expect(again.created).toBe(false);
    expect(again.ratingBefore.rating).toBe(800);
    expect(again.ratingAfter.rating).toBe(760);
    expect(playRating(await ratingEvents.list()).rating).toBe(760);
  });
});
