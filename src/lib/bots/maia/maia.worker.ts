// Maia-2 Web Worker: downloads and caches the model and the ONNX Runtime
// WebAssembly binary, then runs inference on one thread. The app has no
// cross-origin isolation, so SharedArrayBuffer and threads are unavailable.

import * as ort from "onnxruntime-web/wasm";
import { deleteOldMaiaCaches, loadCachedAsset } from "./assetCache";
import { maiaModelCacheName, ortCacheName } from "./model";
import { Maia2Session, predictBatch } from "./predict";
import type { MaiaWorkerInput, MaiaWorkerOutput } from "./protocol";

const post = (message: MaiaWorkerOutput, transfer: Transferable[] = []) =>
  (self as unknown as Worker).postMessage(message, transfer);

const cacheStorage = (): CacheStorage | undefined =>
  typeof caches === "undefined" ? undefined : caches;

let session: Promise<Maia2Session> | null = null;

const createSession = async (
  message: Extract<MaiaWorkerInput, { type: "load" }>
): Promise<Maia2Session> => {
  const started = performance.now();
  const store = cacheStorage();
  const version = ort.env.versions.web ?? "unknown";
  const modelCache = maiaModelCacheName();
  const runtimeCache = ortCacheName(version);
  await deleteOldMaiaCaches([modelCache, runtimeCache], store).catch(
    () => undefined
  );
  const deps = { fetch: self.fetch.bind(self), caches: store };
  const wasm = await loadCachedAsset(
    { url: message.wasmUrl },
    runtimeCache,
    deps,
    (p) => post({ type: "progress", id: message.id, file: "runtime", ...p })
  );
  const model = await loadCachedAsset(
    { url: message.modelUrl, bytes: message.modelBytes },
    modelCache,
    deps,
    (p) => post({ type: "progress", id: message.id, file: "model", ...p })
  );
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.proxy = false;
  // The binary comes from our cache. wasmPaths stays unset on purpose: setting
  // it makes the bundled runtime import its JavaScript glue from that path
  // instead of using the copy embedded in the bundle, one more request that
  // would fail offline.
  ort.env.wasm.wasmBinary = wasm;
  // "basic" keeps the outputs equal to the unoptimised model, which is what
  // the reference check in docs/MAIA.md ran.
  const inference = await ort.InferenceSession.create(model, {
    executionProviders: ["wasm"],
    graphOptimizationLevel: "basic",
  });
  post({ type: "loaded", id: message.id, ms: performance.now() - started });
  return {
    run: async (boards, eloSelf, eloOppo, batch) => {
      const out = await inference.run({
        boards: new ort.Tensor("float32", boards, [batch, 18, 8, 8]),
        elo_self: new ort.Tensor("int64", eloSelf, [batch]),
        elo_oppo: new ort.Tensor("int64", eloOppo, [batch]),
      });
      return {
        logitsMove: out.logits_maia.data as Float32Array,
        logitsValue: out.logits_value.data as Float32Array,
      };
    },
  };
};

self.onmessage = async (event: MessageEvent<MaiaWorkerInput>) => {
  const message = event.data;
  try {
    if (message.type === "load") {
      if (!session) {
        session = createSession(message);
        session.catch(() => {
          session = null;
        });
        await session;
      } else {
        await session;
        post({ type: "loaded", id: message.id, ms: 0 });
      }
      return;
    }
    if (message.type === "predict") {
      if (!session) throw new Error("Maia is not loaded");
      const started = performance.now();
      const predictions = await predictBatch(await session, message.queries);
      post({
        type: "result",
        id: message.id,
        predictions,
        ms: performance.now() - started,
      });
    }
  } catch (error) {
    post({
      type: "error",
      id: message.id,
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
