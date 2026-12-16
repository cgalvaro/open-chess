// Engine agreement (A7 gate): how closely does a candidate UCI engine agree
// with the recorded reference (FX-EVALS, Stockfish 18 lite) on the review of
// FX-GAMES, and does it solve puzzles. Thresholds are the ones in
// docs/RUST_MIGRATION.md item A7 (overridden by docs/CAISSA.md when stricter).
//
//   npm run parity:engine -- --engine <name|path> [--depth 14] [--multipv 3]
//        [--games id1,id2|all] [--max-positions N] [--puzzles 500] [--jobs 3]
//
// --engine takes a built-in name (stockfish-18-lite, the reference itself) or
// a path: a native UCI binary, or a stockfish.js style *.js build that runs
// under Node. It runs the engine as a child process, so it needs no browser;
// the plan's headless-Chrome variant measures the same quantities through the
// WASM build. The review maths is the app's own (current code, black box).
import { Chess } from "chess.js";
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { computeAccuracy } from "@/lib/review";
import { getMovesClassification } from "@/lib/review";
import { parseEvaluationResults } from "@/lib/review";
import {
  FxGame,
  ROOT,
  loadEvals,
  loadGames,
  loadPositions,
  rawLines,
  stableStringify,
} from "../../parity/lib/common";
import { terminalPosition } from "../../parity/lib/pipeline";

const arg = (n: string, d: string) => {
  const i = process.argv.indexOf(`--${n}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : d;
};
const engineArg = arg("engine", "");
if (!engineArg) {
  console.error(
    "usage: npm run parity:engine -- --engine <stockfish-18-lite|path> [--depth 14] [--multipv 3] [--games all] [--max-positions N] [--puzzles 500]"
  );
  process.exit(2);
}
const DEPTH = Number(arg("depth", "14"));
const MULTIPV = Number(arg("multipv", "3"));
const MAX_POSITIONS = Number(arg("max-positions", "0"));
const PUZZLES = Number(arg("puzzles", "500"));
const JOBS = Number(arg("jobs", "3"));

const BUILTIN: Record<string, string> = {
  "stockfish-18-lite": join(
    ROOT,
    "public/engines/stockfish-18/stockfish-18-lite-single.js"
  ),
};
const enginePath = BUILTIN[engineArg] ?? engineArg;
const command: [string, string[]] = enginePath.endsWith(".js")
  ? [process.execPath, [enginePath]]
  : [enginePath, []];

const open = () => {
  const proc = spawn(command[0], command[1], {
    stdio: ["pipe", "pipe", "ignore"],
  });
  const lines: string[] = [];
  let buffer = "";
  let wake: (() => void) | null = null;
  proc.stdout.setEncoding("utf8");
  proc.stdout.on("data", (c: string) => {
    buffer += c;
    for (let nl = buffer.indexOf("\n"); nl >= 0; nl = buffer.indexOf("\n")) {
      lines.push(buffer.slice(0, nl).trim());
      buffer = buffer.slice(nl + 1);
    }
    wake?.();
  });
  const until = (prefix: string) =>
    new Promise<string[]>((resolve) => {
      const check = () => {
        const i = lines.findIndex((l) => l.startsWith(prefix));
        if (i >= 0) {
          wake = null;
          resolve(lines.splice(0, i + 1));
        }
      };
      wake = check;
      check();
    });
  return {
    send: (c: string) => proc.stdin.write(c + "\n"),
    until,
    quit: () => (proc.stdin.write("quit\n"), proc.kill()),
  };
};

const startEngine = async (multipv: number) => {
  const e = open();
  e.send("uci");
  await e.until("uciok");
  e.send(`setoption name MultiPV value ${multipv}`);
  e.send("ucinewgame");
  e.send("isready");
  await e.until("readyok");
  return e;
};

const search = async (
  e: ReturnType<typeof open>,
  fen: string,
  depth: number
) => {
  e.send(`position fen ${fen}`);
  e.send(`go depth ${depth}`);
  return e.until("bestmove");
};

const isBad = (c?: string) => c === "blunder" || c === "mistake";
const isWorseThanOkay = (c?: string) =>
  c === "blunder" || c === "mistake" || c === "inaccuracy";

const reviewFrom = (game: FxGame, rows: { fen: string; raw: string[] }[]) => {
  const positions = rows.map(
    (r, i) =>
      terminalPosition(game.fens[i]) ?? parseEvaluationResults(r.raw, r.fen)
  );
  const classified = getMovesClassification(
    positions as never,
    game.uci,
    game.fens
  );
  return {
    classes: classified.map((p) => p.moveClassification as string | undefined),
    accuracy: computeAccuracy(positions as never),
  };
};

const main = async () => {
  const wanted = arg("games", "all");
  const games = loadGames().filter(
    (g) => wanted === "all" || wanted.split(",").includes(g.id)
  );
  const totals = {
    moves: 0,
    agree: 0,
    refBad: 0,
    refBadFlagged: 0,
    refGood: 0,
    candBlunderOnGood: 0,
  };
  const accDiffs: number[] = [];
  const perGame: Record<string, unknown> = {};
  const queue = [...games];
  const worker = async () => {
    for (let g = queue.shift(); g; g = queue.shift()) {
      const ref = loadEvals(g.id);
      const limit = MAX_POSITIONS
        ? Math.min(MAX_POSITIONS, g.fens.length)
        : g.fens.length;
      const sub: FxGame = {
        ...g,
        fens: g.fens.slice(0, limit),
        uci: g.uci.slice(0, limit - 1),
      };
      const e = await startEngine(MULTIPV);
      const candRows: { fen: string; raw: string[] }[] = [];
      for (const fen of sub.fens) {
        const c = new Chess(fen);
        candRows.push({
          fen,
          raw:
            c.isCheckmate() || c.isStalemate()
              ? []
              : await search(e, fen, DEPTH),
        });
      }
      e.quit();
      const refR = reviewFrom(
        sub,
        sub.fens.map((fen, i) => ({ fen, raw: rawLines(ref[i]) }))
      );
      const candR = reviewFrom(sub, candRows);
      let agree = 0;
      for (let i = 1; i < sub.fens.length; i++) {
        const a = refR.classes[i];
        const b = candR.classes[i];
        totals.moves++;
        if (a === b) agree++, totals.agree++;
        if (isBad(a))
          totals.refBad++, isWorseThanOkay(b) && totals.refBadFlagged++;
        if (a === "best" || a === "excellent")
          totals.refGood++, b === "blunder" && totals.candBlunderOnGood++;
      }
      const d = [
        Math.abs(refR.accuracy.white - candR.accuracy.white),
        Math.abs(refR.accuracy.black - candR.accuracy.black),
      ];
      accDiffs.push(...d);
      perGame[g.id] = {
        moves: sub.fens.length - 1,
        agreement: sub.fens.length > 1 ? agree / (sub.fens.length - 1) : null,
        accuracyDiff: d,
      };
      console.log(
        `${g.id}: ${((agree / Math.max(1, sub.fens.length - 1)) * 100).toFixed(1)} % agree`
      );
    }
  };
  await Promise.all(Array.from({ length: JOBS }, worker));

  // Puzzles rated 800 to 2000: does the engine find the first solver move?
  let solved = 0;
  let tried = 0;
  let mateSolved = 0;
  let mateTried = 0;
  if (PUZZLES > 0) {
    const bands = JSON.parse(
      readFileSync(join(ROOT, "public/puzzles/index.json"), "utf8")
    ).bands as { file: string }[];
    const byId = new Map<string, [string, string, string, number]>();
    for (const b of bands) {
      for (const r of JSON.parse(
        readFileSync(join(ROOT, "public/puzzles", b.file), "utf8")
      ) as [string, string, string, number][])
        byId.set(r[0], r);
    }
    const picks = loadPositions()
      .filter((p) => p.src.startsWith("puzzle:"))
      .map((p) => byId.get(p.src.slice(7))!)
      .filter((r) => r && r[3] >= 800 && r[3] <= 2000)
      .slice(0, PUZZLES);
    const e = await startEngine(1);
    for (const r of picks) {
      const chess = new Chess(`${r[1]} 0 1`);
      const moves = r[2].split(" ");
      const play = (m: string) =>
        chess.move({
          from: m.slice(0, 2),
          to: m.slice(2, 4),
          promotion: m.slice(4, 5) || undefined,
        });
      play(moves[0]);
      const afterFirst = chess.fen();
      const rest = new Chess(afterFirst);
      for (const m of moves.slice(1))
        rest.move({
          from: m.slice(0, 2),
          to: m.slice(2, 4),
          promotion: m.slice(4, 5) || undefined,
        });
      const isMate = rest.isCheckmate();
      const best = (await search(e, afterFirst, DEPTH))
        .find((l) => l.startsWith("bestmove"))
        ?.split(" ")[1];
      // A mate in one has several answers; any move that mates counts.
      let ok = best === moves[1];
      if (!ok && isMate && best) {
        const t = new Chess(afterFirst);
        try {
          t.move({
            from: best.slice(0, 2),
            to: best.slice(2, 4),
            promotion: best.slice(4, 5) || undefined,
          });
          ok = t.isCheckmate() && moves.length === 2;
        } catch {
          ok = false;
        }
      }
      tried++;
      if (ok) solved++;
      if (isMate) mateTried++, ok && mateSolved++;
    }
    e.quit();
  }

  const pct = (a: number, b: number) => (b ? (100 * a) / b : null);
  const metrics = {
    classificationAgreementPct: pct(totals.agree, totals.moves),
    mistakeBlunderFlaggedPct: pct(totals.refBadFlagged, totals.refBad),
    candidateBlunderOnBestOrExcellentPct: pct(
      totals.candBlunderOnGood,
      totals.refGood
    ),
    meanAbsAccuracyDiff: accDiffs.length
      ? accDiffs.reduce((a, b) => a + b, 0) / accDiffs.length
      : null,
    puzzleFirstMovePct: pct(solved, tried),
    matePuzzlePct: pct(mateSolved, mateTried),
  };
  const checks: [string, number | null, string, (v: number) => boolean][] = [
    [
      "classification agreement",
      metrics.classificationAgreementPct,
      ">= 80 %",
      (v) => v >= 80,
    ],
    [
      "Mistake or Blunder flagged Inaccuracy or worse",
      metrics.mistakeBlunderFlaggedPct,
      ">= 95 %",
      (v) => v >= 95,
    ],
    [
      "candidate Blunder where reference says Best or Excellent",
      metrics.candidateBlunderOnBestOrExcellentPct,
      "<= 1 %",
      (v) => v <= 1,
    ],
    [
      "mean absolute accuracy difference",
      metrics.meanAbsAccuracyDiff,
      "<= 4 points",
      (v) => v <= 4,
    ],
    [
      "puzzle first move found",
      metrics.puzzleFirstMovePct,
      ">= 92 %",
      (v) => v >= 92,
    ],
    ["mate puzzles", metrics.matePuzzlePct, ">= 98 %", (v) => v >= 98],
  ];
  const lines = checks.map(
    ([name, v, rule, ok]) =>
      `${v === null ? "n/a " : ok(v) ? "PASS" : "FAIL"}  ${name}: ${v === null ? "no data" : v.toFixed(2)} (${rule})`
  );
  console.log(lines.join("\n"));
  mkdirSync(join(ROOT, "parity/reports"), { recursive: true });
  writeFileSync(
    join(
      ROOT,
      "parity/reports",
      `engine-${engineArg.replace(/[^a-z0-9.-]/gi, "_")}.json`
    ),
    stableStringify({
      engine: engineArg,
      depth: DEPTH,
      multiPv: MULTIPV,
      positionsCap: MAX_POSITIONS || "all",
      puzzlesTried: tried,
      metrics,
      checks: lines,
      perGame,
    }) + "\n"
  );
  process.exit(checks.some(([, v, , ok]) => v !== null && !ok(v)) ? 1 : 0);
};

void main();
