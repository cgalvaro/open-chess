import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GOLDEN, ROOT, jsonView, readJson, stableStringify } from "../lib/common";
import { B1D, B1dReport, b1cPositions, explainHumanMismatch } from "../lib/daro";
import { Golden, compare } from "../lib/harness";
import { rulesFor } from "../lib/policy";
import { run } from "../adapters/b1d.new";

// B1d: the Rust human model (through the WebAssembly build) against the
// golden recorded from human.ts and engine.ts (frozen since B1f removed the
// TS engine and the .old adapter): levels 400 to 2000 step 200,
// the 500 B1c positions, seeds 1 to 5 (22,500 getDaroMove answers).
//
// Gate (docs/RUST_MIGRATION.md, B1d): the same move in 99.5 % or more of the
// cases at every level; a differing move only counts as explained when the
// WASM trace shows a Gaussian sample whose bits differ from the TS sample at
// the same point of the seeded stream, with depth and nodes (integer paths)
// unchanged. Everything else (depth, nodes, the evaluation of a matching
// move, the Gaussian samples) must be exact. The report
// parity/reports/b1d.json holds the agreement per level and every mismatch
// with both noise values.

const MIN_AGREEMENT = 0.995;

const split = (answer: string) => {
  const [move, evaluation, depth, nodes] = answer.split(" ");
  return { move, evaluation, depth, nodes };
};

describe("parity b1d", () => {
  it("plays the TS human model's moves", { timeout: 3_600_000 }, async () => {
    const goldenPath = join(GOLDEN, "b1d.json");
    if (!existsSync(goldenPath)) throw new Error("no golden for b1d: run npm run parity:record -- b1d");
    const golden = readJson<Golden>(goldenPath);
    const g = golden.data as B1dReport;
    const which = "new";
    const a = jsonView(await run()) as B1dReport;

    // Everything but the per-case answers is compared exactly.
    const frame = (r: B1dReport) => ({ ...r, levels: r.levels.map((l) => ({ elo: l.elo, srcs: l.positions.map((p) => p.src) })) });
    const exact = compare(frame(g), frame(a), rulesFor("b1d"));

    const positions = b1cPositions();
    const hard: { elo: number; src: string; seed: number; golden: string; actual: string }[] = [];
    const mismatches: unknown[] = [];
    const perLevel = g.levels.map((gl, li) => {
      const al = a.levels[li];
      let cases = 0;
      let identical = 0;
      gl.positions.forEach((gp, pi) => {
        gp.answers.forEach((gAnswer, si) => {
          cases++;
          const aAnswer = al?.positions[pi]?.answers[si] ?? "";
          if (gAnswer === aAnswer) {
            identical++;
            return;
          }
          const seed = B1D.seeds[si];
          const ga = split(gAnswer);
          const aa = split(aAnswer);
          const entry = { elo: gl.elo, src: gp.src, seed, golden: gAnswer, actual: aAnswer };
          if (ga.move === aa.move || ga.depth !== aa.depth || ga.nodes !== aa.nodes) {
            hard.push(entry);
            return;
          }
          const p = positions[pi];
          const why = explainHumanMismatch(p.fen, p.moves ?? [], gl.elo, seed);
          mismatches.push({ ...entry, fen: p.fen, moves: (p.moves ?? []).join(" "), ...why });
          if (!why.floatDifference) hard.push(entry);
        });
      });
      return { elo: gl.elo, cases, identical, agreement: identical / cases };
    });
    const total = perLevel.reduce((n, l) => n + l.cases, 0);
    const same = perLevel.reduce((n, l) => n + l.identical, 0);
    const passed =
      exact.count === 0 && hard.length === 0 && perLevel.every((l) => l.agreement >= MIN_AGREEMENT);

    mkdirSync(join(ROOT, "parity/reports"), { recursive: true });
    writeFileSync(
      join(ROOT, "parity/reports", "b1d.json"),
      stableStringify({
        item: "b1d",
        adapter: which,
        goldenRecordedAt: golden.recordedAt,
        gate: { minAgreementPerLevel: MIN_AGREEMENT, mismatchesMustBeFloatDifferences: true },
        passed,
        cases: total,
        identical: same,
        agreement: same / total,
        perLevel,
        exactDifferences: exact.count,
        firstExactDifferences: exact.first,
        unexplained: hard,
        mismatches,
      }) + "\n"
    );
    expect(exact.first).toEqual([]);
    expect(hard).toEqual([]);
    for (const l of perLevel) expect(l.agreement, `level ${l.elo}`).toBeGreaterThanOrEqual(MIN_AGREEMENT);
  });
});
