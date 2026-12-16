import { describe, expect, it } from "vitest";
import { CHESSCOM_ENGINE_MAP, chessComFor, engineEloFor } from "./scale";
import {
  STOCKFISH_MAX_ELO,
  STOCKFISH_MAX_UCI_ELO,
  STOCKFISH_MIN_ELO,
  STOCKFISH_MIN_UCI_ELO,
} from "./stockfishBot";

describe("chess.com and engine scales", () => {
  it("has an increasing map", () => {
    for (let i = 1; i < CHESSCOM_ENGINE_MAP.length; i++) {
      expect(CHESSCOM_ENGINE_MAP[i][0]).toBeGreaterThan(
        CHESSCOM_ENGINE_MAP[i - 1][0]
      );
      expect(CHESSCOM_ENGINE_MAP[i][1]).toBeGreaterThan(
        CHESSCOM_ENGINE_MAP[i - 1][1]
      );
    }
  });

  it("hits the anchors and interpolates between them", () => {
    for (const [chessCom, engine] of CHESSCOM_ENGINE_MAP) {
      expect(engineEloFor(chessCom)).toBe(engine);
      expect(chessComFor(engine)).toBe(chessCom);
    }
    // Halfway between [375, 600] and [1000, 1300].
    expect(engineEloFor(687.5)).toBe(950);
  });

  it("extends the end segments past the anchors", () => {
    expect(engineEloFor(50)).toBe(334);
    expect(engineEloFor(2880)).toBe(3400);
  });

  it("is monotone and its own inverse within rounding", () => {
    let last = -Infinity;
    for (let r = 100; r <= 2800; r += 25) {
      const e = engineEloFor(r);
      expect(e).toBeGreaterThan(last);
      last = e;
      expect(Math.abs(chessComFor(e) - r)).toBeLessThanOrEqual(1);
    }
  });

  it("reads the measured points within their error", () => {
    // Daro 600 (the old Pip) played like about chess.com 390, Daro 1300 like
    // 950, Daro 2000 like 1545 (play quality, docs/BOTS.md).
    expect(Math.abs(chessComFor(600) - 393)).toBeLessThan(100);
    expect(Math.abs(chessComFor(1300) - 948)).toBeLessThan(100);
    expect(Math.abs(chessComFor(2000) - 1545)).toBeLessThan(100);
  });

  it("gives Stockfish's UCI_Elo range as labels, rounded inwards", () => {
    expect(STOCKFISH_MIN_ELO).toBe(1020);
    expect(STOCKFISH_MAX_ELO).toBe(2670);
    expect(engineEloFor(STOCKFISH_MIN_ELO)).toBeGreaterThanOrEqual(
      STOCKFISH_MIN_UCI_ELO
    );
    expect(engineEloFor(STOCKFISH_MAX_ELO)).toBeLessThanOrEqual(
      STOCKFISH_MAX_UCI_ELO
    );
  });
});
