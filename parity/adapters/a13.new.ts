// Adapter for A13 (app shell and pages), new implementation. Output shape
// follows parity/golden/a13.json. _app.tsx is left out of the data: it loads
// global CSS, which node cannot import.
import { exportSurfaces, exportedData } from "../lib/surface";
import * as documentModule from "../../src/pages/_document";
import * as indexModule from "../../src/pages/index";
import * as layoutModule from "../../src/sections/layout/index";

export const item = "a13";

export const sources = [
  "src/pages/_app.tsx",
  "src/pages/_document.tsx",
  "src/pages/index.tsx",
  "src/sections/layout/index.tsx",
];

export const run = async (): Promise<unknown> => ({
  data: {
    "src/pages/_document.tsx": exportedData(documentModule),
    "src/pages/index.tsx": exportedData(indexModule),
    "src/sections/layout/index.tsx": exportedData(layoutModule),
  },
  surface: exportSurfaces(sources),
});
