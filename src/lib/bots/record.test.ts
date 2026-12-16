import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { foldRatings, ratingEvents } from "@/lib/rating";
import { putMany } from "@/lib/storage/records";
import { resetStorageForTests } from "@/lib/storage/testing";
import { LADDER } from "./ladder";
import { BOT_RATING_DEVIATION, ladderGames, recordLadderGame } from "./record";

beforeEach(resetStorageForTests);
afterEach(resetStorageForTests);

const [pip, mara] = LADDER;

describe("recordLadderGame", () => {
  it("stores the game and a play rating event", async () => {
    const r = await recordLadderGame({
      botId: pip.id,
      playerColor: "white",
      result: "win",
      reason: "checkmate",
      plies: 41,
      gameUid: "g-1",
      at: "2026-12-10T10:00:00.000Z",
    });
    expect(r.created).toBe(true);
    const games = await ladderGames.list();
    expect(games).toHaveLength(1);
    expect(games[0].id).toBe(r.id);
    expect(games[0].data).toEqual({
      v: 1,
      botId: pip.id,
      botElo: pip.elo,
      playerColor: "white",
      result: "win",
      at: "2026-12-10T10:00:00.000Z",
      reason: "checkmate",
      plies: 41,
      gameUid: "g-1",
    });

    const events = await ratingEvents.list();
    expect(events).toHaveLength(1);
    const e = events[0].data;
    expect(e).toMatchObject({
      kind: "play",
      score: 1,
      source: "ladder",
      ref: r.id,
      opponent: { rating: pip.elo, deviation: BOT_RATING_DEVIATION },
    });
    // Beating a 600 bot from the default 1500 still gains a little.
    expect(r.ratingAfter.rating).toBeGreaterThan(r.ratingBefore.rating);
    expect(r.ratingBefore.rating).toBe(1500);
    expect(foldRatings(events, "play").rating).toBeCloseTo(
      r.ratingAfter.rating,
      6
    );
    expect(r.matchOutcome).toBeUndefined();
    expect(r.ladder.bots[0].match.results).toEqual(["win"]);
  });

  it("loses rating for a loss and half-counts a draw", async () => {
    const loss = await recordLadderGame({
      botId: mara.id,
      playerColor: "black",
      result: "loss",
    });
    expect(loss.ratingAfter.rating).toBeLessThan(loss.ratingBefore.rating);
    const draw = await recordLadderGame({
      botId: mara.id,
      playerColor: "white",
      result: "draw",
    });
    expect(draw.ratingEvent?.score).toBe(0.5);
    expect(draw.ratingBefore.rating).toBeCloseTo(loss.ratingAfter.rating, 6);
  });

  it("reports the decided match and a newly beaten bot", async () => {
    await recordLadderGame({
      botId: pip.id,
      playerColor: "white",
      result: "win",
    });
    const second = await recordLadderGame({
      botId: pip.id,
      playerColor: "black",
      result: "win",
    });
    expect(second.matchOutcome).toBe("won");
    expect(second.newlyBeaten).toBe(true);
    expect(second.ladder.currentId).toBe(mara.id);

    // Beating it again is a won match but not a new unlock.
    await recordLadderGame({
      botId: pip.id,
      playerColor: "white",
      result: "win",
    });
    const again = await recordLadderGame({
      botId: pip.id,
      playerColor: "black",
      result: "win",
    });
    expect(again.matchOutcome).toBe("won");
    expect(again.newlyBeaten).toBe(false);
  });

  it("reports a lost match", async () => {
    await recordLadderGame({
      botId: pip.id,
      playerColor: "white",
      result: "loss",
    });
    const r = await recordLadderGame({
      botId: pip.id,
      playerColor: "black",
      result: "loss",
    });
    expect(r.matchOutcome).toBe("lost");
    expect(r.ladder.bots[0].match.number).toBe(2);
  });

  it("is idempotent with a stable id", async () => {
    const first = await recordLadderGame({
      id: "game-uid-7",
      botId: pip.id,
      playerColor: "white",
      result: "win",
    });
    const second = await recordLadderGame({
      id: "game-uid-7",
      botId: pip.id,
      playerColor: "white",
      result: "win",
    });
    expect(second.created).toBe(false);
    expect(second.ratingAfter.rating).toBeCloseTo(first.ratingAfter.rating, 6);
    expect(await ladderGames.list()).toHaveLength(1);
    expect(await ratingEvents.list()).toHaveLength(1);
  });

  it("replays the match line and outcome for a game that was already recorded", async () => {
    await recordLadderGame({
      id: "g1",
      botId: pip.id,
      playerColor: "white",
      result: "win",
      at: "2026-12-10T10:00:00.000Z",
    });
    const decider = {
      id: "g2",
      botId: pip.id,
      playerColor: "black" as const,
      result: "win" as const,
      at: "2026-12-10T11:00:00.000Z",
    };
    const first = await recordLadderGame(decider);
    // The page reloaded before the result screen saved: the call repeats.
    const again = await recordLadderGame(decider);
    expect(again.created).toBe(false);
    expect(again.matchOutcome).toBe(first.matchOutcome);
    expect(again.matchOutcome).toBe("won");
    expect(again.newlyBeaten).toBe(true);

    // The first game of the match replays as an unfinished match line.
    const one = await recordLadderGame({
      id: "g1",
      botId: pip.id,
      playerColor: "white",
      result: "win",
    });
    expect(one.matchOutcome).toBeUndefined();
    expect(one.newlyBeaten).toBe(false);
    const bot = one.ladder.bots.find((b) => b.bot.id === pip.id)!;
    expect(bot.match.results).toEqual(["win"]);
  });

  it("rejects an unknown bot without writing", async () => {
    await expect(
      recordLadderGame({ botId: "nobody", playerColor: "white", result: "win" })
    ).rejects.toThrow(/Unknown ladder bot/);
    expect(await ladderGames.list()).toHaveLength(0);
    expect(await ratingEvents.list()).toHaveLength(0);
  });

  it("builds on records synced from another device", async () => {
    const at = "2026-12-01T09:00:00.000Z";
    await putMany([
      {
        collection: "ladderGames",
        id: "remote-1",
        data: {
          v: 1,
          botId: pip.id,
          botElo: pip.elo,
          playerColor: "white",
          result: "win",
          at,
        },
        updatedAt: at,
        deviceId: "other",
      },
    ]);
    const r = await recordLadderGame({
      botId: pip.id,
      playerColor: "black",
      result: "win",
    });
    expect(r.matchOutcome).toBe("won");
    expect(r.ladder.bots[0].status).toBe("beaten");
  });
});
