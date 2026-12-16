/* eslint-disable import/namespace -- onnxruntime-web re-exports its API in a
   way the import plugin cannot see. */
// Maia-2 session for Node scripts, on onnxruntime-web (WebAssembly, one
// thread), the same runtime and options the browser worker uses.
import { readFileSync } from "node:fs";
import * as ort from "onnxruntime-web";
import type { Maia2Session } from "../../src/lib/bots/maia/predict";

export const createNodeMaiaSession = async (
  modelPath: string
): Promise<Maia2Session & { release: () => Promise<void> }> => {
  ort.env.wasm.numThreads = 1;
  const bytes = readFileSync(modelPath);
  const session = await ort.InferenceSession.create(bytes, {
    executionProviders: ["wasm"],
    graphOptimizationLevel: "basic",
  });
  return {
    run: async (boards, eloSelf, eloOppo, batch) => {
      const out = await session.run({
        boards: new ort.Tensor("float32", boards, [batch, 18, 8, 8]),
        elo_self: new ort.Tensor("int64", eloSelf, [batch]),
        elo_oppo: new ort.Tensor("int64", eloOppo, [batch]),
      });
      return {
        logitsMove: out.logits_maia.data as Float32Array,
        logitsValue: out.logits_value.data as Float32Array,
      };
    },
    release: () => session.release(),
  };
};
