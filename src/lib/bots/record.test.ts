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
    expect(r.newlyBeaten).toBe(true);
    expect(r.ladder.bots[0].record).toEqual({
      wins: 1,
      draws: 0,
      losses: 0,
      games: 1,
    });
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

  it("one win beats the bot; a second win is not a new unlock", async () => {
    const first = await recordLadderGame({
      botId: pip.id,
      playerColor: "white",
      result: "win",
    });
    expect(first.newlyBeaten).toBe(true);
    expect(first.ladder.currentId).toBe(mara.id);

    const again = await recordLadderGame({
      botId: pip.id,
      playerColor: "black",
      result: "win",
    });
    expect(again.newlyBeaten).toBe(false);
    expect(again.ladder.bots[0].record.wins).toBe(2);
  });

  it("a loss or a draw beats nothing and the bot stays current", async () => {
    await recordLadderGame({
      botId: pip.id,
      playerColor: "white",
      result: "loss",
    });
    const r = await recordLadderGame({
      botId: pip.id,
      playerColor: "black",
      result: "draw",
    });
    expect(r.newlyBeaten).toBe(false);
    expect(r.ladder.currentId).toBe(pip.id);
    expect(r.ladder.bots[0].record).toMatchObject({
      losses: 1,
      draws: 1,
      games: 2,
    });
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

  it("replays the record and the unlock for a game that was already recorded", async () => {
    await recordLadderGame({
      id: "g1",
      botId: pip.id,
      playerColor: "white",
      result: "loss",
      at: "2026-12-10T10:00:00.000Z",
    });
    const winning = {
      id: "g2",
      botId: pip.id,
      playerColor: "black" as const,
      result: "win" as const,
      at: "2026-12-10T11:00:00.000Z",
    };
    const first = await recordLadderGame(winning);
    // The page reloaded before the result screen saved: the call repeats.
    const again = await recordLadderGame(winning);
    expect(again.created).toBe(false);
    expect(first.newlyBeaten).toBe(true);
    expect(again.newlyBeaten).toBe(true);

    // The first game replays as it was: a loss, nothing unlocked.
    const one = await recordLadderGame({
      id: "g1",
      botId: pip.id,
      playerColor: "white",
      result: "loss",
    });
    expect(one.newlyBeaten).toBe(false);
    const bot = one.ladder.bots.find((b) => b.bot.id === pip.id)!;
    expect(bot.record).toMatchObject({ losses: 1, games: 1 });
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
    // A win from the best-of-three era already beat the bot.
    expect(r.newlyBeaten).toBe(false);
    expect(r.ladder.bots[0].status).toBe("beaten");
    expect(r.ladder.bots[0].record.games).toBe(2);
  });
});
