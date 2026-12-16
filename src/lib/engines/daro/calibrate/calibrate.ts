// Calibration matches for Daro levels, run in Node on the engine's Rust
// build (public/engines/daro/daro_bg.wasm, loaded from disk).
//
// Usage (one match, optionally split in shards to use several cores):
//   STOCKFISH_PATH=/path/to/stockfish npx tsx \
//     src/lib/engines/daro/calibrate/calibrate.ts \
//     --a daro:800 --b sf-skill:0 --games 40 [--shard 0/4] [--out r.json]
//   npx tsx src/lib/engines/daro/calibrate/calibrate.ts --summarize a.json b.json
//
// Player specs:
//   daro:<elo>[@<ms>]   Daro at a target Elo (full strength uses <ms> per move)
//   sf-elo:<elo>        Stockfish with UCI_LimitStrength and UCI_Elo
//   sf-skill:<n>        Stockfish with Skill Level n
//   maia:<elo>          Maia-2 rapid, moves sampled from its policy for that
//                       rating bucket (a human-like reference). Needs
//                       MAIA_PREDICT: path to an ES module exporting
//                       predict(fen, eloSelf, eloOppo) that resolves to
//                       { policy: { uci: string; p: number }[] }. Optional.
// Stockfish plays with "go movetime" (default 100 ms, --sf-ms to change).
// Games use the fixed openings in match.ts, each with both colours.

import { spawn, ChildProcessWithoutNullStreams } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";
import { createRng } from "../../../rng";
import {
  MatchScore,
  OPENINGS,
  Player,
  START_FEN,
  addResult,
  daroPlayer,
  eloFromScore,
  eloMargin,
  emptyScore,
  playGame,
} from "../match";
import { DaroBoard } from "../wasm/daro_wasm";
import { loadDaroWasmNode } from "../wasm/node";

/** FEN after `moves` from the start position. */
const fenAfter = (moves: string[]): string => {
  const pos = new DaroBoard(START_FEN);
  try {
    for (const uci of moves) pos.playUci(uci);
    return pos.fen();
  } finally {
    pos.free();
  }
};

class UciProcess {
  private proc: ChildProcessWithoutNullStreams;
  private waiters: { prefix: string; resolve: (line: string) => void }[] = [];

  constructor(path: string) {
    this.proc = spawn(path, [], { stdio: "pipe" });
    const rl = createInterface({ input: this.proc.stdout });
    rl.on("line", (line) => {
      const i = this.waiters.findIndex((w) => line.startsWith(w.prefix));
      if (i >= 0) {
        const [w] = this.waiters.splice(i, 1);
        w.resolve(line);
      }
    });
  }

  send(command: string): void {
    this.proc.stdin.write(`${command}\n`);
  }

  waitFor(prefix: string): Promise<string> {
    return new Promise((resolve) => this.waiters.push({ prefix, resolve }));
  }

  async init(options: Record<string, string>): Promise<void> {
    this.send("uci");
    await this.waitFor("uciok");
    for (const [name, value] of Object.entries(options)) {
      this.send(`setoption name ${name} value ${value}`);
    }
    this.send("isready");
    await this.waitFor("readyok");
  }

  async bestMove(moves: string[], movetime: number): Promise<string> {
    this.send(
      `position startpos${moves.length ? ` moves ${moves.join(" ")}` : ""}`
    );
    this.send(`go movetime ${movetime}`);
    const line = await this.waitFor("bestmove");
    return line.split(/\s+/)[1];
  }

  async newGame(): Promise<void> {
    this.send("ucinewgame");
    this.send("isready");
    await this.waitFor("readyok");
  }

  quit(): void {
    this.send("quit");
    this.proc.kill();
  }
}

interface Spec {
  label: string;
  make: (
    seed: number
  ) => Promise<{ player: Player; reset: () => Promise<void> }>;
  close: () => void;
}

type MaiaPredict = (
  fen: string,
  eloSelf: number,
  eloOppo: number
) => Promise<{ policy: { uci: string; p: number }[] }>;

const maiaSpec = (text: string, elo: number): Spec => {
  const modulePath = process.env.MAIA_PREDICT;
  if (!modulePath) throw new Error("Set MAIA_PREDICT to use maia players");
  let predict: MaiaPredict | null = null;
  return {
    label: text,
    make: async (seed) => {
      if (!predict) {
        const mod = await import(pathToFileURL(modulePath).href);
        predict = mod.predict as MaiaPredict;
      }
      const run = predict;
      const rng = createRng(seed);
      return {
        player: async (moves) => {
          const fen = fenAfter(moves);
          const { policy } = await run(fen, elo, elo);
          let r = rng();
          for (const { uci, p } of policy) {
            r -= p;
            if (r <= 0) return uci;
          }
          return policy[0].uci;
        },
        reset: async () => undefined,
      };
    },
    close: () => undefined,
  };
};

const parseSpec = (text: string, sfMs: number): Spec => {
  const [kind, rawValue] = text.split(":");
  if (kind === "daro") {
    const [elo, ms] = rawValue.split("@");
    return {
      label: text,
      make: async (seed) => ({
        player: daroPlayer(Number(elo), seed, ms ? Number(ms) : undefined),
        reset: async () => undefined,
      }),
      close: () => undefined,
    };
  }
  if (kind === "maia") return maiaSpec(text, Number(rawValue));
  const path = process.env.STOCKFISH_PATH;
  if (!path) throw new Error("Set STOCKFISH_PATH to a native Stockfish binary");
  const options: Record<string, string> = { Threads: "1", Hash: "16" };
  if (kind === "sf-elo") {
    options.UCI_LimitStrength = "true";
    options.UCI_Elo = rawValue;
  } else if (kind === "sf-skill") {
    options["Skill Level"] = rawValue;
  } else {
    throw new Error(`Unknown player spec ${text}`);
  }
  let engine: UciProcess | null = null;
  return {
    label: text,
    make: async () => {
      if (!engine) {
        engine = new UciProcess(path);
        await engine.init(options);
      }
      const e = engine;
      return {
        player: (moves) => e.bestMove(moves, sfMs),
        reset: () => e.newGame(),
      };
    },
    close: () => engine?.quit(),
  };
};

const arg = (name: string): string | undefined => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

interface MatchFile {
  a: string;
  b: string;
  score: MatchScore;
  reasons: Record<string, number>;
  plies: number;
  seconds: number;
  /** Every game of this file: index, result, reason and moves. */
  games?: { g: number; result: string; reason: string; moves: string }[];
}

const summarize = (files: string[]) => {
  const merged = new Map<string, MatchFile>();
  for (const file of files) {
    const data = JSON.parse(readFileSync(file, "utf8")) as MatchFile;
    const key = `${data.a} vs ${data.b}`;
    const prev = merged.get(key);
    if (!prev) {
      merged.set(key, data);
      continue;
    }
    const s = prev.score;
    const t = data.score;
    const wins = s.wins + t.wins;
    const draws = s.draws + t.draws;
    const losses = s.losses + t.losses;
    const games = s.games + t.games;
    const reasons = { ...prev.reasons };
    for (const [k, v] of Object.entries(data.reasons)) {
      reasons[k] = (reasons[k] ?? 0) + v;
    }
    merged.set(key, {
      ...prev,
      score: { wins, draws, losses, games, score: (wins + draws / 2) / games },
      reasons,
      plies: prev.plies + data.plies,
      games: [...(prev.games ?? []), ...(data.games ?? [])],
      seconds: Math.max(prev.seconds, data.seconds),
    });
  }
  for (const [key, m] of merged) {
    const { wins, draws, losses, games, score } = m.score;
    const diff = Math.round(eloFromScore(score));
    const margin = Math.round(eloMargin(m.score));
    console.log(
      `${key}: +${wins} =${draws} -${losses} (${games} games) score ${(
        score * 100
      ).toFixed(1)}% diff ${diff >= 0 ? "+" : ""}${diff} +-${margin}` +
        ` avg plies ${Math.round(m.plies / games)} ${JSON.stringify(m.reasons)}`
    );
  }
};

const main = async () => {
  const toSummarize = process.argv.indexOf("--summarize");
  if (toSummarize >= 0) {
    summarize(process.argv.slice(toSummarize + 1));
    return;
  }
  loadDaroWasmNode();
  const a = arg("a");
  const b = arg("b");
  if (!a || !b) throw new Error("Need --a and --b player specs");
  const games = Number(arg("games") ?? 40);
  const [shard, shards] = (arg("shard") ?? "0/1").split("/").map(Number);
  const sfMs = Number(arg("sf-ms") ?? 100);
  const out = arg("out");
  const specA = parseSpec(a, sfMs);
  const specB = parseSpec(b, sfMs);
  let score = emptyScore();
  const reasons: Record<string, number> = {};
  let plies = 0;
  const played: NonNullable<MatchFile["games"]> = [];
  const started = Date.now();
  for (let g = shard; g < games; g += shards) {
    const opening = OPENINGS[Math.floor(g / 2) % OPENINGS.length];
    const aWhite = g % 2 === 0;
    const pa = await specA.make(1000 + g * 7919);
    const pb = await specB.make(2000 + g * 104729);
    await pa.reset();
    await pb.reset();
    const game = await playGame(
      aWhite ? pa.player : pb.player,
      aWhite ? pb.player : pa.player,
      opening
    );
    score = addResult(score, game.result, aWhite);
    reasons[game.reason] = (reasons[game.reason] ?? 0) + 1;
    plies += game.moves.length;
    played.push({
      g,
      result: game.result,
      reason: game.reason,
      moves: game.moves.join(" "),
    });
    console.log(
      `game ${g} ${aWhite ? a : b} - ${aWhite ? b : a}: ${game.result} (${
        game.reason
      }, ${game.moves.length} plies)`
    );
  }
  specA.close();
  specB.close();
  const result: MatchFile = {
    a,
    b,
    score,
    reasons,
    plies,
    seconds: (Date.now() - started) / 1000,
    games: played,
  };
  if (out) writeFileSync(out, JSON.stringify(result, null, 2));
  summarize(out ? [out] : []);
  if (!out) console.log(JSON.stringify(result));
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
