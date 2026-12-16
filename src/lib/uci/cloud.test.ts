import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EngineName } from "@/types/enums";
import type { PositionEval } from "@/types/eval";
import { createEngine, UciEngine } from "./engine";
import { FakeEngineEnv, flush, installFakeEngine } from "./testing";

const cloud = vi.hoisted(() => ({
  answer: (): Promise<PositionEval> =>
    Promise.resolve({ bestMove: "", lines: [] }),
  calls: [] as [string, number | undefined][],
}));

vi.mock("@/lib/lichess", () => ({
  getLichessEval: (fen: string, multiPv?: number) => {
    cloud.calls.push([fen, multiPv]);
    return cloud.answer();
  },
}));

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const AFTER_E4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
const STARTUP_LENGTH = 5;

const cloudEval = (depth: number, count: number): PositionEval => ({
  bestMove: "e2e4",
  lines: Array.from({ length: count }, (_, i) => ({
    pv: ["e2e4"],
    cp: 20 - i,
    depth,
    multiPv: i + 1,
  })),
});

let env: FakeEngineEnv;
let engine: UciEngine;

beforeEach(async () => {
  cloud.calls = [];
  env = installFakeEngine();
  engine = await createEngine(EngineName.Stockfish18Lite);
});

afterEach(() => {
  engine.shutdown();
  env.restore();
});

describe("cloud evaluation in a live analysis", () => {
  it("uses a deep enough cloud answer without searching", async () => {
    const answer = cloudEval(30, 3);
    cloud.answer = () => Promise.resolve(answer);
    const partials: PositionEval[] = [];
    const result = await engine.evaluatePositionWithUpdate({
      fen: START,
      depth: 20,
      setPartialEval: (p) => partials.push(p),
    });
    expect(cloud.calls).toEqual([[START, 3]]);
    expect(result).toBe(answer);
    expect(partials).toEqual([answer]);
    expect(env.sent(0, STARTUP_LENGTH)).toEqual(["isready"]);
  });

  it("searches when the cloud answer is too shallow or has too few lines", async () => {
    cloud.answer = () => Promise.resolve(cloudEval(10, 3));
    await engine.evaluatePositionWithUpdate({ fen: START, depth: 20 });
    cloud.answer = () => Promise.resolve(cloudEval(30, 2));
    await engine.evaluatePositionWithUpdate({ fen: START, depth: 20 });
    expect(
      env.sent(0, STARTUP_LENGTH).filter((c) => c.startsWith("go"))
    ).toEqual(["go depth 20", "go depth 20"]);
  });

  it("an analysis overtaken while waiting for the cloud sends nothing", async () => {
    let release: (value: PositionEval) => void = () => undefined;
    cloud.answer = () =>
      new Promise<PositionEval>((resolve) => {
        release = resolve;
      });
    const first = engine.evaluatePositionWithUpdate({ fen: START, depth: 12 });
    await flush();
    const firstRelease = release;
    cloud.answer = () => Promise.resolve({ bestMove: "", lines: [] });
    const second = engine.evaluatePositionWithUpdate({
      fen: AFTER_E4,
      depth: 12,
    });
    await flush();
    firstRelease(cloudEval(30, 3));
    expect(await first).toEqual({ lines: [] });
    expect((await second).bestMove).toBe("e7e5");
    expect(env.sent(0, STARTUP_LENGTH)).toEqual([
      "isready",
      "isready",
      `position fen ${AFTER_E4}`,
      "go depth 12",
    ]);
  });
});
