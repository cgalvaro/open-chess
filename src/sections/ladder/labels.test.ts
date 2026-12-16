import { describe, expect, it } from "vitest";
import { getLadderBot, LADDER } from "@/lib/bots";
import {
  botMarkPiece,
  favouriteLine,
  recordLine,
  recordWords,
  shortDate,
  signed,
  unlockHint,
} from "./labels";

describe("recordLine", () => {
  it("names a first game", () => {
    expect(recordLine({ wins: 0, draws: 0, losses: 0, games: 0 })).toBe(
      "No games against them yet"
    );
  });
  it("writes the record in words", () => {
    expect(recordLine({ wins: 2, draws: 1, losses: 1, games: 4 })).toBe(
      "Your record: 2 won, 1 drawn, 1 lost"
    );
  });
});

describe("small labels", () => {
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
