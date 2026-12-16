// Maia-2 player for the Daro calibration script (MAIA_PREDICT). Returns the
// policy after the bots' sampling filter (nucleus and floor, temperature 1),
// so calibration measures the bot as it plays. Calibration plays from the
// start position, so the bots' opening rule (book or explorer for plies 1
// to 10) is not applied here; see docs/BOTS.md for the recalibration plan.
//
//   MAIA_PREDICT=scripts/maia/calibratePredict.ts MAIA2_MODEL=... \
//   STOCKFISH_PATH=... npx tsx src/lib/engines/daro/calibrate/calibrate.ts \
//     --a maia:1500 --b sf-elo:1500 --games 40
import { predictOne, Maia2Session } from "../../src/lib/bots/maia/predict";
import { filterPolicy } from "../../src/lib/bots/maia/sampling";
import { createNodeMaiaSession } from "./nodeSession";

let session: Promise<Maia2Session> | null = null;

export const predict = async (
  fen: string,
  eloSelf: number,
  eloOppo: number
) => {
  session ??= createNodeMaiaSession(
    process.env.MAIA2_MODEL ?? "public/maia/maia2-rapid.onnx"
  );
  const { policy } = await predictOne(await session, { fen, eloSelf, eloOppo });
  return { policy: filterPolicy(policy) };
};
