// Builds the opening explorer database from Lichess broadcast dumps.
//
//   npx tsx scripts/build-explorer.ts <folder of lichess_db_broadcast_*.pgn.zst>
//
// Options:
//   --out <dir>        output folder (default public/explorer)
//   --work <dir>       scratch folder for pass 1 output (default os tmp)
//   --min-games <n>    keep positions reached by at least n games (default 5)
//   --max-ply <n>      plies per game to index (default 30)
//   --workers <n>      pass 1 worker threads (default cpu count, max 4)
//   --force            rescan files even when their pass 1 output exists
//   --scan-only        stop after pass 1
//
// Pass 1 (parallel, resumable): scan each dump, keep standard games with both
// ratings in 2200..2900, at least 20 plies and a decisive or drawn result.
// Pass 2: de-duplicate, replay each distinct opening line once, count moves
// per position, prune and write chunked JSON.
import { Worker } from "node:worker_threads";
import { cpus, tmpdir } from "node:os";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { createHash } from "node:crypto";
import { aggregateGames, type AggGame } from "./data/explorerAggregate";
import { chunkName, chunkNumber, positionId } from "../src/lib/explorer/key";
import type { ScanJob } from "./data/scanWorker";

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const option = (name: string, fallback: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const positional = args.filter(
  (a, i) =>
    !a.startsWith("--") &&
    !(
      i > 0 &&
      args[i - 1].startsWith("--") &&
      !["--force", "--scan-only"].includes(args[i - 1])
    )
);

const MAX_PLY = Number(option("max-ply", "30"));
const MIN_GAMES = Number(option("min-games", "5"));
const OUT = resolve(option("out", "public/explorer"));
const WORK = resolve(
  option("work", join(tmpdir(), "chess-daro-explorer-work"))
);
const WORKERS = Math.max(
  1,
  Math.min(Number(option("workers", String(Math.min(4, cpus().length)))), 8)
);
const TARGET_CHUNK_BYTES = Number(option("chunk-bytes", "90000"));

const log = (message: string) =>
  console.log(`[${new Date().toISOString().slice(11, 19)}] ${message}`);

const runWorker = (job: ScanJob) =>
  new Promise<{ seen: number; kept: number }>((resolveJob, reject) => {
    const worker = new Worker(join(__dirname, "data", "scanWorker.ts"), {
      workerData: job,
    });
    worker.once("message", (message) =>
      message.ok ? resolveJob(message) : reject(new Error(message.error))
    );
    worker.once("error", reject);
  });

const pass1 = async (folder: string) => {
  mkdirSync(WORK, { recursive: true });
  const files = readdirSync(folder)
    .filter((f) => /\.pgn(\.zst)?$/.test(f))
    .sort();
  if (files.length === 0)
    throw new Error(`No .pgn or .pgn.zst files in ${folder}`);
  const totals = { seen: 0, kept: 0, files: files.length };
  const stats: Record<string, { seen: number; kept: number }> = {};
  const statsPath = join(WORK, "scan-stats.json");
  if (existsSync(statsPath))
    Object.assign(stats, JSON.parse(readFileSync(statsPath, "utf8")));
  // Biggest files first so the last worker is not left with a huge file.
  const queue = files
    .map((f) => ({ f, size: statSync(join(folder, f)).size }))
    .sort((a, b) => b.size - a.size)
    .map((x) => x.f);
  let done = 0;
  const started = Date.now();
  const next = async (): Promise<void> => {
    const file = queue.shift();
    if (!file) return;
    const out = join(WORK, `${file}.games`);
    if (flag("force") || !existsSync(out) || !stats[file]) {
      stats[file] = await runWorker({
        file: join(folder, file),
        out,
        maxPly: MAX_PLY,
      });
      writeFileSync(statsPath, JSON.stringify(stats));
    }
    done++;
    log(
      `pass 1: ${done}/${files.length} ${file} seen ${stats[file].seen} kept ${stats[file].kept} (${Math.round((Date.now() - started) / 1000)}s)`
    );
    return next();
  };
  await Promise.all(Array.from({ length: WORKERS }, next));
  for (const f of files) {
    totals.seen += stats[f].seen;
    totals.kept += stats[f].kept;
  }
  return { files, totals };
};

const pass2 = (files: string[]) => {
  const seen = new Set<string>();
  const games: AggGame[] = [];
  let lines = 0;
  for (const file of files) {
    const text = readFileSync(join(WORK, `${file}.games`), "utf8");
    for (const line of text.split("\n")) {
      if (!line) continue;
      lines++;
      const [hash, w, b, year, result, , moves] = line.split("\t");
      if (seen.has(hash)) continue;
      seen.add(hash);
      games.push({
        moves,
        result: Number(result) as 0 | 1 | 2,
        rating: (Number(w) + Number(b)) / 2,
        year: Number(year),
      });
    }
  }
  log(`pass 2: ${lines} kept games, ${games.length} after removing duplicates`);
  const { positions, illegal } = aggregateGames(games, MAX_PLY, (n) => {
    if (n % 50000 === 0) log(`pass 2: replayed ${n}/${games.length} games`);
  });
  log(
    `pass 2: ${positions.size} distinct positions, ${illegal} games dropped as illegal`
  );
  return {
    games: games.length,
    duplicates: lines - games.length,
    illegal,
    positions,
  };
};

type Row = [string, number, number, number, number, number, number];

const writeChunks = (
  positions: ReturnType<typeof pass2>["positions"],
  minGames: number
) => {
  const kept: { id: string; key: string; rows: Row[]; total: number }[] = [];
  for (const [key, moves] of positions) {
    let total = 0;
    for (const stat of moves.values()) total += stat[0];
    if (total < minGames) continue;
    const rows: Row[] = [];
    for (const [uci, s] of moves) {
      rows.push([uci, s[0], s[1], s[2], s[3], Math.round(s[4] / s[0]), s[5]]);
    }
    rows.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    kept.push({ id: positionId(key), key, rows, total });
  }
  // Size the chunk count from a rough byte estimate of the whole payload.
  const estimate = kept.reduce(
    (sum, p) => sum + p.id.length + 6 + p.rows.length * 34,
    0
  );
  let bits = 1;
  while (estimate / 2 ** bits > TARGET_CHUNK_BYTES) bits++;
  const chunks = new Map<number, Record<string, Row[]>>();
  const seenIds = new Set<string>();
  let collisions = 0;
  for (const p of kept) {
    const n = chunkNumber(p.key, bits);
    let chunk = chunks.get(n);
    if (!chunk) chunks.set(n, (chunk = {}));
    if (chunk[p.id]) {
      collisions++;
      continue;
    }
    seenIds.add(p.id);
    chunk[p.id] = p.rows;
  }
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(join(OUT, "c"), { recursive: true });
  let totalBytes = 0;
  let maxBytes = 0;
  const sizes: number[] = [];
  for (const [n, chunk] of chunks) {
    const json = JSON.stringify(chunk);
    writeFileSync(join(OUT, "c", `${chunkName(n, bits)}.json`), json);
    const bytes = Buffer.byteLength(json);
    totalBytes += bytes;
    maxBytes = Math.max(maxBytes, bytes);
    sizes.push(bytes);
  }
  const moveCount = kept.reduce((s, p) => s + p.rows.length, 0);
  return {
    kept: kept.length,
    moveCount,
    bits,
    chunkCount: chunks.size,
    totalBytes,
    maxBytes,
    collisions,
    sizes,
  };
};

const main = async () => {
  const folder = positional[0];
  if (!folder) {
    console.error(
      "Usage: npx tsx scripts/build-explorer.ts <folder of broadcast dumps> [options]"
    );
    process.exit(1);
  }
  const { files, totals } = await pass1(resolve(folder));
  log(`pass 1 done: ${totals.seen} games seen, ${totals.kept} kept`);
  if (flag("scan-only")) return;
  const result = pass2(files);
  const sums: string[] = [];
  for (const f of files) {
    const p = join(resolve(folder), f);
    sums.push(
      `${createHash("sha256").update(readFileSync(p)).digest("hex")}  ${f}`
    );
  }
  const out = writeChunks(result.positions, MIN_GAMES);
  const sorted = out.sizes.sort((a, b) => a - b);
  const index = {
    version: 1,
    builtAt: new Date().toISOString().slice(0, 10),
    source:
      "Lichess broadcast database, https://database.lichess.org/#broadcasts (CC0)",
    files: files.length,
    firstFile: files[0],
    lastFile: files[files.length - 1],
    gamesSeen: totals.seen,
    gamesKept: result.games,
    filters: {
      minRating: 2200,
      maxRating: 2900,
      minPlies: 20,
      maxPly: MAX_PLY,
      minGamesPerPosition: MIN_GAMES,
    },
    positions: out.kept,
    moves: out.moveCount,
    bits: out.bits,
    chunks: out.chunkCount,
    bytes: out.totalBytes,
    maxChunkBytes: out.maxBytes,
  };
  writeFileSync(join(OUT, "index.json"), JSON.stringify(index));
  writeFileSync(join(OUT, "SOURCES.sha256"), sums.join("\n") + "\n");
  log(
    `wrote ${out.chunkCount} chunks, ${out.totalBytes} bytes total, largest ${out.maxBytes}, median ${sorted[sorted.length >> 1]}`
  );
  log(
    `positions kept ${out.kept}, moves ${out.moveCount}, id collisions ${out.collisions}`
  );
  console.log(
    JSON.stringify(
      {
        ...index,
        duplicatesRemoved: result.duplicates,
        illegal: result.illegal,
      },
      null,
      2
    )
  );
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
