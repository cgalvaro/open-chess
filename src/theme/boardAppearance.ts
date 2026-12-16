import { atomWithStorage } from "jotai/utils";
import { board } from "./tokens";

export interface BoardColorPreset {
  id: string;
  label: string;
  note: string;
  light: string;
  dark: string;
}

/** Board square colour presets. "green" is the token default, the house board. */
export const BOARD_COLOR_PRESETS = [
  {
    id: "green",
    label: "Green",
    note: "The house board: green and cream, like a club set.",
    light: board.lightSquare,
    dark: board.darkSquare,
  },
  {
    id: "wood",
    label: "Wood",
    note: "Natural maple and walnut.",
    light: board.presets.wood.light,
    dark: board.presets.wood.dark,
  },
  {
    id: "walnut",
    label: "Walnut",
    note: "Deeper and warmer, calmer for long sessions.",
    light: board.presets.walnut.light,
    dark: board.presets.walnut.dark,
  },
  {
    id: "stone",
    label: "Stone",
    note: "Quiet warm grey that sits on the page.",
    light: board.presets.stone.light,
    dark: board.presets.stone.dark,
  },
  {
    id: "slate",
    label: "Slate",
    note: "Cool grey blue with soft contrast.",
    light: board.presets.slate.light,
    dark: board.presets.slate.dark,
  },
  {
    id: "print",
    label: "Print",
    note: "Diagram style, like a printed chess book.",
    light: board.presets.print.light,
    dark: board.presets.print.dark,
  },
] as const satisfies readonly BoardColorPreset[];

export type BoardColorPresetId = (typeof BOARD_COLOR_PRESETS)[number]["id"];

export const BOARD_COLORS_STORAGE_KEY = "board-colors";
export const DEFAULT_BOARD_COLORS: BoardColorPresetId = "green";
export const DEFAULT_PIECE_SET = board.pieceSet;

export const boardColorsAtom = atomWithStorage<BoardColorPresetId>(
  BOARD_COLORS_STORAGE_KEY,
  DEFAULT_BOARD_COLORS
);

export const getBoardColorPreset = (id: string | null | undefined) =>
  BOARD_COLOR_PRESETS.find((p) => p.id === id) ?? BOARD_COLOR_PRESETS[0];

/**
 * Applies a preset to the --sq-light-base and --sq-dark-base variables on
 * <html>. The token block derives --sq-light and --sq-dark from them per mode.
 */
export const applyBoardColors = (id: string) => {
  if (typeof document === "undefined") return;
  const preset = getBoardColorPreset(id);
  const root = document.documentElement;
  root.style.setProperty("--sq-light-base", preset.light);
  root.style.setProperty("--sq-dark-base", preset.dark);
};

/** Pre-paint part of the init script: restores the board colours. */
export const boardColorsInitScript = `(function(){try{var p=${JSON.stringify(
  Object.fromEntries(BOARD_COLOR_PRESETS.map((p) => [p.id, [p.light, p.dark]]))
)};var raw=localStorage.getItem("${BOARD_COLORS_STORAGE_KEY}");var id=raw?JSON.parse(raw):null;var c=p[id];if(c){var s=document.documentElement.style;s.setProperty("--sq-light-base",c[0]);s.setProperty("--sq-dark-base",c[1]);}}catch(e){}})();`;
