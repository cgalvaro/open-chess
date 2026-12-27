/*
 * Reviews saved games one after another while the owner does something else.
 * Framework free: the storage, the engine and the lock come from outside.
 *
 * It holds one engine at most and gives it back as soon as it is paused,
 * stopped or done. A game cut short is simply reviewed again later: nothing
 * is saved until a review is complete.
 */
import type { GameEval } from "@/types/eval";

export interface ReviewJob {
  id: number;
  /** "Against Magnus, 12 Dec": what the screen says is being reviewed. */
  label: string;
}

export interface ReviewEngine {
  review(
    job: ReviewJob,
    onProgress: (percent: number) => void
  ): Promise<GameEval | undefined>;
  shutdown(): void;
}

export interface ReviewerDeps {
  /** Games still to review, the most useful first. */
  loadJobs(): Promise<ReviewJob[]>;
  createEngine(): Promise<ReviewEngine>;
  save(id: number, evaluation: GameEval): Promise<void>;
  /** Runs the work only if no other tab is doing it; false when one is. */
  withLock(work: () => Promise<void>): Promise<boolean>;
}

export type ReviewerState = "idle" | "running" | "paused" | "elsewhere";

export interface ReviewerStatus {
  state: ReviewerState;
  /** Games finished since the start, and how many there are in all. */
  done: number;
  total: number;
  current?: ReviewJob;
  /** Percent of the current game. */
  progress: number;
  /** Games the engine could not review. */
  failed: number;
  error?: string;
}

const IDLE: ReviewerStatus = {
  state: "idle",
  done: 0,
  total: 0,
  progress: 0,
  failed: 0,
};

/** After this many failures in a row the engine is the problem, not the game. */
const MAX_FAILURES = 3;

export const createReviewer = (deps: ReviewerDeps) => {
  let status = IDLE;
  let wanted = false;
  let paused = false;
  let looping = false;
  let engine: ReviewEngine | undefined;
  const failed = new Set<number>();
  const listeners = new Set<() => void>();

  const set = (patch: Partial<ReviewerStatus>) => {
    status = { ...status, ...patch };
    for (const l of listeners) l();
  };
  const active = () => wanted && !paused;
  const release = () => {
    engine?.shutdown();
    engine = undefined;
  };

  const work = async () => {
    let queue: ReviewJob[] = [];
    let row = 0;
    while (active()) {
      if (!queue.length) {
        queue = (await deps.loadJobs()).filter((j) => !failed.has(j.id));
        set({ total: status.done + queue.length });
        if (!queue.length) {
          wanted = false;
          return;
        }
      }
      const job = queue.shift()!;
      set({ state: "running", current: job, progress: 0, error: undefined });
      try {
        engine ??= await deps.createEngine();
        if (!active()) return;
        const evaluation = await engine.review(job, (progress) => {
          if (active()) set({ progress });
        });
        if (!active()) return;
        if (evaluation) await deps.save(job.id, evaluation);
        else failed.add(job.id);
        row = 0;
        set({ done: status.done + 1, failed: failed.size, progress: 100 });
      } catch (error) {
        // Giving the engine back stops a review with an error: not a failure.
        if (!active()) return;
        failed.add(job.id);
        release();
        set({ done: status.done + 1, failed: failed.size });
        if (++row >= MAX_FAILURES) {
          wanted = false;
          set({ error: error instanceof Error ? error.message : "Unknown" });
          return;
        }
      }
    }
  };

  const loop = async () => {
    if (looping || !active()) return;
    looping = true;
    try {
      const mine = await deps.withLock(work);
      if (!mine) {
        wanted = false;
        set({ ...IDLE, state: "elsewhere" });
        return;
      }
    } catch (error) {
      wanted = false;
      set({ error: error instanceof Error ? error.message : "Unknown" });
    } finally {
      looping = false;
      release();
    }
    if (active()) {
      // It was paused and resumed while the last step wound down.
      void loop();
      return;
    }
    set({
      state: wanted ? "paused" : "idle",
      current: undefined,
      progress: 0,
    });
  };

  return {
    getStatus: () => status,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** Starts, or looks for new games when it is already running. */
    start: () => {
      if (wanted) return;
      wanted = true;
      set({ ...IDLE, state: paused ? "paused" : "running" });
      void loop();
    },
    stop: () => {
      wanted = false;
      release();
      if (!looping) set(IDLE);
    },
    /** Steps aside while a screen needs the processor, and comes back. */
    setPaused: (value: boolean) => {
      if (paused === value) return;
      paused = value;
      if (paused) {
        release();
        if (wanted) set({ state: "paused" });
      } else if (wanted) {
        set({ state: "running" });
        void loop();
      }
    },
  };
};

export type Reviewer = ReturnType<typeof createReviewer>;
