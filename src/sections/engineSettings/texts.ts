import { getRecommendedWorkersNb } from "@/lib/uci";

/**
 * Names and help texts shared by the engine settings dialog and the Engine
 * section of Settings, so the two never drift apart (DS-5).
 */
export const SEARCH_DEPTH = {
  label: "Search depth",
  help: "Deeper is more accurate and slower. 14 to 18 suits most reviews.",
  min: 10,
  max: 30,
} as const;

export const ENGINE_LINES = {
  label: "Engine lines",
  help: "How many candidate moves the engine shows.",
  min: 2,
  max: 6,
} as const;

export const ENGINE_WORKERS = {
  label: "Engine workers",
  min: 1,
  max: 12,
} as const;

export const workersHelp = (): string =>
  `More workers review games faster if your device can take it. Suggested for this device: ${getRecommendedWorkersNb()}.`;

export const LICHESS_CLOUD = {
  label: "Lichess cloud evaluations",
  help: "Off by default. When on, the positions you analyse are sent to lichess.org to reuse deeper evaluations.",
} as const;

export const CHESSCOM_AVATARS = {
  label: "Chess.com avatars",
  help: "Off by default. When on, opening a chess.com game asks chess.com for both players' profile pictures.",
} as const;
