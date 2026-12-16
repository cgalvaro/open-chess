import type { GameOutcome } from "@/components/ui";
import type { GameSummary } from "@/sections/games/gameSummary";

/** Where a game came from, for the small source word on Home. */
export type GameSource = "chesscom" | "here" | "pgn";

export interface HomeGame {
  id: number;
  source: GameSource;
  /** chess.com time class, e.g. "rapid". */
  timeClass?: string;
  outcome?: GameOutcome;
  /** Raw result when the owner is not in the game, e.g. "1-0". */
  result?: string;
  title: string;
  /** Opponent rating when known. */
  rating?: number;
  opening?: string;
  dateLabel: string;
  /** Day the game was played, when known. */
  at?: Date;
  /** The game has a result. */
  finished: boolean;
  moves: number;
  reviewed: boolean;
  /** The owner's side is known. */
  ownerKnown: boolean;
  /** The owner's side, when known. */
  side?: "w" | "b";
  accuracy?: number;
  /** Both players' accuracy when the owner is unknown. */
  sides?: { white: number; black: number };
}

/** The extra fields chess.com games carry (see docs/CHESSCOM.md). */
export interface SourceFields {
  source?: string;
  timeClass?: string;
  ownerColor?: "white" | "black";
  ownerResult?: "win" | "loss" | "draw";
  ownerAccuracy?: number;
  site?: string;
  white?: { name?: string };
  black?: { name?: string };
}

const sourceOf = (raw: SourceFields | undefined): GameSource => {
  if (raw?.source === "chesscom") return "chesscom";
  const you = [raw?.white?.name, raw?.black?.name].some(
    (n) => n?.trim().toLowerCase() === "you"
  );
  return you ? "here" : "pgn";
};

/** One recent-games row from a summary and the stored record behind it. */
export const toHomeGame = (s: GameSummary, raw?: SourceFields): HomeGame => {
  // A chess.com game knows its owner from the import, even when the saved
  // username was never entered on this device.
  const side =
    s.side ??
    (raw?.ownerColor === "white"
      ? "w"
      : raw?.ownerColor === "black"
        ? "b"
        : undefined);
  const opponent = side === "w" ? s.black : side === "b" ? s.white : s.opponent;
  const outcome = s.outcome ?? raw?.ownerResult;
  const accuracy =
    s.accuracy?.own ??
    raw?.ownerAccuracy ??
    (side && s.accuracy
      ? side === "w"
        ? s.accuracy.white
        : s.accuracy.black
      : undefined);
  return {
    id: s.id,
    source: sourceOf(raw),
    timeClass: raw?.timeClass,
    outcome,
    result: outcome ? undefined : s.result,
    title: side ? opponent.name : `${s.white.name} against ${s.black.name}`,
    rating: side ? opponent.rating : undefined,
    opening: s.opening.name ?? s.opening.eco,
    dateLabel: s.dateLabel,
    at: s.date,
    finished: !!s.result || !!outcome,
    moves: s.movesNb,
    reviewed: s.reviewed,
    ownerKnown: !!side,
    side,
    accuracy,
    sides:
      !side && s.accuracy
        ? { white: s.accuracy.white, black: s.accuracy.black }
        : undefined,
  };
};

const CLASS_WORD: Record<string, string> = {
  rapid: "Rapid",
  blitz: "Blitz",
  bullet: "Bullet",
  daily: "Daily",
};

/** "chess.com rapid", "Played here", "Imported". */
export const sourceLabel = (g: Pick<HomeGame, "source" | "timeClass">) =>
  g.source === "chesscom"
    ? `chess.com${g.timeClass ? ` ${CLASS_WORD[g.timeClass]?.toLowerCase() ?? g.timeClass}` : ""}`
    : g.source === "here"
      ? "Played here"
      : "Imported";
