import { describe, expect, it, vi } from "vitest";
import { createRng } from "@/lib/rng";
import {
  createThinkingModel,
  humanDelayMs,
  instantThinking,
  positionComplexity,
  waitHumanDelay,
} from "./thinking";
import { BotAbortedError } from "./types";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const SHARP =
  "r1bq1rk1/pp2bppp/2n1pn2/3p4/2PP4/2N1PN2/PP1B1PPP/R2QKB1R w KQ - 0 9";
const KINGS = "8/8/4k3/8/8/4K3/8/8 w - - 0 60";

const average = (fn: (seed: number) => number) => {
  let s = 0;
  for (let i = 0; i < 200; i++) s += fn(i);
  return s / 200;
};

describe("humanDelayMs", () => {
  it("is short for forced and book moves, longer for engine moves", () => {
    const forced = average((i) =>
      humanDelayMs({ fen: KINGS, source: "forced", ply: 80, rng: createRng(i) })
    );
    const book = average((i) =>
      humanDelayMs({ fen: START, source: "book", ply: 4, rng: createRng(i) })
    );
    const engine = average((i) =>
      humanDelayMs({ fen: SHARP, source: "engine", ply: 30, rng: createRng(i) })
    );
    expect(forced).toBeLessThan(700);
    expect(book).toBeLessThan(1500);
    expect(engine).toBeGreaterThan(book);
  });

  it("thinks less when one move is obvious", () => {
    const ctx = (topProbability: number, i: number) =>
      humanDelayMs({
        fen: SHARP,
        source: "engine",
        ply: 30,
        topProbability,
        rng: createRng(i),
      });
    expect(average((i) => ctx(0.9, i))).toBeLessThan(
      average((i) => ctx(0.2, i))
    );
  });

  it("stays within bounds and scales with pace", () => {
    for (let i = 0; i < 300; i++) {
      const ms = humanDelayMs(
        { fen: SHARP, source: "engine", ply: 40, rng: createRng(i) },
        { minMs: 400, maxMs: 2000, pace: 3 }
      );
      expect(ms).toBeGreaterThanOrEqual(400);
      expect(ms).toBeLessThanOrEqual(2000);
    }
  });

  it("rates complexity between 0 and 1", () => {
    expect(positionComplexity(KINGS)).toBeLessThan(positionComplexity(SHARP));
    expect(positionComplexity(SHARP)).toBeLessThanOrEqual(1);
  });
});

describe("waitHumanDelay", () => {
  it("counts compute time already spent", async () => {
    const sleep = vi.fn(async () => undefined);
    const model = { delayFor: () => 1000, sleep };
    const total = await waitHumanDelay(
      model,
      { fen: START, source: "engine", ply: 0, rng: createRng(1) },
      0,
      undefined,
      () => 300
    );
    expect(sleep).toHaveBeenCalledWith(700, undefined);
    expect(total).toBe(1000);
  });

  it("never waits when the engine was slower than the delay", async () => {
    const sleep = vi.fn(async () => undefined);
    const total = await waitHumanDelay(
      { delayFor: () => 500, sleep },
      { fen: START, source: "engine", ply: 0, rng: createRng(1) },
      0,
      undefined,
      () => 1200
    );
    expect(sleep).toHaveBeenCalledWith(0, undefined);
    expect(total).toBe(1200);
  });

  it("real sleep can be aborted", async () => {
    vi.useFakeTimers();
    try {
      const model = createThinkingModel();
      const controller = new AbortController();
      const p = model.sleep(5000, controller.signal);
      controller.abort();
      await expect(p).rejects.toBeInstanceOf(BotAbortedError);
    } finally {
      vi.useRealTimers();
    }
  });

  it("instant thinking resolves at once", async () => {
    const model = instantThinking();
    await expect(model.sleep(10_000)).resolves.toBeUndefined();
  });
});
