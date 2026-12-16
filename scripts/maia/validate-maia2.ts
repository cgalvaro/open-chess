// Validates the shipped Maia-2 model and our encoding before the ladder relies
// on it. Results are recorded in docs/BOTS.md.
//
// Usage:
//   STOCKFISH_PATH=/path/to/stockfish npx tsx scripts/maia/validate-maia2.ts \
//     [--model public/maia/maia2-rapid.onnx] [--depth 12] [--out r.json]
//
// What it checks, over about 210 positions (openings, real game middlegames
// and endgames from the puzzle set, Stockfish self-play positions, and
// hand-made promotion, en passant and castling cases) at seven ratings from
// 600 to 2400:
// - every masked top move is legal (chess.js), and how often the unmasked
//   argmax is already legal (a wrong encoding makes it illegal nonsense)
// - Stockfish loss of the top move and the expected loss under the policy,
//   with our sampling rule and without it, per rating: it should rise as the
//   rating falls
// - opening moves: mass on named opening lines, top moves at the start
// - distribution shift between ratings (total variation, entropy)
// - single-thread inference time per position

import { readFileSync, writeFileSync } from "node:fs";
import { Chess } from "chess.js";
import { createRng } from "../../src/lib/rng";
import {
  eloBucket,
  encodeMaia2,
  MAIA2_INPUT_SIZE,
  MAIA2_MOVE_COUNT,
  maskedPolicy,
  MovePolicy,
} from "../../src/lib/bots/maia/encoding";
import {
  DEFAULT_SAMPLING,
  filterPolicy,
} from "../../src/lib/bots/maia/sampling";
import { createNodeMaiaSession } from "./nodeSession";
import { scoreToCp, UciProcess, winningChances } from "./uci";

const bucketOf = (elo: number) => BigInt64Array.of(BigInt(eloBucket(elo)));

const args = process.argv.slice(2);
const arg = (name: string, fallback: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const MODEL = arg("model", "public/maia/maia2-rapid.onnx");
const DEPTH = Number(arg("depth", "12"));
const OUT = arg("out", "");
const ELOS = [600, 900, 1200, 1500, 1800, 2100, 2400];
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const sfPath = process.env.STOCKFISH_PATH;
if (!sfPath) throw new Error("Set STOCKFISH_PATH to a native Stockfish binary");

interface Case {
  fen: string;
  kind: "opening" | "game" | "selfplay" | "special";
  note?: string;
}

const rng = createRng(20261215);
const pick = <T>(list: T[]): T => list[Math.floor(rng() * list.length)];
const boardKey = (fen: string) => fen.split(" ").slice(0, 2).join(" ");

// Named opening lines: position (board and side) -> next moves in some line.
const linesFile = JSON.parse(
  readFileSync("public/openings/lines.json", "utf8")
) as {
  families: { lines: [string, string, string][] }[];
};
const bookNext = new Map<string, Set<string>>();
const allLines: string[][] = [];
for (const family of linesFile.families) {
  for (const [, , san] of family.lines) {
    const chess = new Chess();
    const ucis: string[] = [];
    for (const s of san.split(" ")) {
      const before = boardKey(chess.fen());
      const m = chess.move(s);
      const uci = m.from + m.to + (m.promotion ?? "");
      ucis.push(uci);
      if (!bookNext.has(before)) bookNext.set(before, new Set());
      bookNext.get(before)!.add(uci);
    }
    allLines.push(ucis);
  }
}

const cases: Case[] = [];
const seen = new Set<string>();
const addCase = (c: Case) => {
  const k = boardKey(c.fen);
  if (seen.has(k)) return false;
  const chess = new Chess(c.fen);
  if (chess.isGameOver()) return false;
  seen.add(k);
  cases.push(c);
  return true;
};

// 1. Opening positions: a random named line cut at a random ply (1 to 14).
let openings = 0;
while (openings < 60) {
  const line = pick(allLines);
  const ply = 1 + Math.floor(rng() * Math.min(line.length, 14));
  const chess = new Chess();
  for (const m of line.slice(0, ply)) chess.move(m);
  if (addCase({ fen: chess.fen(), kind: "opening" })) openings++;
}

// 2. Real game positions from the Lichess puzzle set, all rating buckets:
// the position as stored (before the blunder) and after the first move.
const buckets = [600, 800, 1000, 1200, 1400, 1600, 1800, 2000, 2200];
for (const b of buckets) {
  const rows = JSON.parse(
    readFileSync(`public/puzzles/b${b}.json`, "utf8")
  ) as [string, string, string][];
  let n = 0;
  while (n < 8) {
    const [, fen, moves] = pick(rows);
    const full = `${fen} 0 30`;
    if (rng() < 0.5) {
      if (addCase({ fen: full, kind: "game" })) n++;
    } else {
      const chess = new Chess(full);
      const first = moves.split(" ")[0];
      chess.move({
        from: first.slice(0, 2),
        to: first.slice(2, 4),
        promotion: first[4],
      });
      if (addCase({ fen: chess.fen(), kind: "game" })) n++;
    }
  }
}

// 4. Hand-made special cases.
const SPECIAL: [string, string][] = [
  ["8/P7/8/8/8/8/6k1/4K3 w - - 0 60", "white promotes on a8"],
  ["4k3/8/8/8/8/8/p5K1/8 b - - 0 60", "black promotes on a1"],
  ["1r2k3/P7/8/8/8/8/6K1/8 w - - 0 60", "white promotion with capture on b8"],
  ["8/8/8/8/8/5k2/7p/6NK b - - 0 70", "black promotes, knight on g1"],
  ["8/8/8/8/8/8/1p4k1/R3K3 b - - 0 70", "black promotion with rook capture"],
  ["6k1/5ppp/8/8/8/8/1p3PPP/2R3K1 b - - 0 40", "black pawn on b2, rook c1"],
  [
    "rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3",
    "white en passant exf6",
  ],
  [
    "rnbqkbnr/pppp1ppp/8/8/3PpP2/8/PPP1P1PP/RNBQKBNR b KQkq f3 0 3",
    "black en passant exf3",
  ],
  [
    "rnbqkbnr/pp2pppp/8/2ppP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3",
    "white en passant exd6",
  ],
  [
    "r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 6 8",
    "both sides may castle both ways",
  ],
  [
    "r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R b KQkq - 6 8",
    "black to move, all castling",
  ],
  [
    "r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w Qk - 6 8",
    "white only O-O-O",
  ],
  [
    "r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R b Kq - 6 8",
    "black only O-O-O",
  ],
  [
    "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
    "Italian, white may castle",
  ],
  [
    "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R b KQkq - 0 4",
    "Italian, black may castle",
  ],
  [
    "r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4",
    "black is mated (skipped)",
  ],
  [
    "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 3",
    "white mate in one Qxf7",
  ],
  [
    "rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3",
    "white is mated (skipped)",
  ],
  [
    "rnbqkbnr/ppppp2p/5p2/6p1/4P3/2N5/PPPP1PPP/R1BQKBNR w KQkq - 0 3",
    "white mate in one Qh5",
  ],
  [
    "r1bqkbnr/pppp1ppp/2n5/4p3/3QP3/8/PPP2PPP/RNB1KBNR b KQkq - 0 3",
    "white queen en prise to Nxd4",
  ],
  ["k7/8/8/8/8/8/8/K6R w - - 0 50", "rook endgame mate pattern"],
  ["8/8/4k3/8/2p5/8/1P6/4K3 w - - 0 50", "pawn race"],
];
for (const [fen, note] of SPECIAL) addCase({ fen, kind: "special", note });

const main = async () => {
  const sf = new UciProcess(sfPath);
  await sf.init({ Threads: "1", Hash: "64" });

  // 3. Stockfish self-play at varied UCI_Elo from a named opening.
  const player = new UciProcess(sfPath);
  await player.init({ Threads: "1", Hash: "16", UCI_LimitStrength: "true" });
  let selfplay = 0;
  while (selfplay < 60) {
    const elo = 1400 + Math.floor(rng() * 9) * 100;
    player.send(`setoption name UCI_Elo value ${elo}`);
    await player.newGame();
    const line = pick(allLines).slice(0, 6);
    const chess = new Chess();
    for (const m of line) chess.move(m);
    const targets = new Set([
      20 + Math.floor(rng() * 20),
      45 + Math.floor(rng() * 30),
      80 + Math.floor(rng() * 40),
    ]);
    const moves = [...line];
    while (!chess.isGameOver() && moves.length < 130) {
      const { bestmove } = await player.go(
        `startpos moves ${moves.join(" ")}`,
        "movetime 15"
      );
      chess.move({
        from: bestmove.slice(0, 2),
        to: bestmove.slice(2, 4),
        promotion: bestmove[4],
      });
      moves.push(bestmove);
      if (targets.has(moves.length) && selfplay < 60) {
        if (addCase({ fen: chess.fen(), kind: "selfplay" })) selfplay++;
      }
    }
  }
  player.close();

  console.log(`Positions: ${cases.length}`);
  const kinds = new Map<string, number>();
  for (const c of cases) kinds.set(c.kind, (kinds.get(c.kind) ?? 0) + 1);
  console.log([...kinds].map(([k, n]) => `${k} ${n}`).join(", "));
  const blackToMove = cases.filter((c) => c.fen.split(" ")[1] === "b").length;
  console.log(`Black to move: ${blackToMove}`);

  // Model.
  const t0 = performance.now();
  console.error("Loading the model");
  const session = await createNodeMaiaSession(MODEL);
  console.error("Model loaded, running the policy");
  const loadMs = performance.now() - t0;

  const policies: MovePolicy[][][] = []; // [case][elo]
  const times: number[] = [];
  let unmaskedLegal = 0;
  let unmaskedTotal = 0;
  let maskedIllegal = 0;
  for (const c of cases) {
    const input = encodeMaia2(c.fen);
    const row: MovePolicy[][] = [];
    for (const elo of ELOS) {
      const t = performance.now();
      const { logitsMove } = await session.run(
        input.planes.slice(),
        bucketOf(elo),
        bucketOf(elo),
        1
      );
      times.push(performance.now() - t);
      const policy = maskedPolicy(input, logitsMove);
      row.push(policy);
      // Unmasked argmax: legal if it maps to a legal move.
      let best = 0;
      for (let i = 1; i < MAIA2_MOVE_COUNT; i++)
        if (logitsMove[i] > logitsMove[best]) best = i;
      unmaskedTotal++;
      if (input.legal.some((m) => m.index === best)) unmaskedLegal++;
      const chess = new Chess(c.fen);
      try {
        const top = policy[0].uci;
        chess.move({
          from: top.slice(0, 2),
          to: top.slice(2, 4),
          promotion: top[4],
        });
      } catch {
        maskedIllegal++;
      }
    }
    policies.push(row);
  }

  // Batch timing (7 ratings of one position in one call).
  const batchTimes: number[] = [];
  for (const c of cases.slice(0, 40)) {
    const input = encodeMaia2(c.fen);
    const boards = new Float32Array(ELOS.length * MAIA2_INPUT_SIZE);
    ELOS.forEach((_, k) => boards.set(input.planes, k * MAIA2_INPUT_SIZE));
    const t = performance.now();
    await session.run(
      boards,
      BigInt64Array.from(ELOS.map((e) => BigInt(eloBucket(e)))),
      BigInt64Array.from(ELOS.map((e) => BigInt(eloBucket(e)))),
      ELOS.length
    );
    batchTimes.push(performance.now() - t);
  }

  // Stockfish losses for every move that carries mass at some rating.
  const lossCache = new Map<string, { cp: number; wc: number }>();
  const caseBest: number[] = [];
  for (let ci = 0; ci < cases.length; ci++) {
    const c = cases[ci];
    if (ci % 20 === 0) console.error(`Stockfish losses ${ci}/${cases.length}`);
    const root = await sf.go(`fen ${c.fen}`, `depth ${DEPTH}`);
    const bestCp = scoreToCp(root.score);
    caseBest.push(bestCp);
    const need = new Set<string>();
    for (const policy of policies[ci]) {
      let mass = 0;
      for (const m of policy.slice(0, 8)) {
        need.add(m.uci);
        mass += m.p;
        if (mass >= 0.95) break;
      }
    }
    for (const uci of need) {
      let cp: number;
      if (uci === root.bestmove) cp = bestCp;
      else {
        const child = await sf.go(
          `fen ${c.fen} moves ${uci}`,
          `depth ${DEPTH - 1}`
        );
        const chess = new Chess(c.fen);
        chess.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci[4],
        });
        cp = chess.isCheckmate()
          ? 10000
          : chess.isDraw()
            ? 0
            : -scoreToCp(child.score);
      }
      const lossCp = Math.max(
        0,
        Math.min(1000, Math.min(bestCp, 1000) - Math.min(cp, 1000))
      );
      const wc = Math.max(
        0,
        (winningChances(bestCp) - winningChances(cp)) * 50
      );
      lossCache.set(`${ci} ${uci}`, { cp: lossCp, wc });
    }
  }
  sf.close();

  const lossOf = (ci: number, uci: string) => lossCache.get(`${ci} ${uci}`);
  const expected = (ci: number, policy: MovePolicy[]) => {
    let sp = 0;
    let cp = 0;
    let wc = 0;
    let blunder = 0;
    for (const m of policy) {
      const l = lossOf(ci, m.uci);
      if (!l) continue;
      sp += m.p;
      cp += m.p * l.cp;
      wc += m.p * l.wc;
      if (l.wc >= 15) blunder += m.p;
    }
    return { cp: cp / sp, wc: wc / sp, blunder: blunder / sp, covered: sp };
  };

  const report: Record<string, unknown> = {
    model: MODEL,
    positions: cases.length,
    kinds: Object.fromEntries(kinds),
    blackToMove,
    loadMs: Math.round(loadMs),
  };
  const sorted = [...times].sort((a, b) => a - b);
  const q = (p: number) => sorted[Math.floor(p * (sorted.length - 1))];
  report.inferenceMs = {
    median: +q(0.5).toFixed(1),
    p90: +q(0.9).toFixed(1),
    max: +sorted[sorted.length - 1].toFixed(1),
    batch7Median: +[...batchTimes]
      .sort((a, b) => a - b)
      [Math.floor(batchTimes.length / 2)].toFixed(1),
  };
  report.legality = {
    maskedTopIllegal: maskedIllegal,
    checked: unmaskedTotal,
    unmaskedArgmaxLegalRate: +(unmaskedLegal / unmaskedTotal).toFixed(4),
  };

  const perElo = ELOS.map((elo, ei) => {
    let top = 0;
    let topWc = 0;
    let topBlunder = 0;
    let exp = 0;
    let expWc = 0;
    let expBlunder = 0;
    let rule = 0;
    let ruleWc = 0;
    let ruleBlunder = 0;
    let entropy = 0;
    let coverage = 0;
    for (let ci = 0; ci < cases.length; ci++) {
      const policy = policies[ci][ei];
      const l = lossOf(ci, policy[0].uci)!;
      top += l.cp;
      topWc += l.wc;
      if (l.wc >= 15) topBlunder++;
      const e = expected(ci, policy);
      exp += e.cp;
      expWc += e.wc;
      expBlunder += e.blunder;
      coverage += e.covered;
      const r = expected(ci, filterPolicy(policy, DEFAULT_SAMPLING));
      rule += r.cp;
      ruleWc += r.wc;
      ruleBlunder += r.blunder;
      entropy -= policy.reduce(
        (s, m) => s + (m.p > 0 ? m.p * Math.log2(m.p) : 0),
        0
      );
    }
    const n = cases.length;
    return {
      elo,
      topMoveCpLoss: +(top / n).toFixed(1),
      topMoveWinPctLoss: +(topWc / n).toFixed(2),
      topMoveBlunderRate: +(topBlunder / n).toFixed(3),
      policyCpLoss: +(exp / n).toFixed(1),
      policyWinPctLoss: +(expWc / n).toFixed(2),
      policyBlunderRate: +(expBlunder / n).toFixed(3),
      sampledCpLoss: +(rule / n).toFixed(1),
      sampledWinPctLoss: +(ruleWc / n).toFixed(2),
      sampledBlunderRate: +(ruleBlunder / n).toFixed(3),
      entropyBits: +(entropy / n).toFixed(2),
      evaluatedMass: +(coverage / n).toFixed(3),
    };
  });
  report.perElo = perElo;

  // Distribution shift.
  const tv = (a: MovePolicy[], b: MovePolicy[]) => {
    const m = new Map<string, number>();
    for (const x of a) m.set(x.uci, x.p);
    let d = 0;
    for (const y of b) d += Math.abs((m.get(y.uci) ?? 0) - y.p);
    return d / 2;
  };
  const shift: Record<string, number> = {};
  const i1500 = ELOS.indexOf(1500);
  for (let ei = 0; ei < ELOS.length; ei++) {
    if (ei === i1500) continue;
    let s = 0;
    for (let ci = 0; ci < cases.length; ci++)
      s += tv(policies[ci][ei], policies[ci][i1500]);
    shift[`${ELOS[ei]}vs1500`] = +(s / cases.length).toFixed(3);
  }
  let agree = 0;
  for (let ci = 0; ci < cases.length; ci++) {
    if (policies[ci][0][0].uci === policies[ci][ELOS.length - 1][0].uci)
      agree++;
  }
  shift.topMoveAgreement600vs2400 = +(agree / cases.length).toFixed(3);
  report.shift = shift;

  // Openings: mass on moves that continue a named line.
  const openingIdx = cases
    .map((c, i) => (c.kind === "opening" ? i : -1))
    .filter((i) => i >= 0);
  report.openingBookMass = ELOS.map((elo, ei) => {
    let mass = 0;
    let topIn = 0;
    for (const ci of openingIdx) {
      const next = bookNext.get(boardKey(cases[ci].fen));
      if (!next) continue;
      const policy = policies[ci][ei];
      mass += policy
        .filter((m) => next.has(m.uci))
        .reduce((s, m) => s + m.p, 0);
      if (next.has(policy[0].uci)) topIn++;
    }
    return {
      elo,
      massOnNamedLines: +(mass / openingIdx.length).toFixed(3),
      topMoveInNamedLines: +(topIn / openingIdx.length).toFixed(3),
    };
  });

  const showFens: [string, string][] = [
    [START, "start"],
    [
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
      "after 1.e4",
    ],
    [
      "rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1",
      "after 1.d4",
    ],
    [
      "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3",
      "after 1.e4 e5 2.Nf3 Nc6",
    ],
    ...SPECIAL.map(([fen, note]) => [fen, note] as [string, string]),
  ];
  const shown: Record<string, Record<number, string>> = {};
  for (const [fen, note] of showFens) {
    if (new Chess(fen).isGameOver()) continue;
    const input = encodeMaia2(fen);
    shown[note] = {};
    for (const elo of [600, 1500, 2400]) {
      const { logitsMove } = await session.run(
        input.planes.slice(),
        bucketOf(elo),
        bucketOf(elo),
        1
      );
      shown[note][elo] = maskedPolicy(input, logitsMove)
        .slice(0, 4)
        .map((m) => `${m.uci} ${(m.p * 100).toFixed(0)}%`)
        .join(", ");
    }
  }
  report.examples = shown;
  await session.release();

  console.log(JSON.stringify(report, null, 2));
  if (OUT) writeFileSync(OUT, JSON.stringify({ report, fens: cases }, null, 1));
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
