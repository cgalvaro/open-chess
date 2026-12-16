import { describe, expect, it } from "vitest";
import { createMaiaClient, MaiaWorkerLike } from "./client";
import { MAIA_MODEL } from "./model";
import type { MaiaWorkerInput, MaiaWorkerOutput } from "./protocol";
import type { LoadProgress } from "../types";

/** A fake worker that answers like maia.worker.ts. */
const fakeWorker = (options: { failLoad?: boolean } = {}) => {
  const sent: MaiaWorkerInput[] = [];
  let terminated = false;
  const worker: MaiaWorkerLike = {
    onmessage: null,
    onerror: null,
    terminate: () => {
      terminated = true;
    },
    postMessage: (message) => {
      sent.push(message);
      const reply = (data: MaiaWorkerOutput) =>
        queueMicrotask(() => worker.onmessage?.({ data }));
      if (message.type === "load") {
        if (options.failLoad) {
          reply({ type: "error", id: message.id, message: "no network" });
          return;
        }
        reply({
          type: "progress",
          id: message.id,
          file: "runtime",
          loaded: 100,
          total: 100,
          fromCache: false,
        });
        reply({
          type: "progress",
          id: message.id,
          file: "model",
          loaded: MAIA_MODEL.bytes / 2,
          total: MAIA_MODEL.bytes,
          fromCache: false,
        });
        reply({ type: "loaded", id: message.id, ms: 5 });
      } else {
        reply({
          type: "result",
          id: message.id,
          ms: 1,
          predictions: message.queries.map(() => ({
            policy: [{ uci: "e2e4", p: 1 }],
            whiteWin: 0.5,
          })),
        });
      }
    },
  };
  return { worker, sent, isTerminated: () => terminated };
};

describe("createMaiaClient", () => {
  it("loads lazily once, reports progress and predicts", async () => {
    const fake = fakeWorker();
    let created = 0;
    const client = createMaiaClient({
      workerFactory: () => {
        created++;
        return fake.worker;
      },
      modelUrl: "/sub/maia/m.onnx",
      wasmUrl: "/sub/maia/ort/x.wasm",
    });
    expect(created).toBe(0);
    await expect(client.predict([])).rejects.toThrow(/not loaded/);

    const progress: LoadProgress[] = [];
    await client.load((p) => progress.push(p));
    await client.load();
    expect(created).toBe(1);
    expect(fake.sent.filter((m) => m.type === "load")).toHaveLength(1);
    expect(fake.sent[0]).toMatchObject({
      modelUrl: "/sub/maia/m.onnx",
      wasmUrl: "/sub/maia/ort/x.wasm",
      modelBytes: MAIA_MODEL.bytes,
    });
    expect(progress.map((p) => p.phase)).toEqual([
      "download",
      "download",
      "ready",
    ]);
    expect(progress[1].total).toBe(MAIA_MODEL.bytes + 100);

    const out = await client.predict([
      { fen: "x", eloSelf: 1500, eloOppo: 1500 },
    ]);
    expect(out[0].policy[0].uci).toBe("e2e4");
  });

  it("can retry after a failed load", async () => {
    let fail = true;
    const client = createMaiaClient({
      workerFactory: () => fakeWorker({ failLoad: fail }).worker,
    });
    await expect(client.load()).rejects.toThrow(/no network/);
    fail = false;
    client.dispose();
    await expect(client.load()).resolves.toBeUndefined();
  });

  it("dispose terminates the worker", async () => {
    const fake = fakeWorker();
    const client = createMaiaClient({ workerFactory: () => fake.worker });
    await client.load();
    client.dispose();
    expect(fake.isTerminated()).toBe(true);
  });
});
