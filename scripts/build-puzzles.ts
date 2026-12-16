// Builds the bundled puzzle set from the Lichess puzzle database.
//
//   npx tsx scripts/build-puzzles.ts <lichess_db_puzzle.csv or .csv.zst>
//
// Options:
//   --out <dir>       output folder (default public/puzzles)
//   --total <n>       puzzles to keep (default 50000)
//   --seed <text>     sampling seed (default "chess-daro-puzzles-1")
//   --max-rd <n>      RatingDeviation cap (default 90)
//
// Filters: Popularity >= 80, NbPlays >= 500, RatingDeviation <= cap, rating
// 600..2399. Every kept puzzle is replayed with chess.js. The sample is split
// evenly over 100 point bands and, inside a band, favours rare themes so every
// theme is represented. It is deterministic for a given input and seed.
import { Chess } from "chess.js";
import {
  mkdirSync,
  rmSync,
  writeFileSync,
  readdirSync,
  statSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { readLines } from "./data/stream";
import { cyrb53 } from "../src/lib/explorer/key";
import { shortenFen } from "../src/lib/puzzles/format";
import type {
  PuzzleCount,
  PuzzleIndex,
  PuzzleRecord,
} from "../src/lib/puzzles/types";

const args = process.argv.slice(2);
const option = (name: string, fallback: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const input = args.find(
  (a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--"))
);
if (!input) {
  console.error(
    "Usage: npx tsx scripts/build-puzzles.ts <csv or csv.zst> [--out dir] [--total n]"
  );
  process.exit(1);
}

const OUT = resolve(option("out", "public/puzzles"));
const TOTAL = Number(option("total", "50000"));
const SEED = option("seed", "chess-daro-puzzles-1");
const MAX_RD = Number(option("max-rd", "90"));
const MIN_POPULARITY = 80;
const MIN_PLAYS = 500;
const BAND = 100;
const MIN_RATING = 600;
const MAX_RATING = 2400; // exclusive
const BAND_COUNT = (MAX_RATING - MIN_RATING) / BAND;

/** Length and phase tags are on nearly every puzzle; they do not count as rare themes. */
const COMMON_THEMES = new Set([
  "oneMove",
  "short",
  "long",
  "veryLong",
  "opening",
  "middlegame",
  "endgame",
  "advantage",
  "crushing",
  "equality",
]);

interface Row {
  id: string;
  fen: string;
  moves: string;
  rating: number;
  themes: string[];
  tags: string[];
}

const log = (message: string) =>
  console.log(`[${new Date().toISOString().slice(11, 19)}] ${message}`);

/** Calls onRow for every row passing the cheap filters. */
const scan = async (onRow: (row: Row) => void) => {
  let header: string[] | undefined;
  let total = 0;
  let passed = 0;
  for await (const line of readLines(input)) {
    if (!line) continue;
    const cols = line.split(",");
    if (!header) {
      header = cols;
      continue;
    }
    total++;
    const col = (name: string) => cols[header!.indexOf(name)];
    const rating = Number(col("Rating"));
    if (rating < MIN_RATING || rating >= MAX_RATING) continue;
    if (Number(col("Popularity")) < MIN_POPULARITY) continue;
    if (Number(col("NbPlays")) < MIN_PLAYS) continue;
    if (Number(col("RatingDeviation")) > MAX_RD) continue;
    passed++;
    onRow({
      id: col("PuzzleId"),
      fen: col("FEN"),
      moves: col("Moves"),
      rating,
      themes: col("Themes").split(" ").filter(Boolean),
      tags: (col("OpeningTags") ?? "").split(" ").filter(Boolean),
    });
  }
  return { total, passed };
};

/** True when the FEN loads and every move is legal in order. */
const validate = (row: Row): boolean => {
  try {
    const chess = new Chess(row.fen);
    const moves = row.moves.split(" ");
    if (moves.length < 2) return false;
    for (const uci of moves) {
      chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      });
    }
    return true;
  } catch {
    return false;
  }
};

const bandOf = (rating: number) => Math.floor((rating - MIN_RATING) / BAND);

/** Uniform number in (0, 1) from the seed and the puzzle id. */
const unit = (id: string) => (cyrb53(`${SEED}:${id}`) + 1) / (2 ** 53 + 2);

const main = async () => {
  // Pass 1: how common every theme is inside every band.
  log("pass 1: counting themes per band");
  const bandRows = new Array<number>(BAND_COUNT).fill(0);
  const themeShare: Map<string, number>[] = Array.from(
    { length: BAND_COUNT },
    () => new Map()
  );
  const first = await scan((row) => {
    const b = bandOf(row.rating);
    bandRows[b]++;
    for (const t of row.themes)
      themeShare[b].set(t, (themeShare[b].get(t) ?? 0) + 1);
  });
  log(`pass 1: ${first.total} rows, ${first.passed} pass the filters`);
  bandRows.forEach((n, b) =>
    log(`  band ${MIN_RATING + b * BAND}: ${n} candidates`)
  );

  // Quotas: even split, remainder to the first bands, shortfalls moved to bands with room.
  const quota = new Array<number>(BAND_COUNT).fill(
    Math.floor(TOTAL / BAND_COUNT)
  );
  const remainder = TOTAL - quota.reduce((a, b) => a + b, 0);
  for (let i = 0; i < remainder; i++) quota[i]++;
  let short = 0;
  for (let b = 0; b < BAND_COUNT; b++) {
    if (bandRows[b] < quota[b]) {
      short += quota[b] - bandRows[b];
      quota[b] = bandRows[b];
    }
  }
  for (
    let b = BAND_COUNT - 1;
    short > 0 && b >= 0;
    b = (b + BAND_COUNT - 1) % BAND_COUNT
  ) {
    if (bandRows[b] > quota[b]) {
      quota[b]++;
      short--;
    } else if (quota.every((q, i) => q >= bandRows[i])) break;
  }

  // Pass 2: weighted sample without replacement per band (Efraimidis-Spirakis),
  // with a 25 percent reserve to replace puzzles that fail validation.
  log("pass 2: sampling");
  const keep = quota.map((q) => Math.ceil(q * 1.25) + 5);
  const pool: { rank: number; row: Row }[][] = Array.from(
    { length: BAND_COUNT },
    () => []
  );
  const trim = (b: number) => {
    pool[b].sort((x, y) => y.rank - x.rank);
    pool[b].length = Math.min(pool[b].length, keep[b]);
  };
  await scan((row) => {
    const b = bandOf(row.rating);
    let weight = 1;
    for (const t of row.themes) {
      if (COMMON_THEMES.has(t)) continue;
      const share = (themeShare[b].get(t) ?? 1) / bandRows[b];
      weight = Math.max(weight, 1 / Math.sqrt(share));
    }
    pool[b].push({ rank: Math.log(unit(row.id)) / weight, row });
    if (pool[b].length > keep[b] * 3) trim(b);
  });

  const chosen: Row[][] = [];
  let invalid = 0;
  for (let b = 0; b < BAND_COUNT; b++) {
    trim(b);
    const rows: Row[] = [];
    for (const { row } of pool[b]) {
      if (rows.length >= quota[b]) break;
      if (validate(row)) rows.push(row);
      else invalid++;
    }
    chosen.push(rows);
  }
  log(`validated, ${invalid} candidates rejected by chess.js`);

  // Index vocabularies, most common first.
  const themeCounts = new Map<string, number>();
  const tagCounts = new Map<string, number>();
  for (const rows of chosen) {
    for (const row of rows) {
      for (const t of row.themes)
        themeCounts.set(t, (themeCounts.get(t) ?? 0) + 1);
      for (const t of row.tags) tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
    }
  }
  const order = (m: Map<string, number>): PuzzleCount[] =>
    [...m.entries()]
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count || (a.key < b.key ? -1 : 1));
  const themes = order(themeCounts);
  const openings = order(tagCounts);
  const themeIdx = new Map(themes.map((t, i) => [t.key, i]));
  const openingIdx = new Map(openings.map((t, i) => [t.key, i]));

  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  const bands: PuzzleIndex["bands"] = [];
  let count = 0;
  for (let b = 0; b < BAND_COUNT; b++) {
    const rows = chosen[b]
      .slice()
      .sort((x, y) => x.rating - y.rating || (x.id < y.id ? -1 : 1));
    const records: PuzzleRecord[] = rows.map((r) => [
      r.id,
      shortenFen(r.fen),
      r.moves,
      r.rating,
      r.themes.map((t) => themeIdx.get(t) as number),
      r.tags.map((t) => openingIdx.get(t) as number),
    ]);
    const start = MIN_RATING + b * BAND;
    const file = `b${start}.json`;
    writeFileSync(join(OUT, file), JSON.stringify(records));
    bands.push({ start, count: records.length, file });
    count += records.length;
  }
  const index: PuzzleIndex = {
    version: 1,
    builtAt: new Date().toISOString().slice(0, 10),
    source:
      "Lichess puzzle database, https://database.lichess.org/#puzzles (CC0)",
    total: count,
    bandSize: BAND,
    bands,
    themes,
    openings,
    filters: {
      minPopularity: MIN_POPULARITY,
      minPlays: MIN_PLAYS,
      maxRatingDeviation: MAX_RD,
      minRating: MIN_RATING,
      maxRating: MAX_RATING - 1,
      seed: SEED,
    },
  };
  writeFileSync(join(OUT, "index.json"), JSON.stringify(index));

  let bytes = 0;
  for (const f of readdirSync(OUT)) bytes += statSync(join(OUT, f)).size;
  log(
    `wrote ${count} puzzles in ${bands.length} bands, ${themes.length} themes, ${openings.length} opening tags, ${bytes} bytes`
  );
  for (const b of bands)
    log(
      `  ${b.file}: ${b.count} puzzles, ${statSync(join(OUT, b.file)).size} bytes`
    );
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
