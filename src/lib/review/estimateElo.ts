// Estimated playing strength per player from the average centipawn loss,
// adjusted towards a known rating. The output is on the chess.com rapid scale
// (docs/BOTS.md, "Chess.com scale"): elo = 3100 x e^(CPL_DECAY x cpl), with
// CPL_DECAY fitted on 154 rated players of 79 chess.com rapid games (ratings
// 760 to 1180) reviewed at depth 14. The earlier constant, -0.01 (the public
// "estimate your Elo from ACPL" model), read about 300 points too high with a
// known rating and 700 without one on those games.
import { ceilsNumber } from "@/lib/math";
import type { EstimatedElo, PositionEval } from "@/types/eval";

const SCORE_CAP = 1000;
/** Rating of a game without any loss (kept from the public model). */
const ELO_CEILING = 3100;
/** Fitted: median error 0 on the chess.com games (bootstrap 95%: -0.0167 to -0.0222). */
const CPL_DECAY = -0.0183;
/** Half the cpl slope: a known rating moves half as far as the cpl alone would. */
const DEVIATION_DECAY = CPL_DECAY / 2;
/** Expected cpl at a rating is the inverse of eloFromCpl. */
const EXPECTED_CPL_SCALE = 1 / CPL_DECAY;

const positionScore = (position: PositionEval): number => {
  const line = position.lines[0];
  if (line.cp !== undefined) return ceilsNumber(line.cp, -SCORE_CAP, SCORE_CAP);
  if (line.mate !== undefined) {
    if (line.mate > 0) return SCORE_CAP;
    if (line.mate < 0) return -SCORE_CAP;
    return Number.NaN;
  }
  throw new Error("No cp or mate in line");
};

const eloFromCpl = (cpl: number): number =>
  ELO_CEILING * Math.exp(CPL_DECAY * cpl);

const eloFor = (cpl: number, rating: number | undefined): number => {
  if (!rating) return eloFromCpl(cpl);
  const expectedCpl =
    EXPECTED_CPL_SCALE * Math.log(Math.min(rating, ELO_CEILING) / ELO_CEILING);
  const deviation = cpl - expectedCpl;
  if (deviation === 0) return eloFromCpl(cpl);
  if (deviation > 0) return rating * Math.exp(DEVIATION_DECAY * deviation);
  // Same value as the branch above, written as a division for bit-identical
  // stored reviews (spec A05 section 6).
  return rating / Math.exp(DEVIATION_DECAY * -deviation);
};

/**
 * Moves are given to players by index parity (even index: `white`); a missing
 * rating falls back to the opponent's (nullish only, so 0 stays 0).
 */
export const computeEstimatedElo = (
  positions: PositionEval[],
  whiteElo?: number,
  blackElo?: number
): EstimatedElo | undefined => {
  if (positions.length < 2) return undefined;

  const scores = positions.map(positionScore);
  let whiteLoss = 0;
  let blackLoss = 0;
  for (let move = 0; move + 1 < scores.length; move++) {
    const before = scores[move];
    const after = scores[move + 1];
    if (move % 2 === 0) {
      whiteLoss += after > before ? 0 : Math.min(before - after, SCORE_CAP);
    } else {
      blackLoss += after < before ? 0 : Math.min(after - before, SCORE_CAP);
    }
  }

  const moves = positions.length - 1;
  const whiteCpl = whiteLoss / Math.ceil(moves / 2);
  const blackCpl = blackLoss / Math.floor(moves / 2);

  return {
    white: eloFor(whiteCpl, whiteElo ?? blackElo),
    black: eloFor(blackCpl, blackElo ?? whiteElo),
  };
};
