// Words and small derived facts for the ladder screens. Pure, tested in
// labels.test.ts.

import { Chess } from "chess.js";
import {
  BOOK_LINES,
  formatMatchScore,
  LadderBot,
  MatchState,
  PlayerColor,
} from "@/lib/bots";

/** "You lead 1 to 0", "Mara leads 1.5 to 0.5", "Level at 1 to 1", "New match". */
export const matchLine = (
  match: Pick<MatchState, "results" | "playerScore" | "botScore" | "phase">,
  botName: string
): string => {
  if (match.results.length === 0) return "New match";
  const score = formatMatchScore(match);
  if (match.playerScore > match.botScore) return `You lead ${score}`;
  if (match.botScore > match.playerScore) {
    const bot = formatMatchScore({
      playerScore: match.botScore,
      botScore: match.playerScore,
    });
    return `${botName} leads ${bot}`;
  }
  return match.phase === "decider"
    ? `Level at ${score}, the next game decides`
    : `Level at ${score}`;
};

/** Number of the next game inside the open match. */
export const nextGameNumber = (match: Pick<MatchState, "results">) =>
  match.results.length + 1;

export const colorWord = (color: PlayerColor) =>
  color === "white" ? "White" : "Black";

/** "3 W, 1 D, 2 L" style counts, or undefined with no game. */
export const recordWords = (record: {
  wins: number;
  draws: number;
  losses: number;
  games: number;
}) =>
  record.games === 0
    ? undefined
    : `${record.wins} won, ${record.draws} drawn, ${record.losses} lost`;

/** "15 Dec", or "15 Dec 2025" outside the current year. */
export const shortDate = (iso: string | undefined, now = new Date()) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  });
};

/** Signed change for display: "+34", "−12", "±0". */
export const signed = (delta: number) => {
  const r = Math.round(delta);
  return r > 0 ? `+${r}` : r < 0 ? `−${Math.abs(r)}` : "±0";
};

/**
 * The piece that marks a bot: a figurine on a light square, one per rung so
 * the rows are easy to tell apart. Pawns at the bottom, the king at the top.
 */
const MARKS: Record<string, string> = {
  pip: "wP",
  mara: "wN",
  theo: "wB",
  ines: "bN",
  bruno: "wR",
  lucia: "bP",
  viktor: "bB",
  nadia: "wQ",
  kasper: "bR",
  sable: "bK",
};

export const botMarkPiece = (botId: string) => MARKS[botId] ?? "wP";

export interface FavouriteLine {
  name: string;
  /** Moves in SAN from the start. */
  san: string[];
  /** Position after them. */
  fen: string;
  /** Last move squares, for the board tint. */
  lastMove?: [string, string];
}

/**
 * The opening a bot likes most with the colour it plays next, cut where the
 * bot leaves its book (at least four plies, at most eight).
 */
export const favouriteLine = (
  bot: LadderBot,
  botColor: PlayerColor
): FavouriteLine | undefined => {
  const prefs = bot.repertoire[botColor];
  if (!prefs) return undefined;
  const ranked = Object.entries(prefs).sort((a, b) => b[1] - a[1]);
  for (const [id] of ranked) {
    const line = BOOK_LINES.find((l) => l.id === id);
    if (!line) continue;
    const plies = Math.max(4, Math.min(8, bot.bookMaxPly));
    const san = line.san.split(" ").slice(0, plies);
    const chess = new Chess();
    let lastMove: [string, string] | undefined;
    for (const move of san) {
      const m = chess.move(move);
      lastMove = [m.from, m.to];
    }
    return { name: line.name, san, fen: chess.fen(), lastMove };
  }
  return undefined;
};

/** What unlocks a locked bot. */
export const unlockHint = (previous: LadderBot | undefined) =>
  previous ? `Unlocks after ${previous.name}` : "Open";
