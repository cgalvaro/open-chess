// Generates FX-STORE: a Chess.daro export file (parity/fixtures/store/export.json)
// built through the real storage layer on fake-indexeddb with a frozen clock
// and counter-based ids, so every id and timestamp is fixed. Needs FX-EVALS.
// Run once; the output is committed.
//
//   npx tsx scripts/parity/gen-store.ts
import "fake-indexeddb/auto";
import { Chess } from "chess.js";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { computeAccuracy } from "@/lib/review";
import { computeEstimatedElo } from "@/lib/review";
import { getMovesClassification } from "@/lib/review";
import { parseEvaluationResults } from "@/lib/review";
import { formatGameToDatabase } from "@/lib/chess";
import { recordLadderGame } from "@/lib/bots/record";
import { COLLECTIONS, defineCollection } from "@/lib/storage/collections";
import { addGame, setGameEval } from "@/lib/storage/games";
import { buildExport, serialiseExport } from "@/lib/storage/exportImport";
import {
  resetStorageForTests,
  createMemoryStorage,
} from "@/lib/storage/testing";
import { EngineName } from "@/types/enums";
import { GameEval } from "@/types/eval";
import { FIXTURES, installClock, loadGames } from "../../parity/lib/common";
import { gameRawLines } from "../../parity/lib/pipeline";

const STORE_GAMES = [
  "tree-opera-annotated",
  "tree-lichess-export",
  "tree-black-to-move",
  "tree-promotions-castling",
  "chesscom-style-01",
  "chesscom-style-02",
  "chesscom-style-03",
  "chesscom-style-04",
  "chesscom-rapid-win",
  "daro-600-s1",
  "daro-1200-s1",
  "daro-2000-s1",
];

const main = async () => {
  // Counter ids and a frozen, advancing clock.
  let counter = 0;
  Object.defineProperty(globalThis, "crypto", {
    configurable: true,
    value: {
      randomUUID: () =>
        `00000000-0000-4000-8000-${String(++counter).padStart(12, "0")}`,
      getRandomValues: (a: Uint8Array) => a,
    },
  });
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: createMemoryStorage(),
  });
  localStorage.setItem(
    "chessdaro-device-id",
    "11111111-1111-4111-8111-111111111111"
  );
  const restoreClock = installClock("2026-12-01T08:00:00.000Z", 1000);
  await resetStorageForTests();

  const byId = new Map(loadGames().map((g) => [g.id, g]));
  for (const id of STORE_GAMES) {
    const g = byId.get(id)!;
    const chess = new Chess();
    try {
      chess.loadPgn(g.pgn);
    } catch {
      // chess.js cannot read it: store the main line instead.
      const c2 = new Chess(g.fens[0]);
      for (const m of g.uci)
        c2.move({
          from: m.slice(0, 2),
          to: m.slice(2, 4),
          promotion: m.slice(4, 5) || undefined,
        });
      chess.load(c2.fen());
    }
    const record = formatGameToDatabase(chess);
    record.pgn = g.pgn;
    const gameId = await addGame(record);
    const rows = gameRawLines(g);
    const positions = rows.map(
      (r) => r.terminal ?? parseEvaluationResults(r.raw, r.fen)
    );
    const evaluation: GameEval = {
      positions: getMovesClassification(positions, g.uci, g.fens),
      accuracy: computeAccuracy(positions),
      estimatedElo: computeEstimatedElo(positions),
      settings: {
        engine: EngineName.Stockfish18Lite,
        depth: 14,
        multiPv: 3,
        date: new Date().toISOString(),
      },
    };
    await setGameEval(gameId, evaluation);
  }

  // Ladder games and their rating events, through the real recorder.
  const ladder: [string, "w" | "b", "win" | "loss" | "draw"][] = [
    ["pip", "w", "win"],
    ["pip", "b", "win"],
    ["mara", "w", "loss"],
    ["mara", "b", "win"],
    ["theo", "w", "draw"],
    ["theo", "b", "loss"],
  ];
  for (const [i, [botId, color, result]] of ladder.entries()) {
    await recordLadderGame({
      botId,
      playerColor: color as never,
      result: result as never,
      id: `ladder-parity-${i + 1}`,
      plies: 30 + i * 7,
      reason: "checkmate",
    });
  }

  const attempts = defineCollection<unknown>(COLLECTIONS.puzzleAttempts);
  for (let i = 0; i < 20; i++) {
    await attempts.add({
      v: 1,
      puzzleId: `PZ${String(i).padStart(3, "0")}`,
      source: "lichess",
      rating: 900 + i * 40,
      solved: i % 3 !== 0,
      ...(i % 3 === 0 ? { failure: "wrong" } : {}),
      first: i % 5 !== 4,
      mode: "mixed",
      ms: 4000 + i * 311,
      ...(i % 5 !== 4 ? { ratingDelta: i % 3 === 0 ? -9 : 7 } : {}),
      at: new Date().toISOString(),
    });
  }
  const lessons = defineCollection<unknown>(COLLECTIONS.lessonProgress);
  for (const [i, lessonId] of [
    "italian-1",
    "italian-2",
    "london-1",
    "tactics-1",
    "tactics-2",
  ].entries()) {
    await lessons.add({
      v: 1,
      kind: i % 2 ? "recall" : "lesson",
      lessonId,
      courseId: lessonId.split("-")[0],
      at: new Date().toISOString(),
      errors: i,
      lines: [
        { lineId: `${lessonId}-a`, errors: i },
        { lineId: `${lessonId}-b`, errors: 0 },
      ],
    });
  }
  const srs = defineCollection<unknown>(COLLECTIONS.srsCards);
  for (const [i, lineId] of [
    "italian-1-a",
    "london-1-b",
    "tactics-2-a",
  ].entries()) {
    await srs.put(`lesson-line:${lineId}`, {
      v: 1,
      kind: "lesson-line",
      lessonId: lineId.slice(0, -2),
      lineId,
      box: 1 + i,
      due: `2026-12-${10 + i}T00:00:00.000Z`,
      lapses: i,
      reviews: 2 + i,
    });
  }
  const activity = defineCollection<unknown>(COLLECTIONS.activity);
  for (const day of [
    "2026-12-10",
    "2026-12-11",
    "2026-12-12",
    "2026-12-14",
    "2026-12-15",
  ]) {
    await activity.put(day, { v: 1, day, kinds: ["puzzles", "play"] });
  }
  const settings = defineCollection<unknown>(COLLECTIONS.settings);
  await settings.put("appearance", { v: 1, pieceSet: "maestro", boardHue: 0 });
  await settings.put("accounts", {
    v: 1,
    chesscom: "Casey_Rook",
    lichess: "Casey_Rook",
  });

  const file = await buildExport();
  file.exportedAt = "2026-12-16T00:00:00.000Z";
  mkdirSync(join(FIXTURES, "store"), { recursive: true });
  writeFileSync(
    join(FIXTURES, "store/export.json"),
    serialiseExport(file) + "\n"
  );
  console.log(
    `FX-STORE: ${file.games.length} games, ${file.records.length} records`
  );
  const byCollection: Record<string, number> = {};
  for (const r of file.records)
    byCollection[r.collection] = (byCollection[r.collection] ?? 0) + 1;
  console.log(byCollection);
  restoreClock();
};

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  }
);
