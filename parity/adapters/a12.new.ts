// Adapter for A12 (load-game dialog), new implementation. Output shape follows
// parity/golden/a12.json: the export surface of the six files from the type
// checker and the plain-data constants they export (none).
import { exportSurfaces, exportedData } from "../lib/surface";

export const item = "a12";

export const sources = [
  "src/sections/loadGame/chessComInput.tsx",
  "src/sections/loadGame/gameItem/index.tsx",
  "src/sections/loadGame/gamePgnInput.tsx",
  "src/sections/loadGame/lichessInput.tsx",
  "src/sections/loadGame/loadGameButton.tsx",
  "src/sections/loadGame/loadGameDialog.tsx",
];

const loaders: Record<string, () => Promise<Record<string, unknown>>> = {
  "src/sections/loadGame/chessComInput.tsx": () =>
    import("../../src/sections/loadGame/chessComInput"),
  "src/sections/loadGame/gameItem/index.tsx": () =>
    import("../../src/sections/loadGame/gameItem"),
  "src/sections/loadGame/gamePgnInput.tsx": () =>
    import("../../src/sections/loadGame/gamePgnInput"),
  "src/sections/loadGame/lichessInput.tsx": () =>
    import("../../src/sections/loadGame/lichessInput"),
  "src/sections/loadGame/loadGameButton.tsx": () =>
    import("../../src/sections/loadGame/loadGameButton"),
  "src/sections/loadGame/loadGameDialog.tsx": () =>
    import("../../src/sections/loadGame/loadGameDialog"),
};

export const run = async (): Promise<unknown> => {
  const data: Record<string, unknown> = {};
  for (const path of sources) data[path] = exportedData(await loaders[path]());
  return { data, surface: exportSurfaces(sources) };
};
