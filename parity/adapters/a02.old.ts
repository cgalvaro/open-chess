// A2 shared types, stored formats and constants, current code as a black box.
// The types are interface facts (field names and value strings): they are
// listed from the declarations. The stored formats are checked by importing
// the FX-STORE export into fake-indexeddb and exporting it again.
import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CLASSIFICATION_COLORS, DEFAULT_ENGINE, ENGINE_LABELS, PIECE_SETS } from "@/constants";
import { listGames } from "@/lib/storage/games";
import { describeImport, importExport, buildExport, parseExport, serialiseExport } from "@/lib/storage/exportImport";
import { createMemoryStorage, resetStorageForTests } from "@/lib/storage/testing";
import { resetDeviceIdCache } from "@/lib/storage/deviceId";
import { Color, EngineName, GameOrigin, MoveClassification } from "@/types/enums";
import { FIXTURES, installClock, sha256 } from "../lib/common";
import { exportSurfaces } from "../lib/surface";

export const item = "a02";
export const sources = [
  "src/types/chessCom.ts", "src/types/engine.ts", "src/types/enums.ts", "src/types/eval.ts",
  "src/types/game.ts", "src/types/lichess.ts", "src/constants.ts",
  "src/sections/analysis/panelBody/graphTab/types.ts", "src/sections/play/states.ts",
  "src/components/board/states.ts",
];

const storeRoundTrip = async () => {
  const text = readFileSync(join(FIXTURES, "store/export.json"), "utf8");
  const g = globalThis as unknown as Record<string, unknown>;
  const savedStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: createMemoryStorage() });
  localStorage.setItem("chessdaro-device-id", "11111111-1111-4111-8111-111111111111");
  resetDeviceIdCache();
  const restoreClock = installClock("2026-12-16T00:00:00.000Z", 0);
  try {
    await resetStorageForTests();
    const file = parseExport(text);
    const summary = await importExport(file);
    const again = await buildExport();
    const second = await importExport(parseExport(serialiseExport(again)));
    const games = await listGames();
    const reexport = serialiseExport(again) + "\n";
    return {
      fixtureSha256: sha256(text),
      reexportSha256: sha256(reexport),
      byteIdentical: reexport === text,
      summary,
      described: describeImport(summary),
      secondImport: second,
      describedSecond: describeImport(second),
      storedGames: games.map((x) => ({ id: x.id, uid: x.uid, keys: Object.keys(x).sort(), evalKeys: x.eval ? Object.keys(x.eval).sort() : null })),
      recordCollections: [...new Set(again.records.map((r) => r.collection))].sort(),
    };
  } finally {
    restoreClock();
    if (savedStorage) Object.defineProperty(globalThis, "localStorage", savedStorage);
    else delete g.localStorage;
    resetDeviceIdCache();
  }
};

export const run = async (): Promise<unknown> => ({
  enums: {
    EngineName: { ...EngineName },
    MoveClassification: { ...MoveClassification },
    Color: { ...Color },
    GameOrigin: { ...GameOrigin },
  },
  constants: {
    DEFAULT_ENGINE,
    ENGINE_LABELS,
    CLASSIFICATION_COLORS,
    PIECE_SETS: [...PIECE_SETS],
  },
  surface: exportSurfaces(sources),
  store: await storeRoundTrip(),
});
