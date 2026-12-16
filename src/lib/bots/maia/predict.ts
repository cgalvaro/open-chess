// Runs Maia-2 on positions through any session with the model's interface,
// so the browser worker, the Node scripts and tests (with a stub) share one
// code path.

import {
  eloBucket,
  encodeMaia2,
  MAIA2_INPUT_SIZE,
  MAIA2_MOVE_COUNT,
  maskedPolicy,
  MovePolicy,
  whiteWinProbability,
} from "./encoding";

/**
 * Raw model call: boards [n, 18, 8, 8] and Elo buckets [n] in, policy
 * logits [n, 1880] and values [n] out.
 */
export interface Maia2Session {
  run(
    boards: Float32Array,
    eloSelf: BigInt64Array,
    eloOppo: BigInt64Array,
    batch: number
  ): Promise<{ logitsMove: Float32Array; logitsValue: Float32Array }>;
}

export interface MaiaPrediction {
  /** Legal moves with probabilities, highest first. Empty if game over. */
  policy: MovePolicy[];
  /** Win probability for White. */
  whiteWin: number;
}

export interface MaiaQuery {
  fen: string;
  /** Rating of the side to move (the bot). */
  eloSelf: number;
  /** Rating of the opponent (the human). */
  eloOppo: number;
}

/** Predicts several positions in one model call. */
export const predictBatch = async (
  session: Maia2Session,
  queries: MaiaQuery[]
): Promise<MaiaPrediction[]> => {
  const inputs = queries.map((q) => encodeMaia2(q.fen));
  const live = inputs
    .map((input, i) => ({ input, i }))
    .filter(({ input }) => input.legal.length > 0);
  const results: MaiaPrediction[] = inputs.map(() => ({
    policy: [],
    whiteWin: 0.5,
  }));
  if (live.length === 0) return results;
  const n = live.length;
  const boards = new Float32Array(n * MAIA2_INPUT_SIZE);
  const eloSelf = new BigInt64Array(n);
  const eloOppo = new BigInt64Array(n);
  live.forEach(({ input, i }, k) => {
    boards.set(input.planes, k * MAIA2_INPUT_SIZE);
    eloSelf[k] = BigInt(eloBucket(queries[i].eloSelf));
    eloOppo[k] = BigInt(eloBucket(queries[i].eloOppo));
  });
  const { logitsMove, logitsValue } = await session.run(
    boards,
    eloSelf,
    eloOppo,
    n
  );
  live.forEach(({ input, i }, k) => {
    results[i] = {
      policy: maskedPolicy(input, logitsMove, k * MAIA2_MOVE_COUNT),
      whiteWin: whiteWinProbability(logitsValue[k], input.mirrored),
    };
  });
  return results;
};

export const predictOne = async (
  session: Maia2Session,
  query: MaiaQuery
): Promise<MaiaPrediction> => (await predictBatch(session, [query]))[0];
