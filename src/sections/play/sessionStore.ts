// Storage of the game in progress and of what a finished game writes, all
// through src/lib/storage (docs/STORAGE.md, docs/PLAY.md).
//
// - "playSession": one mutable record, id "current", the game being played.
//   Written after every move, so a reload or a closed tab resumes the game.
// - games store: the finished game, with the session uid as its uid.
// - "ladderGames" and "ratingEvents": through recordLadderGame, with the
//   session uid as the record id, so a repeated finish writes nothing twice.
// - "activity": the day record shared with puzzles and lessons; Play adds
//   "play" to its kinds.

import { recordLadderGame } from "@/lib/bots";
import {
  activityHasKind,
  localDateKey,
  mergeActivityDay,
} from "@/lib/puzzles/attempts";
import {
  COLLECTIONS,
  defineCollection,
  getRecord,
  putRecord,
} from "@/lib/storage";
import { addGame, getGameByUid } from "@/lib/storage/games";
import { formatGameToDatabase } from "@/lib/chess";
import { ensureDefaultSeed } from "@/sections/ladder/seed";
import {
  finishedGame,
  isPlaySession,
  PlaySession,
  SessionOutcome,
} from "./session";

export const PLAY_SESSION_COLLECTION = COLLECTIONS.playSession;
export const CURRENT_SESSION_ID = "current";
export const PLAY_ACTIVITY_KIND = "play";

export const playSessions = defineCollection<PlaySession>(
  PLAY_SESSION_COLLECTION
);

export const loadSession = async (): Promise<PlaySession | undefined> => {
  const record = await playSessions.get(CURRENT_SESSION_ID);
  return isPlaySession(record?.data) ? record.data : undefined;
};

export const saveSession = (session: PlaySession) =>
  playSessions.put(CURRENT_SESSION_ID, session);

export const clearSession = () => playSessions.remove(CURRENT_SESSION_ID);

/** Marks today as a training day for Play. Writes at most once a day. */
export const recordPlayActivity = async (now: Date = new Date()) => {
  const day = localDateKey(now);
  const existing = await getRecord<unknown>(COLLECTIONS.activity, day);
  if (activityHasKind(existing?.data, PLAY_ACTIVITY_KIND)) return;
  await putRecord(
    COLLECTIONS.activity,
    day,
    mergeActivityDay(existing?.data, day, PLAY_ACTIVITY_KIND)
  );
};

/** Saves the finished game once (keyed by the session uid); returns its local id. */
const saveFinishedGame = async (session: PlaySession): Promise<number> => {
  const existing = await getGameByUid(session.uid);
  if (existing) return existing.id;
  const chess = finishedGame(session);
  return addGame({ ...formatGameToDatabase(chess), uid: session.uid });
};

/**
 * Stores everything a finished game produces: the saved game, the ladder
 * record and rating change (ladder and friendly games), the day's activity.
 * Every step is idempotent, so it can run again after a reload. Returns the
 * session with its outcome, also written back to storage.
 */
export const finalizeSession = async (
  session: PlaySession
): Promise<PlaySession> => {
  const end = session.end;
  if (!end) return session;
  if (session.finalized) return session;

  const outcome: SessionOutcome = { ...session.outcome };
  outcome.savedGameId = await saveFinishedGame(session);

  if (session.mode !== "custom" && session.botId) {
    await ensureDefaultSeed();
    const recorded = await recordLadderGame({
      botId: session.botId,
      playerColor: session.playerColor,
      result: end.result,
      reason: end.reason,
      plies: session.moves.length,
      at: end.at,
      gameUid: session.uid,
      id: session.uid,
    });
    outcome.ratingBefore = recorded.ratingBefore.rating;
    outcome.ratingAfter = recorded.ratingAfter.rating;
    // A repeat call (created false) keeps what the first call saw, unless that
    // call never got to save it (a reload before the result screen): then the
    // replayed ladder fills the match line in.
    if (recorded.created || (!outcome.matchOutcome && !outcome.matchResults)) {
      outcome.matchOutcome = recorded.matchOutcome;
      outcome.newlyBeaten = recorded.newlyBeaten;
      const bot = recorded.ladder.bots.find((b) => b.bot.id === session.botId);
      if (bot && !recorded.matchOutcome) {
        outcome.matchResults = bot.match.results;
        outcome.playerScore = bot.match.playerScore;
        outcome.botScore = bot.match.botScore;
      }
    }
  }

  await recordPlayActivity(new Date(end.at));
  const done: PlaySession = { ...session, outcome, finalized: true };
  await saveSession(done);
  return done;
};
