// Typed client for the Maia worker. One worker per client; requests run in
// order. load() is lazy and idempotent: nothing is downloaded until a Maia
// bot is selected and loaded.

import { MAIA_MODEL, maiaModelUrl, ortWasmUrl } from "./model";
import type { MaiaPrediction, MaiaQuery } from "./predict";
import type { MaiaWorkerInput, MaiaWorkerOutput } from "./protocol";
import type { ProgressListener } from "../types";

export interface MaiaWorkerLike {
  postMessage(message: MaiaWorkerInput): void;
  terminate(): void;
  onmessage: ((event: { data: MaiaWorkerOutput }) => void) | null;
  onerror: ((event: unknown) => void) | null;
}

export const createMaiaWorker = (): MaiaWorkerLike =>
  new Worker(new URL("./maia.worker.ts", import.meta.url), {
    type: "module",
    name: "maia",
  }) as unknown as MaiaWorkerLike;

export interface MaiaClient {
  load(onProgress?: ProgressListener): Promise<void>;
  predict(queries: MaiaQuery[]): Promise<MaiaPrediction[]>;
  dispose(): void;
}

interface Pending {
  resolve: (output: MaiaWorkerOutput) => void;
  reject: (error: Error) => void;
  onProgress?: ProgressListener;
}

export interface MaiaClientOptions {
  workerFactory?: () => MaiaWorkerLike;
  modelUrl?: string;
  wasmUrl?: string;
}

export const createMaiaClient = (
  options: MaiaClientOptions = {}
): MaiaClient => {
  const factory = options.workerFactory ?? createMaiaWorker;
  let worker: MaiaWorkerLike | null = null;
  let nextId = 1;
  const pending = new Map<number, Pending>();
  let loading: Promise<void> | null = null;
  const listeners = new Set<ProgressListener>();
  // Model and runtime are reported as one download.
  const progress = { model: [0, MAIA_MODEL.bytes], runtime: [0, 0] };

  const rejectAll = (error: Error) => {
    for (const p of pending.values()) p.reject(error);
    pending.clear();
  };

  const getWorker = () => {
    if (worker) return worker;
    const w = factory();
    w.onmessage = ({ data }) => {
      const p = pending.get(data.id);
      if (!p) return;
      if (data.type === "progress") {
        progress[data.file] = [data.loaded, data.total];
        const loaded = progress.model[0] + progress.runtime[0];
        const total = progress.model[1] + progress.runtime[1];
        for (const l of listeners) {
          l({ phase: data.fromCache ? "cache" : "download", loaded, total });
        }
        return;
      }
      pending.delete(data.id);
      if (data.type === "error") p.reject(new Error(data.message));
      else p.resolve(data);
    };
    w.onerror = (event) => {
      const message =
        event && typeof event === "object" && "message" in event
          ? String((event as { message: unknown }).message)
          : "Maia worker failed";
      rejectAll(new Error(message));
      w.terminate();
      if (worker === w) {
        worker = null;
        loading = null;
      }
    };
    worker = w;
    return w;
  };

  const send = (build: (id: number) => MaiaWorkerInput) =>
    new Promise<MaiaWorkerOutput>((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      getWorker().postMessage(build(id));
    });

  return {
    load: (onProgress) => {
      if (onProgress) listeners.add(onProgress);
      if (!loading) {
        loading = send((id) => ({
          type: "load",
          id,
          modelUrl: options.modelUrl ?? maiaModelUrl(),
          modelBytes: MAIA_MODEL.bytes,
          wasmUrl: options.wasmUrl ?? ortWasmUrl(),
        })).then(() => {
          for (const l of listeners) {
            l({
              phase: "ready",
              loaded: progress.model[0] + progress.runtime[0],
              total: progress.model[1] + progress.runtime[1],
            });
          }
        });
        loading.catch(() => {
          loading = null;
        });
      }
      const current = loading;
      return current.finally(() => {
        if (onProgress) listeners.delete(onProgress);
      });
    },
    predict: async (queries) => {
      if (!loading) throw new Error("Maia is not loaded");
      await loading;
      const out = await send((id) => ({ type: "predict", id, queries }));
      if (out.type !== "result") throw new Error("Unexpected Maia reply");
      return out.predictions;
    },
    dispose: () => {
      worker?.terminate();
      worker = null;
      loading = null;
      rejectAll(new Error("Maia stopped"));
    },
  };
};
