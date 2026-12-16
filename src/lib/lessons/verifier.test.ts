// Tests the engine checks of scripts/lessons/verify-core.ts with a fake engine.
import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import {
  verifyLesson,
  DEFAULT_VERIFY_OPTIONS,
  Engine,
} from "../../../scripts/lessons/verify-core";
import type { SearchResult } from "../../../scripts/lessons/stockfish";
import { formatCp, scoreToCp } from "../../../scripts/lessons/stockfish";
import { fixtureLesson } from "./testFixtures";

/**
 * Fake engine: `scores` gives a move's score (mover's view) by UCI, other
 * moves score -50. `rest(fen)` overrides every move of a position. A
 * position's score is the best of its moves.
 */
const fakeEngine = (
  scores: Record<string, number>,
  rest: (fen: string) => number | undefined = () => undefined
): Engine => ({
  async search(fen, _depth, opts = {}) {
    const chess = new Chess(fen);
    const moves = chess
      .moves({ verbose: true })
      .map((m) => `${m.from}${m.to}${m.promotion ?? ""}`);
    const allowed = opts.searchmoves?.length
      ? moves.filter((m) => opts.searchmoves!.includes(m))
      : moves;
    const lines = allowed
      .map((m) => ({
        multipv: 0,
        depth: 18,
        cp: rest(fen) ?? scores[m] ?? -50,
        pv: [m],
      }))
      .sort((a, b) => b.cp - a.cp)
      .slice(0, opts.multiPv ?? 1)
      .map((l, i) => ({ ...l, multipv: i + 1 }));
    const r: SearchResult = { bestmove: lines[0]?.pv[0] ?? "(none)", lines };
    return r;
  },
});

/** After 1.g4 d5 White is worse: every white move scores -150 there. */
const afterG4 = (fen: string) =>
  fen.includes("/6P1/") && fen.includes(" w ") ? -150 : undefined;

describe("verifyLesson", () => {
  it("passes when expected moves are best and mistakes lose enough", async () => {
    const engine = fakeEngine(
      {
        e2e4: 30,
        d2d4: 20,
        g2g4: -120,
        d7d5: 120,
        g1f3: 30,
        f1c4: 20,
        c2c4: 30,
      },
      afterG4
    );
    const r = await verifyLesson(engine, fixtureLesson(), "x.json");
    expect(r.failures).toEqual([]);
    expect(r.details.length).toBeGreaterThan(5);
  });

  it("fails expected moves outside the margin, weak mistakes and engine-best mistakes", async () => {
    const engine = fakeEngine({
      e2e4: 30,
      d2d4: 20,
      g2g4: 100,
      b1c3: 200,
      d7d5: 0,
    });
    const r = await verifyLesson(engine, fixtureLesson(), "x.json");
    const text = r.failures.join("\n");
    expect(text).toMatch(/expected e4 loses 170 cp/);
    expect(text).toMatch(
      /mistake g4: is the engine's first choice|mistake g4: only/
    );
  });

  it("checks practical margins and opponent mistakes", async () => {
    const lesson = fixtureLesson();
    lesson.lines[0].steps[0].practical = { margin: 300, reason: "Test." };
    lesson.lines[0].steps[1].opponentMistake = {};
    lesson.lines[0].minEndEval = 500;
    const engine = fakeEngine(
      {
        e2e4: 30,
        d2d4: 20,
        g2g4: -120,
        d7d5: 120,
        e7e5: 125,
        g1f3: 30,
        f1c4: 20,
        c2c4: 30,
      },
      afterG4
    );
    const r = await verifyLesson(
      engine,
      lesson,
      "x.json",
      DEFAULT_VERIFY_OPTIONS
    );
    expect(r.warnings.join("\n")).toMatch(/practical margin is not needed/);
    expect(r.failures.join("\n")).toMatch(
      /marked as an opponent mistake but loses only/
    );
    expect(r.failures.join("\n")).toMatch(/below minEndEval/);
  });

  it("reports invalid files without using the engine", async () => {
    const r = await verifyLesson(fakeEngine({}), { id: "a.b" }, "x.json");
    expect(r.lessonId).toBe("a.b");
    expect(r.failures.length).toBeGreaterThan(0);
  });

  it("formats scores", () => {
    expect(formatCp(35)).toBe("+0.35");
    expect(formatCp(-120)).toBe("-1.20");
    expect(formatCp(scoreToCp("mate", 2))).toBe("#2");
    expect(formatCp(scoreToCp("mate", -1))).toBe("-#1");
    expect(formatCp(scoreToCp("mate", 0))).toBe("checkmated");
  });
});
