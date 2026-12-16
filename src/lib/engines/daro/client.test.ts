import { beforeAll, describe, expect, it } from "vitest";
import { DaroStoppedError, DaroWorkerLike, createDaroEngine } from "./client";
import {
  DaroWorkerInput,
  DaroWorkerOutput,
  WASM_LOAD_ERROR,
  respondWithWasm,
} from "./protocol";
import { getDaroMoveWasm } from "./wasm/loader";
import { loadDaroWasmNode } from "./wasm/node";

beforeAll(() => loadDaroWasmNode());

const loaded = async () => undefined;

// In-process stand-in for the Web Worker: answers asynchronously with the
// same handler the real worker runs, on the committed binary (or with a
// loader that fails).
class FakeWorker implements DaroWorkerLike {
  onmessage: ((event: { data: DaroWorkerOutput }) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  terminated = false;
  hold = false;
  urls: string[] = [];
  private held: DaroWorkerInput[] = [];

  constructor(private readonly load: (url: string) => Promise<void> = loaded) {}

  postMessage(message: DaroWorkerInput): void {
    if (this.hold) {
      this.held.push(message);
      return;
    }
    this.urls.push(message.wasm.url);
    setTimeout(async () => {
      const data = await respondWithWasm(message, this.load, getDaroMoveWasm);
      if (!this.terminated) this.onmessage?.({ data });
    }, 0);
  }

  terminate(): void {
    this.terminated = true;
  }
}

describe("Daro client", () => {
  it("answers isReady and getMove through the worker protocol", async () => {
    const workers: FakeWorker[] = [];
    const engine = createDaroEngine(() => {
      const w = new FakeWorker();
      workers.push(w);
      return w;
    });
    await engine.isReady();
    const result = await engine.getMove({ elo: 800, seed: 1 });
    expect(result.move).toMatch(/^[a-h][1-8][a-h][1-8]$/);
    expect(result.elo).toBe(800);
    const mate = await engine.getMove({
      fen: "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
      elo: 1200,
      seed: 3,
    });
    expect(mate.move).toBe("d1d8");
    expect(mate.evaluation.mate).toBe(1);
    expect(workers).toHaveLength(1);
    engine.terminate();
    expect(workers[0].terminated).toBe(true);
    await expect(engine.getMove({ elo: 800 })).rejects.toThrow();
  });

  it("reports engine errors such as illegal moves", async () => {
    const engine = createDaroEngine(() => new FakeWorker());
    await expect(engine.getMove({ moves: ["e2e5"], elo: 800 })).rejects.toThrow(
      /Illegal move/
    );
    // The engine keeps working after an error.
    const ok = await engine.getMove({ moves: ["e2e4"], elo: 800, seed: 2 });
    expect(ok.move).not.toBeNull();
  });

  it("stop rejects the pending search and restarts the worker on demand", async () => {
    const workers: FakeWorker[] = [];
    const engine = createDaroEngine(() => {
      const w = new FakeWorker();
      w.hold = workers.length === 0;
      workers.push(w);
      return w;
    });
    const pending = engine.getMove({ elo: 1000 });
    await new Promise((resolve) => setTimeout(resolve, 5));
    engine.stop();
    await expect(pending).rejects.toBeInstanceOf(DaroStoppedError);
    expect(workers[0].terminated).toBe(true);
    const next = await engine.getMove({ elo: 1000, seed: 9 });
    expect(next.move).not.toBeNull();
    expect(workers).toHaveLength(2);
  });

  it("sends the binary's URL with every request", async () => {
    const worker = new FakeWorker();
    const engine = createDaroEngine(() => worker, {
      wasmUrl: "/sub/engines/daro/daro_bg.wasm?v=1",
    });
    await engine.isReady();
    await engine.getMove({ elo: 600, seed: 1 });
    expect(worker.urls).toEqual([
      "/sub/engines/daro/daro_bg.wasm?v=1",
      "/sub/engines/daro/daro_bg.wasm?v=1",
    ]);
  });

  it("rejects with a clear error when the binary cannot be loaded", async () => {
    let attempts = 0;
    const engine = createDaroEngine(
      () =>
        new FakeWorker(async () => {
          attempts++;
          throw new Error("Failed to fetch");
        })
    );
    await expect(engine.isReady()).rejects.toThrow(
      `${WASM_LOAD_ERROR}: Failed to fetch`
    );
    await expect(engine.getMove({ elo: 800 })).rejects.toThrow(WASM_LOAD_ERROR);
    // Each request tries the load again (the network may be back).
    expect(attempts).toBe(2);
  });
});
