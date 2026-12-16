import { describe, expect, it } from "vitest";
import { DARO_MAX_ELO, DARO_MIN_ELO } from "@/lib/engines/daro";
import { LADDER, getLadderBot, ladderIndex } from "./ladder";
import { MAIA_ELO_MAP } from "./maiaBot";
import { chessComFor, engineEloFor } from "./scale";
import { STOCKFISH_MIN_ELO } from "./stockfishBot";

describe("ladder roster", () => {
  it("has eight to ten bots from about 600 to 2200, weakest first", () => {
    expect(LADDER.length).toBeGreaterThanOrEqual(8);
    expect(LADDER.length).toBeLessThanOrEqual(10);
    expect(LADDER[0].elo).toBeLessThanOrEqual(650);
    expect(LADDER[LADDER.length - 1].elo).toBeGreaterThanOrEqual(2150);
    for (let i = 1; i < LADDER.length; i++) {
      expect(LADDER[i].elo).toBeGreaterThan(LADDER[i - 1].elo);
    }
  });

  it("uses Daro at the bottom, Maia in the middle and Stockfish at the top", () => {
    const kinds = LADDER.map((b) => b.engine);
    const firstMaia = kinds.indexOf("maia");
    const lastMaia = kinds.lastIndexOf("maia");
    const firstStockfish = kinds.indexOf("stockfish");
    expect(kinds[0]).toBe("daro");
    expect(firstMaia).toBeGreaterThan(0);
    expect(firstStockfish).toBeGreaterThan(lastMaia);
    expect(kinds.slice(0, firstMaia).every((k) => k === "daro")).toBe(true);
    expect(kinds.slice(firstStockfish).every((k) => k === "stockfish")).toBe(
      true
    );
    // Maia-2 reaches about 1275 to 1635 on the engine scale (A15d), chess.com
    // 975 to 1230: its rungs stay inside that range plus 60 and Daro fills
    // the rest.
    const low = chessComFor(MAIA_ELO_MAP[0][0]);
    const high = chessComFor(1634);
    expect(low).toBeGreaterThan(950);
    expect(high).toBeLessThan(1260);
    for (const b of LADDER.filter((x) => x.engine === "maia")) {
      expect(b.elo).toBeGreaterThanOrEqual(low - 60);
      expect(b.elo).toBeLessThanOrEqual(high + 60);
    }
    expect(
      kinds.slice(firstMaia, lastMaia + 1).every((k) => k === "maia")
    ).toBe(true);
  });

  it("keeps every Elo inside its engine's range", () => {
    for (const b of LADDER) {
      if (b.engine === "daro") {
        expect(engineEloFor(b.elo)).toBeGreaterThanOrEqual(DARO_MIN_ELO);
        expect(engineEloFor(b.elo)).toBeLessThanOrEqual(DARO_MAX_ELO);
      }
      if (b.engine === "stockfish")
        expect(b.elo).toBeGreaterThanOrEqual(STOCKFISH_MIN_ELO);
    }
  });

  it("has unique ids, names and complete descriptions", () => {
    expect(new Set(LADDER.map((b) => b.id)).size).toBe(LADDER.length);
    expect(new Set(LADDER.map((b) => b.name)).size).toBe(LADDER.length);
    for (const b of LADDER) {
      expect(b.description.length).toBeGreaterThan(10);
      expect(b.habit.length).toBeGreaterThan(10);
      expect(b.description).not.toMatch(/\u2014/);
      expect(b.habit).not.toMatch(/\u2014/);
      expect(Object.keys(b.repertoire.white ?? {}).length).toBeGreaterThan(0);
      expect(Object.keys(b.repertoire.black ?? {}).length).toBeGreaterThan(0);
    }
  });

  it("labels the bots on the chess.com rapid scale", () => {
    // Re-anchored in C-elo (docs/BOTS.md, "Chess.com scale"): Pip's 600 now
    // plays Daro's engine level 852, which plays like chess.com 600; the level
    // it used to play (600) reads about chess.com 390.
    expect(LADDER.map((b) => [b.id, b.elo])).toEqual([
      ["pip", 600],
      ["mara", 800],
      ["theo", 900],
      ["ines", 1000],
      ["bruno", 1050],
      ["lucia", 1125],
      ["viktor", 1200],
      ["nadia", 1500],
      ["kasper", 1800],
      ["sable", 2200],
    ]);
    expect(engineEloFor(600)).toBe(852);
  });

  it("looks bots up by id", () => {
    expect(getLadderBot(LADDER[2].id)).toBe(LADDER[2]);
    expect(getLadderBot("nobody")).toBeUndefined();
    expect(ladderIndex(LADDER[3].id)).toBe(3);
  });
});
