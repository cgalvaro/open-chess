// Records FX-EVALS: the engine output for every position of every FX-GAMES
// game, at depth 14, MultiPV 3, one thread, `ucinewgame` per game. Run once;
// the files are committed and parity:record only reads them.
//
//   npx tsx scripts/parity/record-evals.ts [--only id1,id2] [--jobs 3]
//
// Engine: the plan names a native Stockfish 18 (STOCKFISH_PATH). When
// STOCKFISH_PATH is set it is used. Otherwise this script runs the
// Stockfish 18 lite WASM build that the app ships (public/engines/stockfish-18),
// under Node, which is the same engine the review uses in the browser. The
// engine and command are written into parity/fixtures/evals/_meta.json.
//
// Only the deepest `info` line of each multipv is kept (what the review
// parser keeps), without the timing fields nps, time and hashfull, so the
// files stay small and contain no timing noise. Checkmate and stalemate
// positions are not searched (the engine wrapper never searches them).
import { Chess } from "chess.js";
import { ChildProcessWithoutNullStreams, spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  FIXTURES,
  FxEvalPosition,
  FxGame,
  ROOT,
  loadGames,
  stableStringify,
} from "../../parity/lib/common";

const DEPTH = 14;
const MULTIPV = 3;
const arg = (n: string, d: string) => {
  const i = process.argv.indexOf(`--${n}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : d;
};
const native = process.env.STOCKFISH_PATH;
const wasmJs = join(
  ROOT,
  "public/engines/stockfish-18/stockfish-18-lite-single.js"
);
const command = native
  ? [native, [] as string[]]
  : [process.execPath, [wasmJs]];

const openEngine = () => {
  const proc: ChildProcessWithoutNullStreams = spawn(
    command[0] as string,
    command[1] as string[],
    { stdio: ["pipe", "pipe", "pipe"] }
  );
  let buffer = "";
  const lines: string[] = [];
  let waiter: (() => void) | null = null;
  proc.stdout.setEncoding("utf8");
  proc.stdout.on("data", (chunk: string) => {
    buffer += chunk;
    let nl = buffer.indexOf("\n");
    while (nl >= 0) {
      lines.push(buffer.slice(0, nl).trim());
      buffer = buffer.slice(nl + 1);
      nl = buffer.indexOf("\n");
    }
    waiter?.();
  });
  const until = (prefix: string): Promise<string[]> =>
    new Promise((resolve) => {
      const check = () => {
        const i = lines.findIndex((l) => l.startsWith(prefix));
        if (i < 0) return;
        waiter = null;
        resolve(lines.splice(0, i + 1));
      };
      waiter = check;
      check();
    });
  return {
    send: (c: string) => proc.stdin.write(c + "\n"),
    until,
    quit: () => {
      proc.stdin.write("quit\n");
      proc.kill();
    },
  };
};

const strip = (line: string) =>
  line.replace(/ (nps|time|hashfull|tbhits) \d+/g, "");

const recordGame = async (game: FxGame) => {
  const out = join(FIXTURES, "evals", `${game.id}.json`);
  if (existsSync(out)) return 0;
  const eng = openEngine();
  eng.send("uci");
  await eng.until("uciok");
  eng.send("setoption name Threads value 1");
  eng.send(`setoption name MultiPV value ${MULTIPV}`);
  eng.send("ucinewgame");
  eng.send("isready");
  await eng.until("readyok");
  const positions: FxEvalPosition[] = [];
  for (const fen of game.fens) {
    const chess = new Chess(fen);
    if (chess.isCheckmate() || chess.isStalemate()) {
      positions.push({ fen, bestmove: null, info: [] });
      continue;
    }
    eng.send(`position fen ${fen}`);
    eng.send(`go depth ${DEPTH}`);
    const lines = await eng.until("bestmove");
    const best = new Map<number, { depth: number; line: string }>();
    for (const l of lines) {
      if (!l.startsWith("info") || !l.includes(" pv ")) continue;
      const depth = Number(/ depth (\d+)/.exec(l)?.[1]);
      const mpv = Number(/ multipv (\d+)/.exec(l)?.[1] ?? 1);
      const prev = best.get(mpv);
      if (!prev || depth >= prev.depth) best.set(mpv, { depth, line: l });
    }
    positions.push({
      fen,
      bestmove: lines[lines.length - 1].split(" ")[1],
      info: [...best.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([, v]) => strip(v.line)),
    });
  }
  eng.quit();
  mkdirSync(join(FIXTURES, "evals"), { recursive: true });
  writeFileSync(
    out,
    stableStringify({
      game: game.id,
      depth: DEPTH,
      multiPv: MULTIPV,
      positions,
    }) + "\n"
  );
  return positions.length;
};

const main = async () => {
  const only = arg("only", "").split(",").filter(Boolean);
  const jobs = Number(arg("jobs", "3"));
  const games = loadGames().filter((g) => !only.length || only.includes(g.id));
  mkdirSync(join(FIXTURES, "evals"), { recursive: true });
  writeFileSync(
    join(FIXTURES, "evals/_meta.json"),
    stableStringify({
      depth: DEPTH,
      multiPv: MULTIPV,
      threads: 1,
      engine: native
        ? `native, STOCKFISH_PATH`
        : "Stockfish 18 lite WASM (public/engines/stockfish-18/stockfish-18-lite-single.js) under Node",
      kept: "deepest info line per multipv; nps, time, hashfull, tbhits removed",
    }) + "\n"
  );
  const queue = [...games];
  let done = 0;
  const worker = async () => {
    for (let g = queue.shift(); g; g = queue.shift()) {
      const t = Date.now();
      const n = await recordGame(g);
      done++;
      console.log(
        `[${done}/${games.length}] ${g.id}: ${n} positions, ${((Date.now() - t) / 1000).toFixed(0)} s`
      );
    }
  };
  await Promise.all(Array.from({ length: jobs }, worker));
};

void main();
