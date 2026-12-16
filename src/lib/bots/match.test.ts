import { describe, expect, it } from "vitest";
import { mergeRecordSets } from "@/lib/storage/merge";
import type { StoredRecord } from "@/lib/storage/types";
import { LADDER } from "./ladder";
import {
  deriveLadderState,
  formatMatchScore,
  LadderGame,
  LadderResult,
  matchOutcome,
} from "./match";

const W = "win" as const;
const D = "draw" as const;
const L = "loss" as const;

describe("matchOutcome", () => {
  const cases: [LadderResult[], string | undefined][] = [
    [[], undefined],
    [[W], undefined],
    [[W, W], "won"],
    [[L, L], "lost"],
    [[W, L], undefined],
    [[W, L, W], "won"],
    [[W, L, L], "lost"],
    [[D, D], undefined],
    [[D, D, W], "won"],
    [[D, D, L], "lost"],
    [[W, D], undefined],
    [[W, D, D], "won"],
    [[L, D, D], "lost"],
    [[W, D, L], undefined], // 1.5 to 1.5: decider
    [[D, D, D], undefined],
    [[D, D, D, D], undefined], // the decider is replayed after a draw
    [[D, D, D, D, W], "won"],
    [[W, L, D, L], "lost"],
    [[W, L, D, W], "won"],
  ];
  for (const [results, expected] of cases) {
    it(`${results.join(" ") || "no games"} is ${expected ?? "open"}`, () => {
      expect(matchOutcome(results)).toBe(expected);
    });
  }
});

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

describe("deriveLadderState", () => {
  const [first, second, third] = LADDER;

  it("starts with the first bot current and the rest locked", () => {
    const s = deriveLadderState([]);
    expect(s.currentId).toBe(first.id);
    expect(s.bots.map((b) => b.status)).toEqual([
      "current",
      ...LADDER.slice(1).map(() => "locked"),
    ]);
    expect(s.bots[0].nextColor).toBe("white");
    expect(s.bots[0].match).toMatchObject({
      number: 1,
      results: [],
      playerScore: 0,
      botScore: 0,
      phase: "regular",
    });
    expect(s.beaten).toBe(0);
    expect(s.complete).toBe(false);
  });

  it("unlocks the next bot after a won match", () => {
    const s = deriveLadderState([
      game(first.id, W, "white"),
      game(first.id, W, "black"),
    ]);
    expect(s.bots[0].status).toBe("beaten");
    expect(s.bots[0].matchesWon).toBe(1);
    expect(s.bots[0].beatenAt).toBeDefined();
    expect(s.bots[1].status).toBe("current");
    expect(s.bots[1].playable).toBe(true);
    expect(s.bots[2].status).toBe("locked");
    expect(s.bots[2].playable).toBe(false);
    expect(s.currentId).toBe(second.id);
    expect(s.beaten).toBe(1);
  });

  it("tracks an open match, its score and the next colour", () => {
    const s = deriveLadderState([
      game(first.id, W, "white"),
      game(first.id, D, "black"),
    ]);
    const b = s.bots[0];
    expect(b.status).toBe("current");
    expect(b.match.results).toEqual([W, D]);
    expect(b.match.playerScore).toBe(1.5);
    expect(b.match.botScore).toBe(0.5);
    expect(formatMatchScore(b.match)).toBe("1.5 to 0.5");
    expect(b.nextColor).toBe("white");
    expect(b.record).toEqual({ wins: 1, draws: 1, losses: 0, games: 2 });
  });

  it("enters the decider at 1.5 to 1.5", () => {
    const s = deriveLadderState([
      game(first.id, W),
      game(first.id, D),
      game(first.id, L),
    ]);
    expect(s.bots[0].match.phase).toBe("decider");
    expect(s.bots[0].status).toBe("current");
  });

  it("starts a new match after a lost one", () => {
    const s = deriveLadderState([
      game(first.id, L),
      game(first.id, L),
      game(first.id, W),
    ]);
    const b = s.bots[0];
    expect(b.matchesLost).toBe(1);
    expect(b.match.number).toBe(2);
    expect(b.match.results).toEqual([W]);
    expect(b.status).toBe("current");
  });

  it("does not change progress when a beaten bot is replayed", () => {
    const s = deriveLadderState([
      game(first.id, W),
      game(first.id, W),
      game(first.id, L),
      game(first.id, L),
    ]);
    expect(s.bots[0].status).toBe("beaten");
    expect(s.bots[0].matchesLost).toBe(1);
    expect(s.currentId).toBe(second.id);
  });

  it("climbs several rungs and ignores unknown bots", () => {
    const s = deriveLadderState([
      game(first.id, W),
      game(first.id, W),
      game("retired-bot", W),
      game(second.id, D),
      game(second.id, W),
      game(second.id, D),
    ]);
    expect(s.bots[1].status).toBe("beaten");
    expect(s.currentId).toBe(third.id);
    expect(s.bots.reduce((n, b) => n + b.record.games, 0)).toBe(5);
  });

  it("reports a complete ladder", () => {
    const games = LADDER.flatMap((b) => [game(b.id, W), game(b.id, W)]);
    const s = deriveLadderState(games);
    expect(s.complete).toBe(true);
    expect(s.currentId).toBeUndefined();
  });

  it("orders by time, not by storage order", () => {
    const g1 = game(first.id, L);
    const g2 = game(first.id, W);
    const g3 = game(first.id, W);
    const a = deriveLadderState([g3, g1, g2]);
    const b = deriveLadderState([g1, g2, g3]);
    expect(a).toEqual(b);
    // L W W: 2 to 1 after three games.
    expect(a.bots[0].status).toBe("beaten");
  });

  it("gives the same state on two devices after a merge", () => {
    const deviceA = [
      record("a1", game(first.id, W)),
      record("a2", game(first.id, D)),
    ];
    const deviceB = [record("b1", game(first.id, W), "b")];
    const merged = mergeRecordSets(deviceA, deviceB);
    const other = mergeRecordSets(deviceB, deviceA);
    const s = deriveLadderState(merged);
    expect(deriveLadderState(other)).toEqual(s);
    expect(s.bots[0].status).toBe("beaten");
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
