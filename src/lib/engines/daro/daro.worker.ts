// Web Worker running the Daro engine (the Rust build, wasm/loader.ts).
// client.ts creates it with
// new Worker(new URL("./daro.worker.ts", import.meta.url), { type: "module" }),
// so the bundler emits it as its own chunk and resolves it under the app's
// base path. The worker fetches public/engines/daro/daro_bg.wasm from the URL
// the client sends (assetPath() runs on the main thread) and instantiates it
// once; after a failed load every request is answered with an error (and the
// next request tries again), never left unanswered.

import { DaroWorkerInput, DaroWorkerOutput, respondWithWasm } from "./protocol";
import { getDaroMoveWasm, loadDaroWasm } from "./wasm/loader";

interface WorkerScope {
  onmessage: ((event: MessageEvent<DaroWorkerInput>) => void) | null;
  postMessage: (message: DaroWorkerOutput) => void;
}

const scope = self as unknown as WorkerScope;

// The client sends one request at a time, so awaiting the load keeps order.
scope.onmessage = async (event) => {
  scope.postMessage(
    await respondWithWasm(event.data, loadDaroWasm, getDaroMoveWasm)
  );
};
