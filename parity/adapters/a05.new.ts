// Adapter for A05 (review maths), new implementation. Output shape follows
// parity/golden/a05.json, as described in docs/cleanroom/specs/A05.md section 11.
import type { LineEval, PositionEval } from "../../src/types/eval";
import { loadGames } from "../lib/common";
import {
  A05_FIRST_LINE,
  A05_GAME_RATINGS,
  A05_PROPS,
  A05_RAW,
  A05_SORT_CASES,
  A05_WALK_LENGTHS,
  A05_WALK_RATINGS,
  A05_WIN_CP,
  A05_WIN_MATE,
  a05ClassificationCases,
  a05Walk,
} from "../lib/inputs";
import { gameRawLines } from "../lib/pipeline";

type Review = typeof import("../../src/lib/review");

export const item = "a05";

export const sources = [
  "src/lib/review/index.ts",
  "src/lib/review/winPercentage.ts",
  "src/lib/review/accuracy.ts",
  "src/lib/review/estimateElo.ts",
  "src/lib/review/classification.ts",
  "src/lib/review/engineOutput.ts",
];

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

const attempt = <T>(fn: () => T): T | { throws: string } => {
  try {
    return fn();
  } catch (e) {
    return { throws: message(e) };
  }
};

/** A bare line with the given score; null means the field is absent. */
const scoreLine = (cp: number | null, mate: number | null): LineEval => {
  const line: LineEval = { pv: [], depth: 1, multiPv: 1 };
  if (cp !== null) line.cp = cp;
  if (mate !== null) line.mate = mate;
  return line;
};

const gameEntry = (r: Review, game: ReturnType<typeof loadGames>[number]) => {
  const positions = gameRawLines(game).map(
    (row) =>
      (row.terminal as PositionEval | null) ??
      r.parseEvaluationResults(row.raw, row.fen)
  );
  const classified = r.getMovesClassification(positions, game.uci, game.fens);
  const estimatedElo: Record<string, unknown> = {};
  for (const [name, [white, black]] of Object.entries(A05_GAME_RATINGS)) {
    estimatedElo[name] = r.computeEstimatedElo(positions, white, black) ?? null;
  }
  return {
    moves: game.uci.length,
    classification: classified.map((p) => p.moveClassification ?? null),
    opening: classified.map((p) => p.opening ?? null),
    bestMove: positions.map((p) => p.bestMove ?? null),
    lines: positions.map((p) =>
      p.lines.map((l) => [
        l.multiPv,
        l.depth,
        l.cp ?? null,
        l.mate ?? null,
        l.pv.join(" "),
      ])
    ),
    winPercentage: positions.map(r.getPositionWinPercentage),
    accuracy: r.computeAccuracy(positions),
    estimatedElo,
  };
};

const synthetic = (r: Review) => {
  const winPct = {
    cp: A05_WIN_CP.map((cp) => [
      cp,
      r.getLineWinPercentage(scoreLine(cp, null)),
    ]),
    mate: A05_WIN_MATE.map((mate) => [
      mate,
      r.getLineWinPercentage(scoreLine(null, mate)),
    ]),
    neither: attempt(() => r.getLineWinPercentage(scoreLine(null, null))),
    firstLine: r.getPositionWinPercentage(A05_FIRST_LINE),
  };

  const walks: Record<string, unknown> = {};
  for (const n of A05_WALK_LENGTHS) {
    const positions = a05Walk(n);
    walks[`n${n}`] = {
      accuracy: attempt(() => r.computeAccuracy(positions)),
      elo: attempt(
        () =>
          r.computeEstimatedElo(
            positions,
            A05_WALK_RATINGS.white,
            A05_WALK_RATINGS.black
          ) ?? null
      ),
      eloNoRatings: attempt(() => r.computeEstimatedElo(positions) ?? null),
    };
  }

  const raw: Record<string, unknown> = {};
  for (const [name, entry] of Object.entries(A05_RAW)) {
    raw[name] = r.parseEvaluationResults(entry.lines, entry.fen);
  }

  const sortCases = A05_SORT_CASES.map(([[aCp, aMate], [bCp, bMate]]) => [
    aCp,
    aMate,
    bCp,
    bMate,
    r.sortLines(scoreLine(aCp, aMate), scoreLine(bCp, bMate)),
  ]);

  const props = A05_PROPS.map(([line, property]) => [
    line,
    property,
    r.getResultProperty(line, property) ?? null,
  ]);

  const classification: Record<string, unknown> = {};
  for (const [name, c] of Object.entries(a05ClassificationCases())) {
    const out = r.getMovesClassification(c.positions, c.uci, c.fens);
    classification[name] = {
      classification: out.map((p) => p.moveClassification ?? null),
      opening: out.map((p) => p.opening ?? null),
      winPercentage: c.positions.map(r.getPositionWinPercentage),
      positionsKept: out.every((p, i) => {
        const rest: Partial<PositionEval> = { ...p };
        delete rest.moveClassification;
        delete rest.opening;
        return JSON.stringify(rest) === JSON.stringify(c.positions[i]);
      }),
    };
  }

  return { winPct, walks, raw, sortCases, props, classification };
};

export const run = async () => {
  const r = await import("../../src/lib/review");
  const games: Record<string, unknown> = {};
  for (const game of loadGames()) games[game.id] = gameEntry(r, game);
  return { games, synthetic: synthetic(r) };
};
