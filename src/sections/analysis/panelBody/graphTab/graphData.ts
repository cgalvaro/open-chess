import { MoveClassification } from "@/types/enums";
import type { PositionEval } from "@/types/eval";
import type { ChartItemData } from "./types";

/** The graph shows this many pawns either side of level. */
export const CLAMP = 3;

const clamp = (value: number) => Math.max(-CLAMP, Math.min(CLAMP, value));

/** Pawns from White's view for one position: mates sit at the clamp. */
export const pawnsOf = (position: PositionEval | undefined): number => {
  const line = position?.lines?.[0];
  if (!line) return 0;
  if (line.mate !== undefined && line.mate !== 0) {
    return line.mate > 0 ? CLAMP : -CLAMP;
  }
  if (line.cp !== undefined) return clamp(line.cp / 100);
  return 0;
};

/** One point per evaluation position, x = its index. */
export const toChartData = (positions: PositionEval[]): ChartItemData[] =>
  positions.map((position, index) => {
    const line = position?.lines?.[0];
    return {
      moveNb: index,
      value: pawnsOf(position),
      cp: line?.cp,
      mate: line?.mate,
      moveClassification: position?.moveClassification,
    };
  });

const count = (
  positions: PositionEval[],
  classification: MoveClassification
): number =>
  positions.filter((p) => p?.moveClassification === classification).length;

const phrase = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/** The accessible name of the chart: the error counts in words. */
export const graphName = (positions: PositionEval[]): string =>
  [
    "Evaluation over the game.",
    `${phrase(count(positions, MoveClassification.Inaccuracy), "inaccuracy", "inaccuracies")},`,
    `${phrase(count(positions, MoveClassification.Mistake), "mistake", "mistakes")},`,
    `${phrase(count(positions, MoveClassification.Blunder), "blunder", "blunders")}.`,
  ].join(" ");

/** The tooltip label: Start, then 1. for a White move and 1… for a Black one. */
export const pointLabel = (index: number): string =>
  index === 0
    ? "Start"
    : `${Math.ceil(index / 2)}${index % 2 === 1 ? "." : "…"}`;
