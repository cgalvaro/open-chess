import { describe, expect, it } from "vitest";
import { mergeRecordSets } from "@/lib/storage/merge";
import type { StoredRecord } from "@/lib/storage/types";
import { LADDER } from "./ladder";
import { deriveLadderState, LadderGame, LadderResult } from "./match";

const W = "win" as const;
const D = "draw" as const;
const L = "loss" as const;

let clock = Date.parse("2026-12-01T10:00:00Z");
const game = (
  botId: string,
  result: LadderResult,
  playerColor: "white" | "black" = "white"
): LadderGame => {
  clock += 60_000;
  return {
    v: 1,
    botId,
    botElo: 0,
    playerColor,
    result,
    at: new Date(clock).toISOString(),
  };
};

const record = (
  id: string,
  data: LadderGame,
  deviceId = "a"
): StoredRecord<LadderGame> => ({
  collection: "ladderGames",
  id,
  data,
  updatedAt: data.at,
  deviceId,
});

describe("deriveLadderState (single games)", () => {
  const [first, second, third] = LADDER;

  it("starts with the first bot current, White and game 1", () => {
    const s = deriveLadderState([]);
    expect(s.currentId).toBe(first.id);
    expect(s.bots.map((b) => b.status)).toEqual([
      "current",
      ...LADDER.slice(1).map(() => "locked"),
    ]);
    expect(s.bots[0].nextColor).toBe("white");
    expect(s.bots[0].gameNumber).toBe(1);
    expect(s.bots[0].record).toEqual({
      wins: 0,
      draws: 0,
      losses: 0,
      games: 0,
    });
    expect(s.beaten).toBe(0);
    expect(s.complete).toBe(false);
  });

  it("one win beats the bot and unlocks the next", () => {
    const s = deriveLadderState([game(first.id, W)]);
    expect(s.bots[0].status).toBe("beaten");
    expect(s.bots[0].beatenAt).toBeDefined();
    expect(s.bots[1].status).toBe("current");
    expect(s.bots[1].playable).toBe(true);
    expect(s.bots[2].status).toBe("locked");
    expect(s.bots[2].playable).toBe(false);
    expect(s.currentId).toBe(second.id);
    expect(s.beaten).toBe(1);
  });

  it("draws and losses unlock nothing; colours alternate", () => {
    const s = deriveLadderState([
      game(first.id, D, "white"),
      game(first.id, L, "black"),
    ]);
    const b = s.bots[0];
    expect(b.status).toBe("current");
    expect(s.currentId).toBe(first.id);
    expect(b.record).toEqual({ wins: 0, draws: 1, losses: 1, games: 2 });
    expect(b.nextColor).toBe("white");
    expect(b.gameNumber).toBe(3);
    expect(b.beatenAt).toBeUndefined();
  });

  it("keeps the record when a beaten bot is replayed", () => {
    const s = deriveLadderState([
      game(first.id, W),
      game(first.id, L),
      game(first.id, D),
    ]);
    expect(s.bots[0].status).toBe("beaten");
    expect(s.bots[0].record).toEqual({
      wins: 1,
      draws: 1,
      losses: 1,
      games: 3,
    });
    expect(s.currentId).toBe(second.id);
  });

  it("beatenAt is the end of the first won game", () => {
    const g = [game(first.id, L), game(first.id, W), game(first.id, W)];
    const s = deriveLadderState(g);
    expect(s.bots[0].beatenAt).toBe(g[1].at);
  });

  it("climbs several rungs and ignores unknown bots", () => {
    const s = deriveLadderState([
      game(first.id, W),
      game("retired-bot", W),
      game(second.id, D),
      game(second.id, W),
    ]);
    expect(s.bots[1].status).toBe("beaten");
    expect(s.currentId).toBe(third.id);
    expect(s.bots.reduce((n, b) => n + b.record.games, 0)).toBe(3);
  });

  it("reports a complete ladder", () => {
    const s = deriveLadderState(LADDER.map((b) => game(b.id, W)));
    expect(s.complete).toBe(true);
    expect(s.currentId).toBeUndefined();
  });

  it("orders by time, not by storage order", () => {
    const g1 = game(first.id, L, "white");
    const g2 = game(first.id, D, "black");
    const g3 = game(first.id, W, "white");
    const a = deriveLadderState([g3, g1, g2]);
    const b = deriveLadderState([g1, g2, g3]);
    expect(a).toEqual(b);
    expect(a.bots[0].status).toBe("beaten");
    expect(a.bots[0].nextColor).toBe("black");
  });

  it("gives the same state on two devices after a merge", () => {
    const deviceA = [
      record("a1", game(first.id, D)),
      record("a2", game(first.id, L)),
    ];
    const deviceB = [record("b1", game(first.id, W), "b")];
    const merged = mergeRecordSets(deviceA, deviceB);
    const other = mergeRecordSets(deviceB, deviceA);
    const s = deriveLadderState(merged);
    expect(deriveLadderState(other)).toEqual(s);
    expect(s.bots[0].status).toBe("beaten");
    expect(s.bots[0].record.games).toBe(3);
  });

  it("skips malformed records", () => {
    const bad = {
      ...game(first.id, W),
      result: "resigned",
    } as unknown as LadderGame;
    const s = deriveLadderState([bad, game(first.id, W)]);
    expect(s.bots[0].record.games).toBe(1);
  });
});

describe("deriveLadderState from best-of-three era games", () => {
  const [first, second, third] = LADDER;

  it("keeps a bot beaten after a won match", () => {
    const s = deriveLadderState([
      game(first.id, W),
      game(first.id, W),
      game(second.id, L),
      game(second.id, L),
    ]);
    expect(s.bots[0].status).toBe("beaten");
    expect(s.bots[1].status).toBe("current");
    expect(s.currentId).toBe(second.id);
  });

  it("keeps a bot beaten after a won decider", () => {
    const s = deriveLadderState([
      game(first.id, W),
      game(first.id, D),
      game(first.id, L),
      game(first.id, W),
    ]);
    expect(s.bots[0].status).toBe("beaten");
    expect(s.currentId).toBe(second.id);
  });

  it("beats a bot that had a win in an unfinished or lost match", () => {
    const s = deriveLadderState([
      game(first.id, W),
      game(first.id, L),
      game(first.id, L),
      game(second.id, W),
      game(second.id, D),
    ]);
    // Match 1 against the first bot was lost 1 to 2, but it holds a win.
    expect(s.bots[0].status).toBe("beaten");
    // An unfinished match with one win beats the bot as well.
    expect(s.bots[1].status).toBe("beaten");
    expect(s.currentId).toBe(third.id);
  });

  it("does not beat a bot after only draws and losses, however many", () => {
    const s = deriveLadderState([
      game(first.id, L),
      game(first.id, L),
      game(first.id, D),
      game(first.id, D),
      game(first.id, D),
    ]);
    expect(s.bots[0].status).toBe("current");
    expect(s.bots[0].gameNumber).toBe(6);
  });

  it("derives the same state from any order and from two devices", () => {
    const g = [
      game(first.id, L, "white"),
      game(first.id, W, "black"),
      game(first.id, D, "white"),
      game(second.id, D, "white"),
    ];
    const a = [record("g1", g[0]), record("g2", g[1], "b")];
    const b = [record("g3", g[2]), record("g4", g[3], "b")];
    const forward = deriveLadderState(mergeRecordSets(a, b));
    const backward = deriveLadderState(mergeRecordSets(b, a));
    const shuffled = deriveLadderState([g[3], g[1], g[0], g[2]]);
    expect(backward).toEqual(forward);
    expect(shuffled).toEqual(forward);
    expect(forward.bots[0].status).toBe("beaten");
    expect(forward.bots[0].beatenAt).toBe(g[1].at);
    expect(forward.bots[1].status).toBe("current");
    expect(forward.bots[1].nextColor).toBe("black");
  });
});
