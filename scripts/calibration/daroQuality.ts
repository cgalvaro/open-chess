// Play quality of Daro levels, measured the way the game review measures a
// human: Daro plays itself at one level (like a chess.com pairing of two
// players of the same rating), every position is evaluated by native
// Stockfish at the review depth (default 14, MultiPV 3, like the app), and the
// app's own review maths (computeAccuracy, average centipawn loss as in
// computeEstimatedElo) are applied to both players. The result is compared
// with the same numbers for chess.com rapid players (docs/BOTS.md, "Chess.com
// scale") to place each level on the chess.com rapid scale.
//
// Usage:
//   STOCKFISH_PATH=/path/to/stockfish npx tsx scripts/calibration/daroQuality.ts \
//     --elo 600 --games 40 [--shard 0/4] [--depth 14] --out q.json
// With --maia, Maia-2 plays itself at the rating `--elo` instead (moves
// sampled with the bots' rule, MAIA_PREDICT=scripts/maia/calibratePredict.ts
// as for calibrate.ts).
// Output: one row per game with the moves, the result, the evaluations (cp or
// mate from White's side, first line) and both players' accuracy and loss.

import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { Chess } from "chess.js";
import { computeAccuracy } from "@/lib/review/accuracy";
import { parseEvaluationResults } from "@/lib/review/engineOutput";
import { OPENINGS, daroPlayer, playGame } from "@/lib/engines/daro/match";
import type { Player } from "@/lib/engines/daro/match";
import { loadDaroWasmNode } from "@/lib/engines/daro/wasm/node";
import { createRng } from "@/lib/rng";
import type { PositionEval } from "@/types/eval";

const arg = (name: string, fallback?: string): string | undefined => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};

const STOCKFISH = process.env.STOCKFISH_PATH;
if (!STOCKFISH) throw new Error("Set STOCKFISH_PATH to a native Stockfish");
const elo = Number(arg("elo"));
const games = Number(arg("games", "40"));
const depth = Number(arg("depth", "14"));
const [shard, shards] = (arg("shard", "0/1") as string).split("/").map(Number);
const out = arg("out");
const seedBase = Number(arg("seed", "7000"));
const maia = process.argv.includes("--maia");

type MaiaPredict = (
  fen: string,
  eloSelf: number,
  eloOppo: number
) => Promise<{ policy: { uci: string; p: number }[] }>;
let maiaPredict: MaiaPredict | null = null;

/** Maia-2 at `rating`, sampling its filtered policy with a seeded generator. */
const maiaPlayer = (rating: number, seed: number): Player => {
  const rng = createRng(seed);
  return async (moves) => {
    if (!maiaPredict) {
      const modulePath = process.env.MAIA_PREDICT;
      if (!modulePath) throw new Error("Set MAIA_PREDICT for --maia");
      maiaPredict = (await import(pathToFileURL(modulePath).href))
        .predict as MaiaPredict;
    }
    const chess = new Chess();
    for (const uci of moves)
      chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4],
      });
    const { policy } = await maiaPredict(chess.fen(), rating, rating);
    let r = rng();
    for (const { uci, p } of policy) {
      r -= p;
      if (r <= 0) return uci;
    }
    return policy[0].uci;
  };
};
const player = (seed: number): Player =>
  maia ? maiaPlayer(elo, seed) : daroPlayer(elo, seed);

const proc = spawn(STOCKFISH, [], { stdio: "pipe" });
const rl = createInterface({ input: proc.stdout });
let buffer: string[] = [];
let onBest: ((lines: string[]) => void) | null = null;
let onReady: (() => void) | null = null;
rl.on("line", (line) => {
  if (line === "readyok" && onReady) {
    const r = onReady;
    onReady = null;
    r();
    return;
  }
  if (!onBest) return;
  buffer.push(line);
  if (line.startsWith("bestmove")) {
    const r = onBest;
    onBest = null;
    const lines = buffer;
    buffer = [];
    r(lines);
  }
});
const send = (c: string) => proc.stdin.write(`${c}\n`);
const ready = () =>
  new Promise<void>((r) => {
    onReady = r;
    send("isready");
  });
const evaluate = (fen: string) =>
  new Promise<string[]>((r) => {
    onBest = r;
    buffer = [];
    send(`position fen ${fen}`);
    send(`go depth ${depth}`);
  });

const terminal = (chess: Chess): PositionEval | null => {
  if (chess.isCheckmate())
    return {
      lines: [
        { pv: [], depth: 0, multiPv: 1, mate: chess.turn() === "w" ? -1 : 1 },
      ],
    };
  if (chess.isStalemate())
    return { lines: [{ pv: [], depth: 0, multiPv: 1, cp: 0 }] };
  return null;
};

/** Average centipawn loss per player, as computeEstimatedElo computes it. */
const averageLoss = (positions: PositionEval[]) => {
  const score = (p: PositionEval) => {
    const l = p.lines[0];
    if (l.cp !== undefined) return Math.max(-1000, Math.min(1000, l.cp));
    return (l.mate ?? 0) > 0 ? 1000 : -1000;
  };
  const s = positions.map(score);
  let white = 0;
  let black = 0;
  for (let i = 0; i + 1 < s.length; i++) {
    if (i % 2 === 0)
      white += s[i + 1] > s[i] ? 0 : Math.min(s[i] - s[i + 1], 1000);
    else black += s[i + 1] < s[i] ? 0 : Math.min(s[i + 1] - s[i], 1000);
  }
  const moves = s.length - 1;
  return {
    white: white / Math.ceil(moves / 2),
    black: black / Math.floor(moves / 2),
  };
};

const main = async () => {
  loadDaroWasmNode();
  send("uci");
  send("setoption name Threads value 1");
  send("setoption name Hash value 16");
  send("setoption name MultiPV value 3");
  await ready();
  const rows = [];
  for (let g = shard; g < games; g += shards) {
    const opening = OPENINGS[Math.floor(g / 2) % OPENINGS.length];
    const seed = seedBase + g * 1000;
    const game = await playGame(player(seed), player(seed + 500), opening);
    send("ucinewgame");
    await ready();
    const chess = new Chess();
    const positions: PositionEval[] = [];
    const push = async () => {
      const t = terminal(chess);
      positions.push(
        t ?? parseEvaluationResults(await evaluate(chess.fen()), chess.fen())
      );
    };
    await push();
    for (const uci of game.moves) {
      chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4],
      });
      await push();
    }
    rows.push({
      player: maia ? "maia" : "daro",
      elo,
      game: g,
      result: game.result,
      reason: game.reason,
      moves: game.moves,
      evals: positions.map((p) =>
        p.lines[0].cp !== undefined
          ? { cp: p.lines[0].cp }
          : { mate: p.lines[0].mate }
      ),
      accuracy: computeAccuracy(positions),
      loss: averageLoss(positions),
    });
    process.stderr.write(
      `${elo} game ${g} ${game.result} ${game.moves.length}\n`
    );
  }
  send("quit");
  const json = JSON.stringify(
    { player: maia ? "maia" : "daro", elo, depth, games: rows },
    null,
    0
  );
  if (out) writeFileSync(out, json);
  else process.stdout.write(json);
};

main();
