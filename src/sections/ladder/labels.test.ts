import { describe, expect, it } from "vitest";
import { getLadderBot, LADDER } from "@/lib/bots";
import {
  botMarkPiece,
  favouriteLine,
  matchLine,
  nextGameNumber,
  recordWords,
  shortDate,
  signed,
  unlockHint,
} from "./labels";

describe("matchLine", () => {
  const m = (
    results: ("win" | "draw" | "loss")[],
    playerScore: number,
    botScore: number,
    phase: "regular" | "decider" = "regular"
  ) => ({ results, playerScore, botScore, phase });

  it("names a new match", () => {
    expect(matchLine(m([], 0, 0), "Pip")).toBe("New match");
  });
  it("says who leads, from either side", () => {
    expect(matchLine(m(["win"], 1, 0), "Pip")).toBe("You lead 1 to 0");
    expect(matchLine(m(["draw", "loss"], 0.5, 1.5), "Mara")).toBe(
      "Mara leads 1.5 to 0.5"
    );
  });
  it("says level and the decider", () => {
    expect(matchLine(m(["win", "loss"], 1, 1), "Pip")).toBe("Level at 1 to 1");
    expect(
      matchLine(m(["win", "loss", "draw"], 1.5, 1.5, "decider"), "Pip")
    ).toBe("Level at 1.5 to 1.5, the next game decides");
  });
});

describe("small labels", () => {
  it("counts the next game", () => {
    expect(nextGameNumber({ results: [] })).toBe(1);
    expect(nextGameNumber({ results: ["win", "draw"] })).toBe(3);
  });
  it("writes a record or nothing", () => {
    expect(recordWords({ wins: 0, draws: 0, losses: 0, games: 0 })).toBe(
      undefined
    );
    expect(recordWords({ wins: 2, draws: 1, losses: 0, games: 3 })).toBe(
      "2 won, 1 drawn, 0 lost"
    );
  });
  it("signs a change with a real minus", () => {
    expect(signed(33.6)).toBe("+34");
    expect(signed(-12.2)).toBe("−12");
    expect(signed(0.2)).toBe("±0");
  });
  it("writes short dates", () => {
    const now = new Date("2026-12-15T12:00:00");
    expect(shortDate("2026-12-03T10:00:00", now)).toBe("3 Dec");
    expect(shortDate("2025-01-09T10:00:00", now)).toBe("9 Jan 2025");
    expect(shortDate(undefined, now)).toBe("");
    expect(shortDate("nonsense", now)).toBe("");
  });
  it("gives every bot its own mark", () => {
    const marks = LADDER.map((b) => botMarkPiece(b.id));
    expect(new Set(marks).size).toBe(LADDER.length);
  });
  it("names what unlocks a bot", () => {
    expect(unlockHint(getLadderBot("pip"))).toBe("Unlocks after Pip");
    expect(unlockHint(undefined)).toBe("Open");
  });
});

describe("favouriteLine", () => {
  it("finds Pip's queen sortie as White", () => {
    const line = favouriteLine(getLadderBot("pip")!, "white")!;
    expect(line.name).toBe("Wayward Queen Attack");
    expect(line.san).toEqual(["e4", "e5", "Qh5", "Nc6"]);
    expect(line.lastMove).toEqual(["b8", "c6"]);
  });
  it("gives every bot a line for both colours", () => {
    for (const bot of LADDER) {
      for (const color of ["white", "black"] as const) {
        const line = favouriteLine(bot, color);
        expect(line, `${bot.id} ${color}`).toBeDefined();
        expect(line!.san.length).toBeGreaterThanOrEqual(4);
        expect(line!.san.length).toBeLessThanOrEqual(8);
      }
    }
  });
});
