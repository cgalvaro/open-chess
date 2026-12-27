import { describe, expect, it, vi } from "vitest";
import type { GameEval } from "@/types/eval";
import { createReviewer, type ReviewerDeps, type ReviewJob } from "./reviewer";

const EVAL = { positions: [] } as unknown as GameEval;
const job = (id: number): ReviewJob => ({ id, label: `Game ${id}` });
const settle = async () => {
  for (let i = 0; i < 40; i++) await Promise.resolve();
};

/** A desk with a few games and an engine whose reviews end when told. */
const setup = (ids: number[], over: Partial<ReviewerDeps> = {}) => {
  const left = new Set(ids);
  const saved: number[] = [];
  const pending: { id: number; end: (e?: Error) => void }[] = [];
  const shutdown = vi.fn();
  const createEngine = vi.fn(async () => {
    const mine: ((e: Error) => void)[] = [];
    return {
      review: (j: ReviewJob) =>
        new Promise<GameEval>((resolve, reject) => {
          mine.push(reject);
          pending.push({
            id: j.id,
            end: (e) => (e ? reject(e) : resolve(EVAL)),
          });
        }),
      shutdown: () => {
        shutdown();
        for (const reject of mine) reject(new Error("shut down"));
      },
    };
  });
  const reviewer = createReviewer({
    loadJobs: async () => [...left].map(job),
    createEngine,
    save: async (id) => {
      saved.push(id);
      left.delete(id);
    },
    withLock: async (work) => {
      await work();
      return true;
    },
    ...over,
  });
  return { reviewer, saved, pending, shutdown, createEngine };
};

describe("the background reviewer", () => {
  it("reviews every game in order with one engine, then gives it back", async () => {
    const t = setup([3, 2, 1]);
    t.reviewer.start();
    await settle();
    expect(t.reviewer.getStatus()).toMatchObject({
      state: "running",
      total: 3,
      done: 0,
      current: { id: 3 },
    });
    for (let i = 0; i < 3; i++) {
      t.pending[i].end();
      await settle();
    }
    expect(t.saved).toEqual([3, 2, 1]);
    expect(t.createEngine).toHaveBeenCalledTimes(1);
    expect(t.shutdown).toHaveBeenCalledTimes(1);
    expect(t.reviewer.getStatus()).toMatchObject({ state: "idle", done: 3 });
  });

  it("drops the game in hand when paused and takes it up again", async () => {
    const t = setup([1, 2]);
    t.reviewer.start();
    await settle();
    t.reviewer.setPaused(true);
    await settle();
    expect(t.shutdown).toHaveBeenCalledTimes(1);
    expect(t.saved).toEqual([]);
    expect(t.reviewer.getStatus().state).toBe("paused");
    t.reviewer.setPaused(false);
    await settle();
    expect(t.pending.map((p) => p.id)).toEqual([1, 1]);
    t.pending[1].end();
    await settle();
    expect(t.saved).toEqual([1]);
    expect(t.reviewer.getStatus().failed).toBe(0);
  });

  it("stops at once and saves nothing half done", async () => {
    const t = setup([1, 2]);
    t.reviewer.start();
    await settle();
    t.reviewer.stop();
    await settle();
    expect(t.saved).toEqual([]);
    expect(t.reviewer.getStatus().state).toBe("idle");
    expect(t.pending).toHaveLength(1);
  });

  it("skips a game it cannot review and gives up after three in a row", async () => {
    const t = setup([1, 2, 3, 4]);
    t.reviewer.start();
    for (let i = 0; i < 3; i++) {
      await settle();
      t.pending[i].end(new Error("broken"));
    }
    await settle();
    expect(t.reviewer.getStatus()).toMatchObject({
      state: "idle",
      failed: 3,
      error: "broken",
    });
    expect(t.pending).toHaveLength(3);
  });

  it("leaves the work to the tab that already does it", async () => {
    const t = setup([1], { withLock: async () => false });
    t.reviewer.start();
    await settle();
    expect(t.reviewer.getStatus().state).toBe("elsewhere");
    expect(t.createEngine).not.toHaveBeenCalled();
  });
});
