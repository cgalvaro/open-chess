// Typed client for the Daro Web Worker.
//
// const daro = createDaroEngine();
// await daro.isReady();
// const { move, evaluation } = await daro.getMove({ fen, elo: 800 });
//
// Requests run one at a time in order. The search is synchronous inside the
// worker, so stop() cannot interrupt it politely: it terminates the worker,
// rejects pending requests with DaroStoppedError, and a fresh worker is
// started on the next call. Full-strength searches are bounded by moveTimeMs
// anyway, and weak levels take a few milliseconds.
//
// The worker runs the Rust build (public/engines/daro/daro_bg.wasm). It is
// fetched on the first request; if it cannot be loaded, isReady() and
// getMove() reject with an error starting with WASM_LOAD_ERROR.

import type {
  DaroMoveRequest,
  DaroMoveResult,
  DaroWorkerInput,
  DaroWorkerOutput,
  WorkerMoveRequest,
  WorkerWasmOption,
} from "./protocol";
import { daroWasmUrl } from "./wasm/url";

export class DaroStoppedError extends Error {
  constructor() {
    super("Daro search stopped");
    this.name = "DaroStoppedError";
  }
}

export interface DaroGetMoveParams {
  fen?: string;
  moves?: string[];
  elo: number;
  seed?: number;
  moveTimeMs?: number;
}

export interface DaroEngine {
  isReady(): Promise<void>;
  getMove(params: DaroGetMoveParams): Promise<DaroMoveResult>;
  stop(): void;
  terminate(): void;
}

// Minimal worker surface, so tests can pass an in-process fake.
export interface DaroWorkerLike {
  postMessage(message: DaroWorkerInput): void;
  terminate(): void;
  onmessage: ((event: { data: DaroWorkerOutput }) => void) | null;
  onerror: ((event: unknown) => void) | null;
}

export const createDaroWorker = (): DaroWorkerLike =>
  new Worker(new URL("./daro.worker.ts", import.meta.url), {
    type: "module",
    name: "daro",
  }) as unknown as DaroWorkerLike;

interface Pending {
  resolve: (output: DaroWorkerOutput) => void;
  reject: (error: Error) => void;
}

export interface DaroEngineOptions {
  /** URL of daro_bg.wasm. Default: daroWasmUrl(). */
  wasmUrl?: string;
}

export const createDaroEngine = (
  workerFactory: () => DaroWorkerLike = createDaroWorker,
  options: DaroEngineOptions = {}
): DaroEngine => {
  const wasm: WorkerWasmOption = { url: options.wasmUrl ?? daroWasmUrl() };
  let worker: DaroWorkerLike | null = null;
  let nextId = 1;
  let terminated = false;
  const pending = new Map<number, Pending>();
  let queue: Promise<unknown> = Promise.resolve();

  const rejectAll = (error: Error) => {
    for (const p of pending.values()) p.reject(error);
    pending.clear();
  };

  const getWorker = (): DaroWorkerLike => {
    if (terminated) throw new Error("Daro engine terminated");
    if (worker) return worker;
    const w = workerFactory();
    w.onmessage = (event) => {
      const p = pending.get(event.data.id);
      if (!p) return;
      pending.delete(event.data.id);
      p.resolve(event.data);
    };
    w.onerror = (event) => {
      const message =
        event && typeof event === "object" && "message" in event
          ? String((event as { message: unknown }).message)
          : "Daro worker failed";
      rejectAll(new Error(message));
      w.terminate();
      if (worker === w) worker = null;
    };
    worker = w;
    return w;
  };

  const send = (
    build: (id: number) => DaroWorkerInput
  ): Promise<DaroWorkerOutput> =>
    new Promise((resolve, reject) => {
      try {
        const w = getWorker();
        const id = nextId++;
        pending.set(id, { resolve, reject });
        w.postMessage(build(id));
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });

  // Serialises calls so one search runs at a time.
  const enqueue = <T>(task: () => Promise<T>): Promise<T> => {
    const run = queue.then(task, task);
    queue = run.catch(() => undefined);
    return run;
  };

  return {
    isReady: () =>
      enqueue(async () => {
        const output = await send((id) => ({ type: "ping", id, wasm }));
        if (output.type === "error") throw new Error(output.message);
      }),

    getMove: (params) =>
      enqueue(async () => {
        const request: WorkerMoveRequest = {
          fen: params.fen,
          moves: params.moves,
          elo: params.elo,
          seed: params.seed,
          moveTimeMs: params.moveTimeMs,
        } satisfies DaroMoveRequest;
        const output = await send((id) => ({
          type: "move",
          id,
          request,
          wasm,
        }));
        if (output.type === "error") throw new Error(output.message);
        if (output.type !== "result") throw new Error("Unexpected reply");
        return output.result;
      }),

    stop: () => {
      if (!worker || pending.size === 0) return;
      worker.terminate();
      worker = null;
      rejectAll(new DaroStoppedError());
    },

    terminate: () => {
      terminated = true;
      worker?.terminate();
      worker = null;
      rejectAll(new Error("Daro engine terminated"));
    },
  };
};
