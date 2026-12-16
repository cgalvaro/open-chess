import { Chess } from "chess.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EngineName } from "@/types/enums";
import type { PositionEval } from "@/types/eval";
import { createEngine, UciEngine } from "./engine";
import { FakeEngineEnv, flush, installFakeEngine, waitUntil } from "./testing";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const AFTER_E4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
const AFTER_D4 = "rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1";
const AFTER_C4 = "rnbqkbnr/pppppppp/8/8/2P5/8/PP1PPPPP/RNBQKBNR b KQkq - 0 1";
const STARTUP = [
  "uci",
  "setoption name MultiPV value 3",
  "isready",
  "ucinewgame",
  "isready",
];
const NAME = EngineName.Stockfish18Lite;

/** FENs of a game played from the start position. */
const gameFens = (moves: string[], from = START) => {
  const chess = new Chess(from);
  const fens = [chess.fen()];
  for (const move of moves) {
    chess.move({
      from: move.slice(0, 2),
      to: move.slice(2, 4),
      promotion: move[4],
    });
    fens.push(chess.fen());
  }
  return fens;
};

let env: FakeEngineEnv;
let engine: UciEngine | null = null;

const start = async (options?: Parameters<typeof installFakeEngine>[0]) => {
  env = installFakeEngine(options);
  engine = await createEngine(NAME);
  return engine;
};

/** Starts a live analysis whose search is held until `stop`. */
const heldAnalysis = async (
  e: UciEngine,
  fen = START,
  setPartialEval?: (p: PositionEval) => void
) => {
  env.hold = true;
  const pending = e.evaluatePositionWithUpdate({
    fen,
    depth: 12,
    setPartialEval,
  });
  await waitUntil(() => env.workers.some((w) => w.held), "a held search");
  env.hold = false;
  return { pending };
};

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  engine?.shutdown();
  engine = null;
  env?.restore();
});

describe("createEngine and start-up", () => {
  it("starts one worker with the start-up sequence and is ready", async () => {
    const e = await start();
    expect(env.workers).toHaveLength(1);
    expect(env.workers[0].url).toBe(
      "/engines/stockfish-18/stockfish-18-lite-single.js"
    );
    expect(env.sent(0)).toEqual(STARTUP);
    expect(e.getIsReady()).toBe(true);
    expect(e.name).toBe(NAME);
    expect(env.violations).toEqual([]);
  });

  it("rejects when WebAssembly is missing, without creating a worker", async () => {
    env = installFakeEngine();
    vi.stubGlobal("WebAssembly", undefined);
    try {
      await expect(createEngine(NAME)).rejects.toThrow(
        "Stockfish 18 Lite is not supported"
      );
    } finally {
      vi.unstubAllGlobals();
    }
    expect(env.workers).toHaveLength(0);
  });

  it("rejects when the worker fails during its start-up", async () => {
    env = installFakeEngine({ failOnUci: () => true });
    await expect(createEngine(NAME)).rejects.toThrow();
    expect(env.workers[0].terminated).toBe(true);
  });

  it("shutdown sends quit and terminates the worker", async () => {
    const e = await start();
    e.shutdown();
    expect(env.sent(0)).toEqual([...STARTUP, "quit"]);
    expect(env.workers[0].terminated).toBe(true);
    expect(e.getIsReady()).toBe(false);
  });
});

describe("concurrency (R1 to R6)", () => {
  it("rapid live analyses: no command reaches a searching worker and only the last one searches", async () => {
    const e = await start();
    const { pending: a } = await heldAnalysis(e, START);
    const b = e.evaluatePositionWithUpdate({ fen: AFTER_E4, depth: 12 });
    const c = e.evaluatePositionWithUpdate({ fen: AFTER_D4, depth: 12 });
    const d = e.evaluatePositionWithUpdate({ fen: AFTER_C4, depth: 12 });
    const [ra, rb, rc, rd] = await Promise.all([a, b, c, d]);
    expect(ra).toEqual({ lines: [] });
    expect(rb).toEqual({ lines: [] });
    expect(rc).toEqual({ lines: [] });
    expect(rd.bestMove).toBe("e7e5");
    expect(env.sent(0, STARTUP.length)).toEqual([
      "isready",
      `position fen ${START}`,
      "go depth 12",
      "stop",
      "isready",
      "isready",
      "isready",
      `position fen ${AFTER_C4}`,
      "go depth 12",
    ]);
    expect(env.violations).toEqual([]);
  });

  it("a stopped search reports no lines and no partial update after the stop", async () => {
    const e = await start();
    const partials: PositionEval[] = [];
    const { pending } = await heldAnalysis(e, START, (p) => partials.push(p));
    env.workers[0].sendLines(["info depth 5 multipv 1 score cp 12 pv e2e4"]);
    await flush();
    expect(partials).toHaveLength(1);
    expect(partials[0].lines[0].cp).toBe(12);

    await e.stopAllCurrentJobs();
    expect(await pending).toEqual({ lines: [] });
    expect(partials).toHaveLength(1);
    expect(env.sent(0, STARTUP.length)).toEqual([
      "isready",
      `position fen ${START}`,
      "go depth 12",
      "stop",
      "isready",
    ]);
    expect(env.violations).toEqual([]);
  });

  it("throttles partial updates to one per 60 ms, the final line included", async () => {
    const e = await start();
    let now = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    const partials: PositionEval[] = [];
    const { pending } = await heldAnalysis(e, START, (p) => partials.push(p));
    const w = env.workers[0];
    const at = async (t: number, line: string) => {
      now = t;
      w.sendLines([line]);
      await flush();
    };
    await at(1000, "info depth 1 multipv 1 score cp 10 pv e2e4");
    await at(1030, "info depth 2 multipv 1 score cp 11 pv e2e4");
    await at(1059, "info depth 3 multipv 1 score cp 12 pv e2e4");
    await at(1060, "info depth 4 multipv 1 score cp 13 pv d2d4");
    await at(1100, "info depth 5 multipv 1 score cp 14 pv d2d4");
    await at(1120, "bestmove d2d4");
    const result = await pending;
    expect(partials.map((p) => p.lines[0].cp)).toEqual([10, 13, 14]);
    expect(partials[2].bestMove).toBe("d2d4");
    expect(result).toEqual(partials[2]);
  });

  it("stop when idle sends one isready per worker", async () => {
    const e = await start();
    await e.stopAllCurrentJobs();
    expect(env.sent(0, STARTUP.length)).toEqual(["isready"]);
  });

  it("stop while searching sends stop, then isready after the bestmove", async () => {
    const e = await start();
    const { pending } = await heldAnalysis(e);
    await e.stopAllCurrentJobs();
    await e.stopAllCurrentJobs();
    expect(await pending).toEqual({ lines: [] });
    expect(env.sent(0, STARTUP.length)).toEqual([
      "isready",
      `position fen ${START}`,
      "go depth 12",
      "stop",
      "isready",
      "isready",
    ]);
    expect(env.violations).toEqual([]);
  });

  it("a next move overtaken before its search rejects and sends no position", async () => {
    const e = await start();
    const { pending } = await heldAnalysis(e);
    const move = e.getEngineNextMove(START, 1500);
    const later = e.evaluatePositionWithUpdate({ fen: AFTER_E4, depth: 12 });
    await expect(move).rejects.toThrow("Engine request was stopped");
    expect(await pending).toEqual({ lines: [] });
    expect((await later).bestMove).toBe("e7e5");
    const positions = env
      .sent(0, STARTUP.length)
      .filter((c) => c.startsWith("position"));
    expect(positions).toEqual([
      `position fen ${START}`,
      `position fen ${AFTER_E4}`,
    ]);
    expect(env.violations).toEqual([]);
  });

  it("a next move stopped during its search rejects 'No move found'", async () => {
    const e = await start();
    env.hold = true;
    const move = e.getEngineNextMove(START, 1500, 10);
    await waitUntil(() => env.workers[0].held, "a held search");
    env.hold = false;
    await e.stopAllCurrentJobs();
    await expect(move).rejects.toThrow("No move found");
  });

  it("a live analysis stops the running next move", async () => {
    const e = await start();
    env.hold = true;
    const move = e.getEngineNextMove(START, 1500, 10);
    await waitUntil(() => env.workers[0].held, "a held search");
    env.hold = false;
    const live = e.evaluatePositionWithUpdate({ fen: AFTER_E4, depth: 9 });
    await expect(move).rejects.toThrow("No move found");
    expect((await live).bestMove).toBe("e7e5");
    expect(env.violations).toEqual([]);
  });
});

describe("next move", () => {
  it("sends the Elo options once, the position and the search", async () => {
    const e = await start();
    expect(await e.getEngineNextMove(START, 1500)).toBe("e2e4");
    expect(env.sent(0, STARTUP.length)).toEqual([
      "isready",
      "setoption name UCI_LimitStrength value true",
      "setoption name UCI_Elo value 1500",
      "isready",
      `position fen ${START}`,
      "go depth 16",
    ]);
    const from = env.workers[0].commands.length;
    expect(await e.getEngineNextMove(START, 1500)).toBe("e2e4");
    expect(env.sent(0, from)).toEqual([
      "isready",
      `position fen ${START}`,
      "go depth 16",
    ]);
  });

  it("validates the Elo and keeps the current value", async () => {
    const e = await start();
    await e.getEngineNextMove(START, 2000);
    for (const elo of [1319, 3191, Number.NaN]) {
      const from = env.workers[0].commands.length;
      await expect(e.getEngineNextMove(START, elo)).rejects.toThrow(
        `Invalid Elo value : ${elo}`
      );
      expect(env.sent(0, from)).toEqual(["isready"]);
    }
    const from = env.workers[0].commands.length;
    await e.getEngineNextMove(START, 2000);
    expect(env.sent(0, from)).not.toContain(
      "setoption name UCI_Elo value 2000"
    );
    // The bounds themselves are valid.
    await expect(e.getEngineNextMove(START, 1320)).resolves.toBe("e2e4");
    await expect(e.getEngineNextMove(START, 3190)).resolves.toBe("e2e4");
  });

  it("rounds the move time with a minimum of 1 and falls back to depth for 0", async () => {
    const e = await start();
    const goFor = async (moveTimeMs: number | undefined, depth?: number) => {
      const from = env.workers[0].commands.length;
      await e.getEngineNextMove(START, 1500, depth, { moveTimeMs });
      return env.sent(0, from).at(-1);
    };
    expect(await goFor(300.4)).toBe("go movetime 300");
    expect(await goFor(300.5)).toBe("go movetime 301");
    expect(await goFor(0.2)).toBe("go movetime 1");
    expect(await goFor(-50)).toBe("go movetime 1");
    expect(await goFor(0)).toBe("go depth 16");
    expect(await goFor(undefined, 12)).toBe("go depth 12");
  });

  it("appends the moves to the position", async () => {
    const e = await start();
    let from = env.workers[0].commands.length;
    await e.getEngineNextMove(START, 1500, 12, { moves: ["e2e4", "e7e5"] });
    expect(env.sent(0, from).slice(-2)).toEqual([
      `position fen ${START} moves e2e4 e7e5`,
      "go depth 12",
    ]);
    from = env.workers[0].commands.length;
    await e.getEngineNextMove(START, 1500, 12, { moves: [] });
    expect(env.sent(0, from).slice(-2)).toEqual([
      `position fen ${START}`,
      "go depth 12",
    ]);
  });

  it("resolves undefined on bestmove (none) and returns the move as printed", async () => {
    const e = await start({
      search: ({ fen }) =>
        fen === START ? ["bestmove e1g1 ponder e8g8"] : ["bestmove (none)"],
    });
    expect(await e.getEngineNextMove(AFTER_E4, 1500, 10)).toBeUndefined();
    expect(await e.getEngineNextMove(START, 1500, 10)).toBe("e1g1");
  });

  it("rejects 'No move found' when the bestmove line has no move", async () => {
    const e = await start({ search: () => ["bestmove"] });
    await expect(e.getEngineNextMove(START, 1500)).rejects.toThrow(
      "No move found"
    );
  });
});

describe("live analysis", () => {
  it("changes MultiPV once, then searches", async () => {
    const e = await start({
      search: () => [
        "info depth 8 multipv 1 score cp 15 pv e2e4",
        "bestmove e2e4",
      ],
    });
    let partialCalls = 0;
    const result = await e.evaluatePositionWithUpdate({
      fen: START,
      depth: 10,
      multiPv: 2,
      setPartialEval: () => partialCalls++,
    });
    expect(result).toEqual({
      bestMove: "e2e4",
      lines: [{ pv: ["e2e4"], cp: 15, depth: 8, multiPv: 1 }],
    });
    expect(partialCalls).toBeGreaterThan(0);
    expect(env.sent(0, STARTUP.length)).toEqual([
      "isready",
      "setoption name MultiPV value 2",
      "isready",
      `position fen ${START}`,
      "go depth 10",
    ]);
    const from = env.workers[0].commands.length;
    await e.evaluatePositionWithUpdate({ fen: START, multiPv: 2 });
    expect(env.sent(0, from)).toEqual([
      "isready",
      `position fen ${START}`,
      "go depth 16",
    ]);
  });

  it("uses the current MultiPV by default and validates a new one", async () => {
    const e = await start();
    for (const multiPv of [1, 7, 9, Number.NaN]) {
      const from = env.workers[0].commands.length;
      await expect(
        e.evaluatePositionWithUpdate({ fen: START, multiPv })
      ).rejects.toThrow(`Invalid MultiPV value : ${multiPv}`);
      expect(env.sent(0, from)).toEqual(["isready"]);
    }
    const from = env.workers[0].commands.length;
    await e.evaluatePositionWithUpdate({ fen: START });
    expect(env.sent(0, from)).toEqual([
      "isready",
      `position fen ${START}`,
      "go depth 16",
    ]);
    await e.evaluatePositionWithUpdate({ fen: START, multiPv: 6 });
    expect(env.workers[0].commands).toContain("setoption name MultiPV value 6");
  });
});

describe("crash and restart", () => {
  it("replaces a crashed worker, re-configured, and runs the next request on it", async () => {
    const e = await start();
    await e.getEngineNextMove(START, 1800, 10);
    await e.evaluatePositionWithUpdate({ fen: START, depth: 9, multiPv: 4 });
    const { pending } = await heldAnalysis(e);
    env.workers[0].crash();
    expect(await pending).toEqual({ lines: [] });
    await waitUntil(
      () =>
        env.workers.length === 2 &&
        env.workers[1].commands.includes("ucinewgame"),
      "the replacement"
    );
    await flush();
    expect(console.error).toHaveBeenCalledTimes(1);
    expect(env.workers[0].preventDefaultCalls).toBe(1);
    expect(env.workers[0].commands.at(-1)).toBe("quit");
    expect(env.workers[0].terminated).toBe(true);
    expect(env.sent(1)).toEqual([
      "uci",
      "setoption name MultiPV value 4",
      "isready",
      "setoption name UCI_LimitStrength value true",
      "setoption name UCI_Elo value 1800",
      "isready",
      "ucinewgame",
      "isready",
    ]);
    expect(e.getIsReady()).toBe(true);

    const after = await e.evaluatePositionWithUpdate({
      fen: AFTER_E4,
      depth: 9,
    });
    expect(after.bestMove).toBe("e7e5");
    expect(env.sent(1, 8)).toEqual([
      "isready",
      `position fen ${AFTER_E4}`,
      "go depth 9",
    ]);
    expect(env.workers).toHaveLength(2);
    expect(env.violations).toEqual([]);
  });

  it("ignores a second error from the crashed worker", async () => {
    const e = await start();
    const { pending } = await heldAnalysis(e);
    env.workers[0].crash();
    await pending;
    (env.workers[0] as unknown as { onerror: (ev: unknown) => void }).onerror({
      message: "again",
      preventDefault: () => undefined,
    });
    await waitUntil(
      () => e.getIsReady() && env.workers.length === 2,
      "restart"
    );
    await flush();
    expect(env.workers).toHaveLength(2);
    expect(console.error).toHaveBeenCalledTimes(1);
  });

  it("shuts the engine down when the replacement cannot start", async () => {
    const e = await start({ failOnUci: (i) => i > 0 });
    const { pending } = await heldAnalysis(e);
    env.workers[0].crash();
    expect(await pending).toEqual({ lines: [] });
    await waitUntil(() => !e.getIsReady(), "the shutdown");
    expect(env.workers[1].terminated).toBe(true);
    await expect(e.evaluatePositionWithUpdate({ fen: START })).rejects.toThrow(
      `${NAME} is not ready`
    );
  });

  it("does not start a replacement after a shutdown", async () => {
    const e = await start({ manualUci: (i) => i > 0 });
    const { pending } = await heldAnalysis(e);
    env.workers[0].crash();
    await pending;
    await waitUntil(() => env.workers.length === 2, "the replacement");
    e.shutdown();
    env.workers[1].answerUci();
    await flush();
    expect(env.workers[1].terminated).toBe(true);
    expect(env.workers[1].commands).toEqual(["uci", "quit"]);
    expect(e.getIsReady()).toBe(false);
    expect(env.workers).toHaveLength(2);
  });
});

describe("shutdown", () => {
  it("settles every pending request and refuses later ones", async () => {
    const e = await start();
    const { pending: held } = await heldAnalysis(e);
    const waitingLive = e.evaluatePositionWithUpdate({ fen: AFTER_E4 });
    const waitingMove = e.getEngineNextMove(AFTER_E4, 1500);
    const stop = e.stopAllCurrentJobs();
    e.shutdown();
    expect(await held).toEqual({ lines: [] });
    expect(await waitingLive).toEqual({ lines: [] });
    await expect(waitingMove).rejects.toThrow("Engine request was stopped");
    await expect(stop).resolves.toBeUndefined();
    expect(env.workers[0].commands.at(-1)).toBe("quit");
    expect(env.workers[0].terminated).toBe(true);
    expect(e.getIsReady()).toBe(false);

    const count = env.workers[0].commands.length;
    await expect(e.evaluatePositionWithUpdate({ fen: START })).rejects.toThrow(
      `${NAME} is not ready`
    );
    await expect(e.getEngineNextMove(START, 1500)).rejects.toThrow(
      `${NAME} is not ready`
    );
    await expect(
      e.evaluateGame({ fens: [START], uciMoves: [] })
    ).rejects.toThrow(`${NAME} is not ready`);
    await expect(e.stopAllCurrentJobs()).resolves.toBeUndefined();
    expect(env.workers[0].commands).toHaveLength(count);
    expect(env.violations).toEqual([]);
  });
});

describe("review", () => {
  // Fool's mate: White is mated after the last move.
  const FOOLS = ["f2f3", "e7e5", "g2g4", "d8h4"];
  // Scholar's mate: Black is mated after the last move.
  const SCHOLARS = ["e2e4", "e7e5", "d1h5", "b8c6", "f1c4", "g8f6", "h5f7"];

  it("reviews with one worker: start, searches in order, terminal positions, progress and result", async () => {
    const e = await start();
    const fens = gameFens(FOOLS);
    const progress: number[] = [];
    const result = await e.evaluateGame({
      fens,
      uciMoves: FOOLS,
      depth: 14,
      setEvaluationProgress: (v) => progress.push(v),
      playersRatings: { white: 1500, black: 1400 },
    });

    expect(env.sent(0, STARTUP.length)).toEqual([
      "ucinewgame",
      "isready",
      ...fens
        .slice(0, 4)
        .flatMap((fen) => [`position fen ${fen}`, "go depth 14"]),
    ]);
    const n = fens.length;
    expect(progress[0]).toBe(1);
    expect(progress).toHaveLength(n + 1);
    progress.slice(1).forEach((value, i) => {
      expect(value).toBeCloseTo(99 - 99 * Math.exp((-4 * (i + 1)) / n), 12);
    });
    expect(progress.at(-1)).toBeCloseTo(97.18675175, 8);

    expect(Object.keys(result)).toEqual([
      "positions",
      "estimatedElo",
      "accuracy",
      "settings",
    ]);
    expect(Object.keys(result.settings)).toEqual([
      "engine",
      "date",
      "depth",
      "multiPv",
    ]);
    expect(result.settings).toMatchObject({
      engine: NAME,
      depth: 14,
      multiPv: 3,
    });
    expect(Number.isNaN(Date.parse(result.settings.date))).toBe(false);
    expect(result.positions).toHaveLength(n);
    const last = result.positions[n - 1];
    expect(last.bestMove).toBeUndefined();
    expect(JSON.stringify(last.lines)).toBe(
      '[{"pv":[],"depth":0,"multiPv":1,"mate":-1}]'
    );
    expect(e.getIsReady()).toBe(true);
    expect(env.violations).toEqual([]);
  });

  it("builds the Black-mated and stalemate positions without searching", async () => {
    const e = await start();
    const fens = gameFens(SCHOLARS);
    const result = await e.evaluateGame({ fens, uciMoves: SCHOLARS });
    expect(JSON.stringify(result.positions.at(-1)?.lines)).toBe(
      '[{"pv":[],"depth":0,"multiPv":1,"mate":1}]'
    );
    const searches = env.workers[0].commands.filter((c) => c.startsWith("go"));
    expect(searches).toEqual(Array(fens.length - 1).fill("go depth 16"));

    const stalemateGame = gameFens(["f1f7"], "7k/8/6K1/8/8/8/8/5Q2 w - - 0 1");
    expect(new Chess(stalemateGame[1]).isStalemate()).toBe(true);
    const from = env.workers[0].commands.length;
    const stale = await e.evaluateGame({
      fens: stalemateGame,
      uciMoves: ["f1f7"],
    });
    expect(JSON.stringify(stale.positions[1].lines)).toBe(
      '[{"pv":[],"depth":0,"multiPv":1,"cp":0}]'
    );
    expect(env.sent(0, from).filter((c) => c.startsWith("position"))).toEqual([
      `position fen ${stalemateGame[0]}`,
    ]);
  });

  it("starts extra workers for the review and stops them afterwards", async () => {
    const e = await start();
    const moves = ["e2e4", "e7e5", "g1f3", "b8c6", "f1b5", "a7a6"];
    const fens = gameFens(moves);
    const result = await e.evaluateGame({
      fens,
      uciMoves: moves,
      workersNb: 3,
      multiPv: 2,
    });
    expect(result.positions).toHaveLength(fens.length);
    expect(env.workers).toHaveLength(3);
    for (const w of env.workers.slice(1)) {
      expect(w.commands.slice(0, 5)).toEqual([
        "uci",
        "setoption name MultiPV value 2",
        "isready",
        "ucinewgame",
        "isready",
      ]);
      expect(w.commands.at(-1)).toBe("quit");
      expect(w.terminated).toBe(true);
    }
    expect(env.workers[0].terminated).toBe(false);
    const positions = env.workers.flatMap((w) =>
      w.commands.filter((c) => c.startsWith("position"))
    );
    expect(positions.sort()).toEqual(
      fens.map((f) => `position fen ${f}`).sort()
    );
    expect(e.getIsReady()).toBe(true);

    const from = env.workers[0].commands.length;
    await e.evaluatePositionWithUpdate({ fen: START });
    expect(env.sent(0, from)).toEqual([
      "isready",
      `position fen ${START}`,
      "go depth 16",
    ]);
    expect(env.violations).toEqual([]);
  });

  it("refuses other requests while reviewing", async () => {
    const e = await start();
    env.hold = true;
    const review = e.evaluateGame({
      fens: [START, AFTER_E4],
      uciMoves: ["e2e4"],
    });
    expect(e.getIsReady()).toBe(false);
    await expect(
      e.evaluateGame({ fens: [START, AFTER_E4], uciMoves: ["e2e4"] })
    ).rejects.toThrow(`${NAME} is not ready`);
    await expect(e.evaluatePositionWithUpdate({ fen: START })).rejects.toThrow(
      `${NAME} is not ready`
    );
    await expect(e.getEngineNextMove(START, 1500)).rejects.toThrow(
      `${NAME} is not ready`
    );
    await waitUntil(() => env.workers[0].held, "a held search");
    env.hold = false;
    env.workers[0].sendLines([
      "info depth 10 multipv 1 score cp 30 pv e2e4",
      "bestmove e2e4",
    ]);
    expect((await review).positions).toHaveLength(2);
    expect(e.getIsReady()).toBe(true);
  });

  it("is ready again after a failed validation (decision Q3)", async () => {
    const e = await start();
    await expect(
      e.evaluateGame({
        fens: [START, AFTER_E4],
        uciMoves: ["e2e4"],
        workersNb: 0,
      })
    ).rejects.toThrow(
      "Number of workers must be greater than 0, got 0 instead"
    );
    expect(e.getIsReady()).toBe(true);
    await expect(
      e.evaluateGame({
        fens: [START, AFTER_E4],
        uciMoves: ["e2e4"],
        multiPv: 8,
      })
    ).rejects.toThrow("Invalid MultiPV value : 8");
    expect(e.getIsReady()).toBe(true);
    const result = await e.evaluateGame({
      fens: [START, AFTER_E4],
      uciMoves: ["e2e4"],
    });
    expect(result.positions).toHaveLength(2);
  });

  it("a shutdown during a review ends it without starting a worker (decision Q3)", async () => {
    const e = await start();
    env.hold = true;
    const review = e.evaluateGame({
      fens: [START, AFTER_E4],
      uciMoves: ["e2e4"],
    });
    await waitUntil(() => env.workers[0].held, "a held search");
    e.shutdown();
    await expect(review).rejects.toThrow();
    await flush();
    expect(env.workers).toHaveLength(1);
    expect(e.getIsReady()).toBe(false);
  });

  it("a shutdown while extra workers start ends the review and kills them (decision Q3)", async () => {
    const e = await start({ manualUci: (i) => i > 0 });
    const review = e.evaluateGame({
      fens: [START, AFTER_E4],
      uciMoves: ["e2e4"],
      workersNb: 3,
    });
    await waitUntil(() => env.workers.length === 3, "the extra workers");
    e.shutdown();
    await expect(review).rejects.toThrow();
    for (const w of env.workers.slice(1)) w.answerUci();
    await flush();
    expect(env.workers).toHaveLength(3);
    expect(env.workers.every((w) => w.terminated)).toBe(true);
    expect(e.getIsReady()).toBe(false);
  });

  it("a stop during a review leaves the engine ready", async () => {
    const e = await start();
    env.hold = true;
    const review = e.evaluateGame({
      fens: [START, AFTER_E4],
      uciMoves: ["e2e4"],
    });
    await waitUntil(() => env.workers[0].held, "a held search");
    env.hold = false;
    await e.stopAllCurrentJobs();
    await review.catch(() => undefined);
    expect(e.getIsReady()).toBe(true);
    expect(env.violations).toEqual([]);
  });
});
