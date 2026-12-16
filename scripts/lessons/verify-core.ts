// Engine checks for lesson files. Pure over an Engine interface so it can be
// tested with a fake engine. See docs/LESSON_SCHEMA.md, "Verifier".
import { Chess } from "chess.js";
import type { Lesson, LessonStep, Side } from "../../src/lib/lessons/types";
import { ENGINE_DEFAULTS } from "../../src/lib/lessons/types";
import {
  checkLessonMoves,
  validateLesson,
} from "../../src/lib/lessons/validate";
import { MATE_SCORE, SearchResult, formatCp } from "./stockfish";

export interface Engine {
  search(
    fen: string,
    depth: number,
    opts?: { multiPv?: number; searchmoves?: string[] }
  ): Promise<SearchResult>;
}

export interface VerifyOptions {
  depth: number;
  multiPv: number;
  margin: number;
  mistakeMinLoss: number;
  /** A refutation may give back at most this much of the mistake's gain. */
  refutationSlack: number;
  /** Opponent moves losing more than this without opponentMistake warn. */
  opponentWarnLoss: number;
  /** Both moves at least this good for the mover count as equally winning. */
  winningThreshold: number;
}

export const DEFAULT_VERIFY_OPTIONS: VerifyOptions = {
  depth: ENGINE_DEFAULTS.depth,
  multiPv: 3,
  margin: ENGINE_DEFAULTS.margin,
  mistakeMinLoss: ENGINE_DEFAULTS.mistakeMinLoss,
  refutationSlack: 60,
  opponentWarnLoss: 100,
  winningThreshold: 400,
};

export interface LessonReport {
  lessonId: string;
  file: string;
  failures: string[];
  warnings: string[];
  /** One line per checked move with the engine numbers. */
  details: string[];
}

const flip = (cp: number) => -cp;

/** Evaluation of the position for `pov`, handling finished games. */
const evalPosition = async (
  engine: Engine,
  fen: string,
  pov: Side,
  depth: number
): Promise<number> => {
  const chess = new Chess(fen);
  const toMove: Side = chess.turn() === "w" ? "white" : "black";
  let cp: number;
  if (chess.isCheckmate()) cp = -MATE_SCORE;
  else if (chess.isDraw() || chess.isStalemate()) cp = 0;
  else cp = (await engine.search(fen, depth)).lines[0]?.cp ?? 0;
  return toMove === pov ? cp : flip(cp);
};

/** Score of one move for the side to move, from a MultiPV result or a searchmoves search. */
const moveScore = async (
  engine: Engine,
  fen: string,
  uci: string,
  main: SearchResult,
  depth: number
): Promise<number> => {
  const inMain = main.lines.find((l) => l.pv[0] === uci);
  if (inMain) return inMain.cp;
  const after = new Chess(fen);
  after.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  if (after.isCheckmate()) return MATE_SCORE - 1;
  if (after.isDraw()) return 0;
  const r = await engine.search(fen, depth, { searchmoves: [uci] });
  return r.lines[0]?.cp ?? 0;
};

const sanOf = (fen: string, uci: string) => {
  try {
    const c = new Chess(fen);
    return c.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci[4],
    }).san;
  } catch {
    return uci;
  }
};

const moveLabel = (step: LessonStep) => {
  const n = Number(step.fen.split(" ")[5]);
  return `${n}${step.side === "white" ? "." : "..."}${step.san}`;
};

export const verifyLesson = async (
  engine: Engine,
  raw: unknown,
  file: string,
  options: VerifyOptions = DEFAULT_VERIFY_OPTIONS
): Promise<LessonReport> => {
  const report: LessonReport = {
    lessonId:
      typeof (raw as { id?: unknown })?.id === "string"
        ? (raw as { id: string }).id
        : file,
    file,
    failures: [],
    warnings: [],
    details: [],
  };
  const valid = validateLesson(raw);
  if (!valid.ok) {
    report.failures.push(...valid.errors);
    return report;
  }
  const lesson: Lesson = valid.value;
  const moveErrors = checkLessonMoves(lesson);
  if (moveErrors.length) {
    report.failures.push(...moveErrors);
    return report;
  }
  const { depth } = options;

  for (const line of lesson.lines) {
    for (const step of line.steps) {
      const where = `${line.id} ${moveLabel(step)}`;
      const main = await engine.search(step.fen, depth, {
        multiPv: options.multiPv,
      });
      const best = main.lines[0];
      if (!best) {
        report.failures.push(`${where}: engine returned no line`);
        continue;
      }
      const top = main.lines
        .map((l) => `${sanOf(step.fen, l.pv[0])} ${formatCp(l.cp)}`)
        .join(", ");
      const exp = await moveScore(engine, step.fen, step.uci, main, depth);
      const loss = Math.max(0, best.cp - exp);
      const learner = step.side === lesson.side;

      if (!learner) {
        const minLoss = step.opponentMistake?.minLoss ?? options.mistakeMinLoss;
        report.details.push(
          `${where} (opponent${step.opponentMistake ? ", deliberate mistake" : ""}): ${formatCp(exp)}, loss ${loss} [${top}]`
        );
        if (step.opponentMistake && loss < minLoss) {
          report.failures.push(
            `${where}: marked as an opponent mistake but loses only ${loss} cp (minimum ${minLoss}); engine top: ${top}`
          );
        } else if (!step.opponentMistake && loss > options.opponentWarnLoss) {
          report.warnings.push(
            `${where}: opponent move loses ${loss} cp; mark it opponentMistake if that is deliberate (top: ${top})`
          );
        }
        continue;
      }

      const margin = step.practical?.margin ?? options.margin;
      const winningAnyway = (cp: number) =>
        cp >= options.winningThreshold && best.cp >= options.winningThreshold;
      const judge = (label: string, cp: number) => {
        const l = Math.max(0, best.cp - cp);
        if (l <= margin) return;
        if (winningAnyway(cp)) {
          report.warnings.push(
            `${where}: ${label} is ${l} cp below best but still winning (${formatCp(cp)}; top: ${top})`
          );
          return;
        }
        report.failures.push(
          `${where}: ${label} loses ${l} cp against the best move (margin ${margin}); ${label} ${formatCp(cp)}, top: ${top}`
        );
      };
      judge(`expected ${step.san}`, exp);
      report.details.push(
        `${where}: ${formatCp(exp)}, loss ${loss}, margin ${margin} [${top}]`
      );
      if (step.practical && loss <= options.margin) {
        report.warnings.push(
          `${where}: practical margin is not needed (loss ${loss})`
        );
      }

      for (const alt of step.alternatives ?? []) {
        const cp = await moveScore(engine, step.fen, alt.uci, main, depth);
        judge(`alternative ${alt.san}`, cp);
        report.details.push(`${where} alternative ${alt.san}: ${formatCp(cp)}`);
      }

      for (const mistake of step.mistakes ?? []) {
        const minLoss = mistake.minLoss ?? options.mistakeMinLoss;
        const mp = `${where} mistake ${mistake.san}`;
        if (mistake.uci === main.bestmove || mistake.uci === best.pv[0]) {
          report.failures.push(`${mp}: is the engine's first choice`);
        }
        const cp = await moveScore(engine, step.fen, mistake.uci, main, depth);
        const worse = exp - cp;
        if (worse < minLoss) {
          report.failures.push(
            `${mp}: only ${worse} cp worse than ${step.san} (minimum ${minLoss}); mistake ${formatCp(cp)}, expected ${formatCp(exp)}`
          );
        }
        // Refutation: play the mistake and the refutation, then evaluate.
        const chess = new Chess(step.fen);
        chess.move(mistake.san);
        for (const r of mistake.refutation) {
          const before = chess.fen();
          const mover: Side = chess.turn() === "w" ? "white" : "black";
          if (mover === lesson.side && !chess.isGameOver()) {
            // A refutation should not rely on a further blunder by the learner.
            const r0 = await engine.search(before, depth, { multiPv: 1 });
            const best0 = r0.lines[0]?.cp ?? 0;
            const cp0 = await moveScore(engine, before, r.uci, r0, depth);
            if (
              best0 - cp0 > options.opponentWarnLoss &&
              best0 > -options.winningThreshold
            ) {
              report.warnings.push(
                `${mp}: the refutation's ${r.san} is a further learner error (${best0 - cp0} cp); say so in the text`
              );
            }
          }
          chess.move(r.san);
        }
        const end = await evalPosition(engine, chess.fen(), lesson.side, depth);
        const mistakeLearner = cp; // learner moved, so cp is the learner's view
        const keepsGain = end <= mistakeLearner + options.refutationSlack;
        const stillWorse = end <= exp - minLoss / 2;
        report.details.push(
          `${mp}: ${formatCp(cp)} (${worse} cp worse), after refutation ${formatCp(end)} for the learner`
        );
        if (!keepsGain || !stillWorse) {
          report.failures.push(
            `${mp}: refutation does not keep the advantage; after it the learner is ${formatCp(end)} (mistake ${formatCp(cp)}, expected ${formatCp(exp)})`
          );
        }
      }
    }

    if (line.minEndEval !== undefined) {
      const chess = new Chess(line.steps[0].fen);
      for (const s of line.steps) chess.move(s.san);
      const end = await evalPosition(engine, chess.fen(), lesson.side, depth);
      report.details.push(`${line.id} end: ${formatCp(end)} for the learner`);
      if (end < line.minEndEval) {
        report.failures.push(
          `${line.id}: ends at ${formatCp(end)} for the learner, below minEndEval ${formatCp(line.minEndEval)}`
        );
      }
    }
  }
  return report;
};
