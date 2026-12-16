// Adapter for item A02: shared types, stored formats and constants.
// Black-box over the ten modules; output shape matches parity/golden/a02.json.
import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FIXTURES, installClock, sha256 } from "../lib/common";
import { exportSurfaces, exportedData } from "../lib/surface";
import * as constants from "../../src/constants";
import * as enums from "../../src/types/enums";
import {
  buildExport,
  describeImport,
  importExport,
  parseExport,
  serialiseExport,
} from "../../src/lib/storage/exportImport";
import { listCollections } from "../../src/lib/storage/records";
import { listGames } from "../../src/lib/storage/games";
import { DEVICE_ID_KEY } from "../../src/lib/storage/deviceId";
import {
  resetStorageForTests,
  createMemoryStorage,
} from "../../src/lib/storage/testing";

const MODULES = [
  "src/types/chessCom.ts",
  "src/types/engine.ts",
  "src/types/enums.ts",
  "src/types/eval.ts",
  "src/types/game.ts",
  "src/types/lichess.ts",
  "src/constants.ts",
  "src/sections/analysis/panelBody/graphTab/types.ts",
  "src/sections/play/states.ts",
  "src/components/board/states.ts",
];

const keysOf = (o: object) => Object.keys(o).sort();

const storeSection = async () => {
  const text = readFileSync(join(FIXTURES, "store", "export.json"), "utf8");
  const file = parseExport(text);

  const g = globalThis as unknown as Record<string, unknown>;
  const hadStorage = "localStorage" in g;
  const prevStorage = g.localStorage;
  const memory = createMemoryStorage();
  memory.setItem(DEVICE_ID_KEY, file.deviceId);
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    writable: true,
    value: memory,
  });
  const restoreClock = installClock(file.exportedAt, 0);

  try {
    await resetStorageForTests();
    const first = await importExport(file);
    const reexport = serialiseExport(await buildExport()) + "\n";
    const second = await importExport(file);
    const games = (await listGames({ includeDeleted: true })).sort(
      (a, b) => a.id - b.id
    );
    return {
      byteIdentical: reexport === text,
      described: describeImport(first),
      describedSecond: describeImport(second),
      fixtureSha256: sha256(text),
      recordCollections: await listCollections(),
      reexportSha256: sha256(reexport),
      secondImport: second,
      storedGames: games.map((game) => ({
        evalKeys: game.eval ? keysOf(game.eval) : [],
        id: game.id,
        keys: keysOf(game),
        uid: game.uid,
      })),
      summary: first,
    };
  } finally {
    restoreClock();
    await resetStorageForTests();
    if (hadStorage) g.localStorage = prevStorage;
    else delete g.localStorage;
  }
};

export const run = async () => ({
  constants: exportedData(constants),
  enums: Object.fromEntries(
    Object.entries(enums).map(([name, e]) => [
      name,
      { ...(e as Record<string, string>) },
    ])
  ),
  store: await storeSection(),
  surface: exportSurfaces(MODULES),
});
