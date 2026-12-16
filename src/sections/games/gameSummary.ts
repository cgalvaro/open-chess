import type { GameOutcome } from "@/components/ui";
import { Game } from "@/types/game";
import {
  CHESS_COM_USERNAME_KEY,
  LICHESS_USERNAME_KEY,
  parseUsernameList,
} from "@/sections/settings/accountsStore";

export type Side = "w" | "b";

const YOU_NAMES = ["you", "me"];

/** Names the owner plays under: "You" in local games plus saved import usernames. */
export const readKnownUsernames = (): string[] => {
  if (typeof window === "undefined") return [];
  const names: string[] = [];
  for (const key of [CHESS_COM_USERNAME_KEY, LICHESS_USERNAME_KEY]) {
    try {
      names.push(...parseUsernameList(window.localStorage.getItem(key)));
    } catch {
      // Ignore unreadable values.
    }
  }
  return names;
};

/** Which side the owner played, if it can be told from the names. */
export const getOwnerSide = (
  game: Pick<Game, "white" | "black">,
  knownNames: string[] = []
): Side | undefined => {
  const names = new Set(
    [...YOU_NAMES, ...knownNames].map((n) => n.trim().toLowerCase())
  );
  const white = names.has(game.white.name?.trim().toLowerCase() ?? "");
  const black = names.has(game.black.name?.trim().toLowerCase() ?? "");
  if (white && !black) return "w";
  if (black && !white) return "b";
  return undefined;
};

export const getOutcome = (
  result: string | undefined,
  side: Side
): GameOutcome | undefined => {
  if (result === "1/2-1/2") return "draw";
  if (result === "1-0") return side === "w" ? "win" : "loss";
  if (result === "0-1") return side === "b" ? "win" : "loss";
  return undefined;
};

/** Number of full moves in a PGN, without parsing it with chess.js. */
export const countFullMoves = (pgn: string): number => {
  const body = pgn
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\{[^}]*\}/g, " ")
    .replace(/;[^\n]*/g, " ");
  // Strip nested variations from the inside out.
  let text = body;
  let previous = "";
  while (previous !== text) {
    previous = text;
    text = text.replace(/\([^()]*\)/g, " ");
  }
  const tokens = text
    .split(/\s+/)
    .map((t) => t.replace(/^\d+\.(\.\.)?/, ""))
    .filter(
      (t) =>
        t &&
        !/^\$\d+$/.test(t) &&
        !["1-0", "0-1", "1/2-1/2", "*"].includes(t) &&
        /^[a-hKQRBNO]/.test(t)
    );
  return Math.ceil(tokens.length / 2);
};

const header = (pgn: string, name: string): string | undefined => {
  const match = pgn.match(new RegExp(`\\[${name}\\s+"([^"]*)"\\]`));
  const value = match?.[1]?.trim();
  return value && value !== "?" ? value : undefined;
};

const prettifyChessComOpening = (url: string): string | undefined => {
  const slug = url.split("/openings/")[1];
  if (!slug) return undefined;
  const words = decodeURIComponent(slug)
    .split(/[-_]+/)
    .filter((w) => w && !/^\d/.test(w));
  // chess.com slugs end with the move list (e.g. "...-3.Bc4"); keep the name part.
  const name: string[] = [];
  for (const w of words) {
    if (/^[a-h][1-8]$/.test(w) || /^[KQRBN][a-h]?[1-8]$/.test(w)) break;
    name.push(w);
  }
  return name.length ? name.join(" ") : undefined;
};

export interface OpeningInfo {
  eco?: string;
  name?: string;
}

/** Names an opening from the moves (see ./openingFromMoves). */
export type OpeningNamer = (pgn: string) => OpeningInfo | undefined;

/**
 * Opening from PGN headers, then from the review, then from the moves with
 * the local openings table when a namer is given.
 */
export const getOpening = (
  game: Pick<Game, "pgn" | "eval">,
  nameFromMoves?: OpeningNamer
): OpeningInfo => {
  const eco = header(game.pgn, "ECO");
  let name = header(game.pgn, "Opening");
  if (!name) {
    const url = header(game.pgn, "ECOUrl");
    if (url) name = prettifyChessComOpening(url);
  }
  if (!name && game.eval) {
    for (let i = game.eval.positions.length - 1; i >= 0; i--) {
      const opening = game.eval.positions[i]?.opening;
      if (opening) {
        name = opening;
        break;
      }
    }
  }
  if (!name && nameFromMoves) {
    const found = nameFromMoves(game.pgn);
    if (found?.name) return { eco: eco ?? found.eco, name: found.name };
  }
  return { eco, name };
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** Parses PGN dates such as "2026.12.13". Unknown parts ("??") give undefined. */
export const parsePgnDate = (date?: string): Date | undefined => {
  const m = date?.match(/^(\d{4})[.-](\d{2})[.-](\d{2})$/);
  if (!m) return undefined;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? undefined : d;
};

/** "Today", "Yesterday", "13 Dec", or "13 Dec 2024" for other years. */
export const formatGameDate = (date: Date | undefined, today: Date): string => {
  if (!date) return "Date unknown";
  const startOf = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(today) - startOf(date)) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  const base = `${date.getDate()} ${MONTHS[date.getMonth()]}`;
  return date.getFullYear() === today.getFullYear()
    ? base
    : `${base} ${date.getFullYear()}`;
};

export interface GameSummary {
  id: number;
  /** Owner's side when known. */
  side?: Side;
  outcome?: GameOutcome;
  /** Raw PGN result, e.g. "1-0". */
  result?: string;
  /** The other player when the owner is known, else White. */
  opponent: { name: string; rating?: number };
  /** Both players for games where the owner is unknown. */
  white: { name: string; rating?: number };
  black: { name: string; rating?: number };
  opening: OpeningInfo;
  movesNb: number;
  date?: Date;
  dateLabel: string;
  reviewed: boolean;
  /** Owner's accuracy, or White's and Black's when the owner is unknown. */
  accuracy?: { own?: number; white: number; black: number };
  /** For sorting: newest first. */
  sortKey: number;
}

/** A player slot with a readable name: PGN placeholders such as "?" become "White" / "Black". */
export const readablePlayer = <P extends { name?: string }>(
  p: P,
  fallback: "White" | "Black"
): P & { name: string } => {
  const name = p.name?.trim();
  return { ...p, name: name && name !== "?" ? name : fallback };
};

export const summarizeGame = (
  game: Game,
  knownNames: string[],
  today: Date,
  nameFromMoves?: OpeningNamer
): GameSummary => {
  const side = getOwnerSide(game, knownNames);
  const date = parsePgnDate(game.date);
  const acc = game.eval?.accuracy;
  const movesNb = game.eval
    ? Math.ceil((game.eval.positions.length - 1) / 2)
    : countFullMoves(game.pgn);
  return {
    id: game.id,
    side,
    outcome: side ? getOutcome(game.result, side) : undefined,
    result: game.result && game.result !== "*" ? game.result : undefined,
    opponent:
      side === "w"
        ? readablePlayer(game.black, "Black")
        : readablePlayer(game.white, "White"),
    white: readablePlayer(game.white, "White"),
    black: readablePlayer(game.black, "Black"),
    opening: getOpening(game, nameFromMoves),
    movesNb,
    date,
    dateLabel: formatGameDate(date, today),
    reviewed: !!game.eval,
    accuracy: acc
      ? {
          own: side === "w" ? acc.white : side === "b" ? acc.black : undefined,
          white: acc.white,
          black: acc.black,
        }
      : undefined,
    // Dated games by date, then by insertion order (id) within a day.
    sortKey: (date?.getTime() ?? 0) + game.id / 1e6,
  };
};

export const sortNewestFirst = (a: GameSummary, b: GameSummary) =>
  b.sortKey - a.sortKey || b.id - a.id;

/** "Won · Today · 47 moves" style subtitle. */
export const gameSubtitle = (s: GameSummary): string => {
  const parts: string[] = [];
  if (s.outcome)
    parts.push(
      s.outcome === "win" ? "Won" : s.outcome === "loss" ? "Lost" : "Drawn"
    );
  else if (s.result)
    parts.push(s.result.replace("1/2-1/2", "½–½").replace("-", "–"));
  parts.push(s.dateLabel);
  if (s.movesNb > 0)
    parts.push(`${s.movesNb} move${s.movesNb === 1 ? "" : "s"}`);
  return parts.join(" · ");
};
