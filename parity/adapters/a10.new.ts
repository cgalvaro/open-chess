// Adapter for A10 (board component), new implementation. Output shape follows
// parity/golden/a10.json: the export surface of the seven files and the plain
// data they export (PIECE_CODES, PIECE_SCALE, STRIP_HEIGHT).
import "fake-indexeddb/auto";
import { exportSurfaces, exportedData } from "../lib/surface";
import * as board from "../../src/components/board/index";
import * as capturedPieces from "../../src/components/board/capturedPieces";
import * as evaluationBar from "../../src/components/board/evaluationBar";
import * as playerHeader from "../../src/components/board/playerHeader";
import * as squareRenderer from "../../src/components/board/squareRenderer";
import * as analysisBoard from "../../src/sections/analysis/board/index";
import * as playBoard from "../../src/sections/play/board";

export const item = "a10";

export const sources = [
  "src/components/board/capturedPieces.tsx",
  "src/components/board/evaluationBar.tsx",
  "src/components/board/index.tsx",
  "src/components/board/playerHeader.tsx",
  "src/components/board/squareRenderer.tsx",
  "src/sections/analysis/board/index.tsx",
  "src/sections/play/board.tsx",
];

const modules: Record<string, Record<string, unknown>> = {
  "src/components/board/capturedPieces.tsx": capturedPieces,
  "src/components/board/evaluationBar.tsx": evaluationBar,
  "src/components/board/index.tsx": board,
  "src/components/board/playerHeader.tsx": playerHeader,
  "src/components/board/squareRenderer.tsx": squareRenderer,
  "src/sections/analysis/board/index.tsx": analysisBoard,
  "src/sections/play/board.tsx": playBoard,
};

export const run = async (): Promise<unknown> => ({
  data: Object.fromEntries(
    sources.map((path) => [path, exportedData(modules[path])])
  ),
  surface: exportSurfaces(sources),
});
