import { describe, expect, it } from "vitest";
import {
  DEFAULT_ENGINE,
  ENGINE_LABELS,
  normalizeEngineName,
  normalizePieceSet,
  PIECE_SETS,
} from "./constants";
import { board } from "./theme/tokens";
import { EngineName } from "./types/enums";

describe("normalizeEngineName", () => {
  it("keeps the engine that exists", () => {
    expect(normalizeEngineName("stockfish_18_lite")).toBe(
      EngineName.Stockfish18Lite
    );
  });

  it("falls back to Stockfish 18 Lite for every removed engine", () => {
    for (const removed of [
      "stockfish_18",
      "stockfish_17_1",
      "stockfish_17_1_lite",
      "stockfish_17",
      "stockfish_17_lite",
      "stockfish_16_1",
      "stockfish_16_1_lite",
      "stockfish_16_nnue",
      "stockfish_16",
      "stockfish_11",
    ]) {
      expect(normalizeEngineName(removed)).toBe(EngineName.Stockfish18Lite);
    }
  });

  it("falls back on unreadable stored values", () => {
    for (const bad of [undefined, null, 0, "", {}, "toString", "constructor"]) {
      expect(normalizeEngineName(bad)).toBe(DEFAULT_ENGINE);
    }
    expect(DEFAULT_ENGINE).toBe(EngineName.Stockfish18Lite);
    expect(ENGINE_LABELS[normalizeEngineName("stockfish_11")].small).toBe(
      "Stockfish 18 Lite"
    );
  });
});

describe("normalizePieceSet", () => {
  it("keeps every set that exists", () => {
    for (const set of PIECE_SETS) expect(normalizePieceSet(set)).toBe(set);
  });

  it("falls back to the house set for removed or unknown values", () => {
    for (const gone of ["cburnett", "merida", "chicago", "", null, 3])
      expect(normalizePieceSet(gone)).toBe(board.pieceSet);
    expect(PIECE_SETS).toContain(board.pieceSet);
  });
});
