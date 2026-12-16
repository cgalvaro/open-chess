// Runs the shipped Maia-2 model through onnxruntime-web (WebAssembly, one
// thread) in Node: the same runtime and the same code path as the browser
// worker. The reference is the MIT CSSLab/maia2 Python encoding run on the
// same file (scripts/maia/reference-maia2.py). Skipped when the model file
// is absent.
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import * as ort from "onnxruntime-web/wasm";
import { MaiaBot } from "../maiaBot";
import { isLegalUci } from "../position";
import { randomPositions, sessionMaiaClient } from "../testing";
import { instantThinking } from "../thinking";
import { MAIA_MODEL } from "./model";
import { Maia2Session, predictOne } from "./predict";
import reference from "./maia2.reference.json";

const MODEL_FILE = `public${MAIA_MODEL.path}`;
const hasModel = existsSync(MODEL_FILE);

interface ReferenceCase {
  name: string;
  fen: string;
  elo: number;
  whiteWin: number;
  policy: [string, number][];
}

describe.skipIf(!hasModel)("Maia-2 model", () => {
  let session: Maia2Session;

  beforeAll(async () => {
    ort.env.wasm.numThreads = 1;
    const inference = await ort.InferenceSession.create(
      readFileSync(MODEL_FILE),
      { executionProviders: ["wasm"], graphOptimizationLevel: "basic" }
    );
    session = {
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
  }, 120_000);

  it("is the file the app expects", () => {
    const bytes = readFileSync(MODEL_FILE);
    expect(bytes.byteLength).toBe(MAIA_MODEL.bytes);
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(
      MAIA_MODEL.sha256
    );
  });

  it("reproduces the Python reference on 12 positions at 3 ratings", async () => {
    const cases = reference.cases as unknown as ReferenceCase[];
    expect(cases).toHaveLength(36);
    let worst = 0;
    for (const c of cases) {
      const { policy, whiteWin } = await predictOne(session, {
        fen: c.fen,
        eloSelf: c.elo,
        eloOppo: c.elo,
      });
      const label = `${c.name} at ${c.elo}`;
      expect(policy[0].uci, label).toBe(c.policy[0][0]);
      expect(policy).toHaveLength(c.policy.length);
      const mine = new Map(policy.map((m) => [m.uci, m.p]));
      for (const [uci, p] of c.policy) {
        const d = Math.abs((mine.get(uci) ?? -1) - p);
        worst = Math.max(worst, d);
        expect(d, `${label} ${uci}`).toBeLessThan(1e-4);
      }
      expect(Math.abs(whiteWin - c.whiteWin), label).toBeLessThan(1e-4);
    }
    expect(worst).toBeLessThan(1e-4);
  }, 120_000);

  it("the bot plays a legal move in 24 varied positions", async () => {
    const bot = new MaiaBot({
      client: sessionMaiaClient(session),
      thinking: instantThinking(),
    });
    const positions = randomPositions(24, 99);
    for (const [i, p] of positions.entries()) {
      const r = await bot.getMove({ fen: p.fen, elo: 1300, seed: i });
      expect(isLegalUci(p.fen, r.uci)).toBe(true);
    }
  }, 60_000);
});
