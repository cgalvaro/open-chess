// Fast PGN scanner for broadcast dumps. It does not replay moves: it only
// reads tags and extracts the SAN tokens, which is enough to filter games.
// Move legality is checked later, when positions are aggregated.

export interface ScannedGame {
  white: string;
  black: string;
  whiteElo: number;
  blackElo: number;
  /** Result from White's point of view: 1, 0.5 or 0. */
  score: 1 | 0.5 | 0;
  year: number;
  /** Every SAN token of the game. */
  moves: string[];
}

export interface ScanFilter {
  minElo: number;
  maxElo: number;
  minPlies: number;
}

export const DEFAULT_FILTER: ScanFilter = {
  minElo: 2200,
  maxElo: 2900,
  minPlies: 20,
};

const TAG_RE = /^\[(\w+) "(.*)"\]$/;
const MOVE_NUMBER_RE = /^\d+\.+/;
const RESULTS = new Set(["1-0", "0-1", "1/2-1/2", "*"]);

/** Strips comments, variations, NAGs and move numbers, returns SAN tokens. */
export const movetextToSan = (movetext: string): string[] => {
  let text = movetext.replace(/\{[^}]*\}/g, " ").replace(/;[^\n]*/g, " ");
  // Variations can nest; peel the innermost pairs until none are left.
  let previous: string;
  do {
    previous = text;
    text = text.replace(/\([^()]*\)/g, " ");
  } while (text !== previous);
  const out: string[] = [];
  for (const raw of text.split(/\s+/)) {
    if (!raw || raw.startsWith("$") || RESULTS.has(raw)) continue;
    const token = raw.replace(MOVE_NUMBER_RE, "").replace(/[!?]+$/, "");
    if (token) out.push(token);
  }
  return out;
};

/**
 * Parses one game from its tag map and movetext. Returns undefined when the
 * game is not a standard, decisive-or-drawn, in-range, long-enough game.
 */
export const gameFromParts = (
  tags: Record<string, string>,
  movetext: string,
  filter: ScanFilter = DEFAULT_FILTER
): ScannedGame | undefined => {
  const variant = tags.Variant;
  if (variant && variant.toLowerCase() !== "standard") return undefined;
  if (tags.FEN || tags.SetUp === "1") return undefined;
  const score =
    tags.Result === "1-0"
      ? 1
      : tags.Result === "0-1"
        ? 0
        : tags.Result === "1/2-1/2"
          ? 0.5
          : undefined;
  if (score === undefined) return undefined;
  const whiteElo = Number(tags.WhiteElo);
  const blackElo = Number(tags.BlackElo);
  if (!Number.isFinite(whiteElo) || !Number.isFinite(blackElo))
    return undefined;
  if (
    whiteElo < filter.minElo ||
    whiteElo > filter.maxElo ||
    blackElo < filter.minElo ||
    blackElo > filter.maxElo
  ) {
    return undefined;
  }
  const moves = movetextToSan(movetext);
  if (moves.length < filter.minPlies) return undefined;
  const date = tags.UTCDate ?? tags.Date ?? "";
  const year = Number(date.slice(0, 4)) || 0;
  return {
    white: tags.White ?? "",
    black: tags.Black ?? "",
    whiteElo,
    blackElo,
    score,
    year,
    moves,
  };
};

/**
 * Walks the lines of a PGN file and calls onGame for every game that passes
 * the filter. Also reports how many games were seen.
 */
export const scanPgnLines = async (
  lines: AsyncIterable<string>,
  onGame: (game: ScannedGame) => void,
  filter: ScanFilter = DEFAULT_FILTER
): Promise<{ seen: number; kept: number }> => {
  let seen = 0;
  let kept = 0;
  let tags: Record<string, string> = {};
  let hasTags = false;
  let movetext: string[] = [];
  let inMoves = false;

  const flush = () => {
    if (hasTags) {
      seen++;
      const game = gameFromParts(tags, movetext.join(" "), filter);
      if (game) {
        kept++;
        onGame(game);
      }
    }
    tags = {};
    hasTags = false;
    movetext = [];
    inMoves = false;
  };

  for await (const line of lines) {
    if (line.startsWith("[")) {
      if (inMoves) flush();
      const match = TAG_RE.exec(line);
      if (match) {
        tags[match[1]] = match[2];
        hasTags = true;
      }
    } else if (line.trim() === "") {
      if (hasTags && movetext.length > 0) flush();
    } else if (hasTags) {
      inMoves = true;
      movetext.push(line);
    }
  }
  flush();
  return { seen, kept };
};
