// Small hooks over the ladder for other screens (Home in particular). They
// re-render on any change to the stored games, ratings or the game in
// progress, sync and other tabs included.

import { useMemo } from "react";
import {
  BotLadderState,
  LadderBot,
  LadderResult,
  PlayerColor,
  useLadderState,
} from "@/lib/bots";
import { useRecord } from "@/lib/storage";
import { CURRENT_SESSION_ID, playSessions } from "@/sections/play/sessionStore";
import { isPlaySession, PlaySession } from "@/sections/play/session";
import { matchLine, nextGameNumber } from "./labels";

/** Link that starts (or resumes) a ladder or friendly game against a bot. */
export const ladderGameHref = (botId: string) =>
  `/play/game?bot=${encodeURIComponent(botId)}`;

/** Link that resumes the stored game in progress. */
export const RESUME_HREF = "/play/game";

/** The unfinished game stored on this device (or synced), if any. */
export const useGameInProgress = (): {
  session?: PlaySession;
  loading: boolean;
  error: Error | null;
} => {
  const { data, loading, error } = useRecord(playSessions, CURRENT_SESSION_ID);
  const session =
    isPlaySession(data) && !data.end && data.moves.length > 0
      ? data
      : undefined;
  return { session, loading, error };
};

export interface NextLadderGame {
  bot: LadderBot;
  /** Game number inside the open match (1 for a new match). */
  gameNumber: number;
  matchNumber: number;
  /** The owner's colour in that game. */
  color: PlayerColor;
  /** Where the primary action goes. */
  href: string;
  /** Set when a game is already under way: resume it rather than start one. */
  resume?: { opponentName: string; moves: number; mode: PlaySession["mode"] };
}

export interface NextLadderGameView {
  /** Undefined while loading, on error, or when the ladder is complete. */
  next?: NextLadderGame;
  complete: boolean;
  loading: boolean;
  error: Error | null;
}

/** The next ladder game for a "Play" call to action. */
export const useNextLadderGame = (): NextLadderGameView => {
  const { ladder, loading, error } = useLadderState();
  const progress = useGameInProgress();
  const next = useMemo((): NextLadderGame | undefined => {
    if (loading || error) return undefined;
    const current = ladder.bots.find((b) => b.bot.id === ladder.currentId);
    if (!current) return undefined;
    const s = progress.session;
    return {
      bot: current.bot,
      gameNumber: nextGameNumber(current.match),
      matchNumber: current.match.number,
      color: current.nextColor,
      href: s ? RESUME_HREF : ladderGameHref(current.bot.id),
      resume: s
        ? { opponentName: s.opponentName, moves: s.moves.length, mode: s.mode }
        : undefined,
    };
  }, [ladder, loading, error, progress.session]);
  return {
    next,
    complete: ladder.complete,
    loading: loading || progress.loading,
    error: error ?? progress.error,
  };
};

export interface LadderSummaryView {
  beaten: number;
  total: number;
  complete: boolean;
  current?: {
    bot: LadderBot;
    /** "You lead 1 to 0", "New match". */
    matchText: string;
    results: LadderResult[];
    playerScore: number;
    botScore: number;
  };
  /** Every rung, weakest first, for a compact ladder drawing. */
  rungs: Pick<BotLadderState, "bot" | "status" | "beatenAt">[];
  loading: boolean;
  error: Error | null;
}

/** How far up the ladder the owner is. */
export const useLadderOverview = (): LadderSummaryView => {
  const { ladder, loading, error } = useLadderState();
  return useMemo(() => {
    const current = ladder.bots.find((b) => b.bot.id === ladder.currentId);
    return {
      beaten: ladder.beaten,
      total: ladder.bots.length,
      complete: ladder.complete,
      current: current && {
        bot: current.bot,
        matchText: matchLine(current.match, current.bot.name),
        results: current.match.results,
        playerScore: current.match.playerScore,
        botScore: current.match.botScore,
      },
      rungs: ladder.bots.map(({ bot, status, beatenAt }) => ({
        bot,
        status,
        beatenAt,
      })),
      loading,
      error,
    };
  }, [ladder, loading, error]);
};
