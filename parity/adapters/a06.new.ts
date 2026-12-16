// Adapter for A06 (UCI engine wrapper), new implementation. Output shape
// follows parity/golden/a06.json; the scenarios are those of
// docs/cleanroom/specs/A06.md section 14.
import {
  createEngine,
  getEngineEntry,
  getRecommendedWorkersNb,
} from "../../src/lib/uci";
import type { UciEngine } from "../../src/lib/uci";
import { EngineName } from "../../src/types/enums";
import type { PositionEval } from "../../src/types/eval";
import {
  FakeWorkerLog,
  ReplayFn,
  installClock,
  installFakeWindow,
  loadEvals,
  loadGames,
  rawLines,
} from "../lib/common";
import {
  A06_AFTER_E4,
  A06_DEVICES,
  A06_MATED,
  A06_REVIEW,
  A06_START,
  a06InterplayReplay,
  a06NextMoveReplay,
} from "../lib/inputs";
import { SELECTED_REVIEW_GAMES } from "../lib/pipeline";

export const item = "a06";

export const sources = [
  "src/lib/uci/index.ts",
  "src/lib/uci/registry.ts",
  "src/lib/uci/support.ts",
  "src/lib/uci/devices.ts",
  "src/lib/uci/engine.ts",
];

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

const macrotask = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const waitUntil = async (check: () => boolean, what: string) => {
  for (let i = 0; i < 2000; i++) {
    if (check()) return;
    await macrotask();
  }
  throw new Error(`timed out waiting for ${what}`);
};

/** Silences console output while `fn` runs (the crash logs an error). */
const quietly = async <T>(fn: () => Promise<T>): Promise<T> => {
  const saved = { log: console.log, error: console.error, warn: console.warn };
  console.log = () => undefined;
  console.error = () => undefined;
  console.warn = () => undefined;
  try {
    return await fn();
  } finally {
    Object.assign(console, saved);
  }
};

const round9 = (v: number) => Math.round(v * 1e9) / 1e9;

const multiset = (log: FakeWorkerLog): [string, number][] => {
  const counts = new Map<string, number>();
  for (const commands of log.workers)
    for (const c of commands) counts.set(c, (counts.get(c) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) =>
    a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0
  );
};

// ---- reviews --------------------------------------------------------------

const reviewRun = async (gameId: string, workersNb: number) => {
  const game = loadGames().find((g) => g.id === gameId);
  if (!game) throw new Error(`no game ${gameId}`);
  const evals = loadEvals(gameId);
  const byFen = new Map<string, string[]>();
  game.fens.forEach((fen, i) => {
    if (!byFen.has(fen)) byFen.set(fen, rawLines(evals[i]));
  });
  const replay: ReplayFn = (fen) => byFen.get(fen);
  const fake = installFakeWindow(replay);
  const restoreClock = installClock(A06_REVIEW.clock, 0);
  try {
    const engine = await createEngine(EngineName.Stockfish18Lite);
    const progress: number[] = [];
    const result = await engine.evaluateGame({
      fens: game.fens,
      uciMoves: game.uci,
      depth: A06_REVIEW.depth,
      multiPv: A06_REVIEW.multiPv,
      workersNb,
      playersRatings: A06_REVIEW.playersRatings,
      setEvaluationProgress: (v) => progress.push(round9(v)),
    });
    const commands = fake.log.workers.map((c) => [...c]);
    const isReadyAfter = engine.getIsReady();
    engine.shutdown();
    const out: Record<string, unknown> = {
      workersCreated: fake.log.created.length,
      workerUrls: [...new Set(fake.log.created)],
      progress,
      isReadyAfter,
      result,
      afterShutdown: fake.log.workers.map((c) => c.slice(-2)),
    };
    if (workersNb === 1) out.transcript = commands[0];
    else
      out.multiset = multiset({ workers: commands, created: fake.log.created });
    return out;
  } finally {
    restoreClock();
    fake.restore();
  }
};

const reviews = async () => {
  const out: Record<string, unknown> = {};
  for (const id of SELECTED_REVIEW_GAMES) {
    out[id] = {
      oneWorker: await reviewRun(id, 1),
      fourWorkers: await reviewRun(id, 4),
    };
  }
  return out;
};

// ---- next move and live analysis --------------------------------------------

const nextMove = async () => {
  const fake = installFakeWindow(a06NextMoveReplay);
  try {
    const engine = await createEngine(EngineName.Stockfish18Lite);
    const steps: Record<string, unknown>[] = [];
    const sentSince = (from: number) => fake.log.workers[0].slice(from);
    const step = async (
      call: string,
      run: () => Promise<Record<string, unknown>>
    ) => {
      const from = fake.log.workers[0].length;
      const entry: Record<string, unknown> = { call };
      try {
        Object.assign(entry, await run());
      } catch (e) {
        entry.error = message(e);
      }
      entry.sent = sentSince(from);
      steps.push(entry);
    };
    const move =
      (
        elo: number,
        depth?: number,
        options?: { moveTimeMs?: number; moves?: string[] }
      ) =>
      async () => ({
        move: await engine.getEngineNextMove(A06_START, elo, depth, options),
      });
    await step("1500 default depth", move(1500));
    await step("same elo again", move(1500));
    await step("1800 movetime 300", move(1800, 16, { moveTimeMs: 300.4 }));
    await step(
      "2000 depth 12 with moves",
      move(2000, 12, { moves: ["e2e4", "e7e5"] })
    );
    await step("elo 1319", move(1319));
    await step("elo 3191", move(3191));
    await step("stopAllCurrentJobs when idle", async () => {
      await engine.stopAllCurrentJobs();
      return {};
    });
    await step("live analysis multiPv 2", async () => {
      let partialCalls = false;
      const result = await engine.evaluatePositionWithUpdate({
        fen: A06_START,
        depth: 10,
        multiPv: 2,
        setPartialEval: () => {
          partialCalls = true;
        },
      });
      return { result, partialCalls };
    });
    await step("live analysis multiPv 9", async () => ({
      result: await engine.evaluatePositionWithUpdate({
        fen: A06_START,
        depth: 10,
        multiPv: 9,
      }),
    }));

    engine.shutdown();
    const after: Record<string, unknown> = { call: "after shutdown" };
    try {
      after.result = await engine.evaluatePositionWithUpdate({
        fen: A06_START,
      });
    } catch (e) {
      after.error = message(e);
    }
    after.ready = engine.getIsReady();
    steps.push(after);
    return steps;
  } finally {
    fake.restore();
  }
};

// ---- interplay ----------------------------------------------------------------

const interplay = async () => {
  const fake = installFakeWindow(a06InterplayReplay);
  const { log, control } = fake;
  try {
    const engine = await createEngine(EngineName.Stockfish18Lite);
    const live = (fen: string): Promise<PositionEval> =>
      engine.evaluatePositionWithUpdate({ fen, depth: 9, multiPv: 2 });
    await live(A06_START);

    const out: Record<string, unknown> = {};
    const recordCase = async (
      name: string,
      run: () => Promise<Record<string, unknown>>
    ) => {
      const from = log.workers.map((c) => c.length);
      const data = await run();
      out[name] = {
        ...data,
        sent: log.workers.map((c, i) => c.slice(from[i] ?? 0)),
      };
    };
    /** Starts a live analysis of the start position and waits until its search is held. */
    const holdSearch = async (): Promise<{
      pending: Promise<PositionEval>;
    }> => {
      control.hold = true;
      const pending = live(A06_START);
      await waitUntil(() => control.held() > 0, "a held search");
      control.hold = false;
      return { pending };
    };

    await recordCase("overtaken", async () => {
      control.hold = true;
      const first = live(A06_START);
      await waitUntil(() => control.held() > 0, "a held search");
      out.firstHeld = control.held() === 1;
      control.hold = false;
      const second = live(A06_AFTER_E4);
      return { first: await first, second: await second };
    });

    await recordCase("nextMoveStopsAnalysis", async () => {
      const { pending } = await holdSearch();
      const nextMove = engine.getEngineNextMove(A06_START, 1500, 10);
      return { live: await pending, move: await nextMove };
    });

    await recordCase("noLegalMove", async () => ({
      move: (await engine.getEngineNextMove(A06_MATED, 1500, 10)) ?? null,
    }));

    await recordCase("stopDuringSearch", async () => {
      const { pending } = await holdSearch();
      await engine.stopAllCurrentJobs();
      await engine.stopAllCurrentJobs();
      return { result: await pending };
    });

    await recordCase("crash", async () => {
      const { pending } = await holdSearch();
      control.crash(0);
      const result = await pending;
      await waitUntil(
        () => log.workers.length >= 2 && log.workers[1].includes("ucinewgame"),
        "the replacement worker"
      );
      await macrotask();
      const after = await live(A06_AFTER_E4);
      return {
        result,
        after,
        workers: log.created.length,
        ready: engine.getIsReady(),
      };
    });

    await recordCase("reviewWhileReviewing", async () => {
      const params = {
        fens: [A06_START, A06_AFTER_E4],
        uciMoves: ["e2e4"],
        depth: 9,
        multiPv: 2,
      };
      const firstReview = engine.evaluateGame(params);
      let overlap: unknown;
      try {
        overlap = await engine.evaluateGame(params);
      } catch (e) {
        overlap = { throws: message(e) };
      }
      const result = await firstReview;
      return { overlap, positions: result.positions.length };
    });

    engine.shutdown();
    return out;
  } finally {
    fake.restore();
  }
};

// ---- registry and devices -------------------------------------------------------

const registry = async () => {
  const fake = installFakeWindow(() => undefined);
  try {
    const engine: UciEngine = await createEngine(EngineName.Stockfish18Lite);
    const data = {
      names: [engine.name],
      supported: getEngineEntry(engine.name).isSupported(),
      urls: [...fake.log.created],
      init: fake.log.workers.map((c) => [...c]),
    };
    engine.shutdown();
    return data;
  } finally {
    fake.restore();
  }
};

const recommendedWorkers = () =>
  A06_DEVICES.map((device) => {
    const fake = installFakeWindow(() => undefined, device);
    try {
      return [device, getRecommendedWorkersNb()];
    } finally {
      fake.restore();
    }
  });

export const run = async (): Promise<unknown> =>
  quietly(async () => ({
    reviews: await reviews(),
    nextMove: await nextMove(),
    interplay: await interplay(),
    registry: await registry(),
    recommendedWorkers: recommendedWorkers(),
  }));
