// Adapter for A11 (analysis panels and engine settings), new implementation.
// Output shape follows parity/golden/a11.json: the export surface of the
// fourteen files from the type checker and their exported plain data
// (RECAP_COLUMNS and sortedMoveClassfications).
import { exportSurfaces, exportedData } from "../lib/surface";

export const item = "a11";

export const sources = [
  "src/sections/analysis/panelBody/analysisTab/engineLines/index.tsx",
  "src/sections/analysis/panelBody/analysisTab/engineLines/lineEvaluation.tsx",
  "src/sections/analysis/panelBody/classificationTab/index.tsx",
  "src/sections/analysis/panelBody/classificationTab/movesClassificationsRecap/classificationRow.tsx",
  "src/sections/analysis/panelBody/classificationTab/movesClassificationsRecap/index.tsx",
  "src/sections/analysis/panelBody/graphTab/index.tsx",
  "src/sections/analysis/panelBody/graphTab/tooltip.tsx",
  "src/sections/analysis/panelHeader/index.tsx",
  "src/sections/analysis/panelHeader/loadGame.tsx",
  "src/sections/analysis/panelToolbar/index.tsx",
  "src/sections/analysis/panelToolbar/saveButton.tsx",
  "src/sections/engineSettings/arrowOptions.tsx",
  "src/sections/engineSettings/engineSettingsDialog.tsx",
  "src/sections/settings/engine.tsx",
];

const loaders: Record<string, () => Promise<Record<string, unknown>>> = {
  "src/sections/analysis/panelBody/analysisTab/engineLines/index.tsx": () =>
    import("../../src/sections/analysis/panelBody/analysisTab/engineLines"),
  "src/sections/analysis/panelBody/analysisTab/engineLines/lineEvaluation.tsx":
    () =>
      import(
        "../../src/sections/analysis/panelBody/analysisTab/engineLines/lineEvaluation"
      ),
  "src/sections/analysis/panelBody/classificationTab/index.tsx": () =>
    import("../../src/sections/analysis/panelBody/classificationTab"),
  "src/sections/analysis/panelBody/classificationTab/movesClassificationsRecap/classificationRow.tsx":
    () =>
      import(
        "../../src/sections/analysis/panelBody/classificationTab/movesClassificationsRecap/classificationRow"
      ),
  "src/sections/analysis/panelBody/classificationTab/movesClassificationsRecap/index.tsx":
    () =>
      import(
        "../../src/sections/analysis/panelBody/classificationTab/movesClassificationsRecap"
      ),
  "src/sections/analysis/panelBody/graphTab/index.tsx": () =>
    import("../../src/sections/analysis/panelBody/graphTab"),
  "src/sections/analysis/panelBody/graphTab/tooltip.tsx": () =>
    import("../../src/sections/analysis/panelBody/graphTab/tooltip"),
  "src/sections/analysis/panelHeader/index.tsx": () =>
    import("../../src/sections/analysis/panelHeader"),
  "src/sections/analysis/panelHeader/loadGame.tsx": () =>
    import("../../src/sections/analysis/panelHeader/loadGame"),
  "src/sections/analysis/panelToolbar/index.tsx": () =>
    import("../../src/sections/analysis/panelToolbar"),
  "src/sections/analysis/panelToolbar/saveButton.tsx": () =>
    import("../../src/sections/analysis/panelToolbar/saveButton"),
  "src/sections/engineSettings/arrowOptions.tsx": () =>
    import("../../src/sections/engineSettings/arrowOptions"),
  "src/sections/engineSettings/engineSettingsDialog.tsx": () =>
    import("../../src/sections/engineSettings/engineSettingsDialog"),
  "src/sections/settings/engine.tsx": () =>
    import("../../src/sections/settings/engine"),
};

export const run = async (): Promise<unknown> => {
  const data: Record<string, unknown> = {};
  for (const path of sources) data[path] = exportedData(await loaders[path]());
  return { data, surface: exportSurfaces(sources) };
};
