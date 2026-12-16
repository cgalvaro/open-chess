// Small hooks over the ladder for other screens (Home in particular). They
// re-render on any change to the stored games, ratings or the game in
// progress, sync and other tabs included.

import { useMemo } from "react";
import {
  BotLadderState,
  GameRecord,
  LadderBot,
  PlayerColor,
  useLadderState,
} from "@/lib/bots";
import { useRecord } from "@/lib/storage";
import { CURRENT_SESSION_ID, playSessions } from "@/sections/play/sessionStore";
import { isPlaySession, PlaySession } from "@/sections/play/session";
import { recordLine } from "./labels";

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
  /** Number of the game against this bot (1 for the first). */
  gameNumber: number;
  /** Wins, draws and losses against this bot so far. */
  record: GameRecord;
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
      gameNumber: current.gameNumber,
      record: current.record,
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
    /** "Your record: 1 won, 0 drawn, 2 lost", "No games against them yet". */
    recordText: string;
    record: GameRecord;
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
        recordText: recordLine(current.record),
        record: current.record,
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
