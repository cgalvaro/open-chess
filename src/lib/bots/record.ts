// Recording a finished ladder game: one immutable "ladderGames" record and
// one immutable "ratingEvents" record (the play rating change), through the
// storage layer so export, import and sync carry them. See docs/STORAGE.md.

import {
  createRatingEvent,
  foldRatings,
  Glicko2Rating,
  RatingEvent,
  ratingEvents,
  Score,
} from "@/lib/rating";
import { COLLECTIONS, defineCollection } from "@/lib/storage/collections";
import { newId, nowIso } from "@/lib/storage/ids";
import { getLadderBot, LadderBot } from "./ladder";
import {
  deriveLadderState,
  LadderGame,
  LadderResult,
  LadderState,
  MatchOutcome,
  PlayerColor,
  resultPoints,
} from "./match";

/** Typed handle on the "ladderGames" collection. */
export const ladderGames = defineCollection<LadderGame>(
  COLLECTIONS.ladderGames
);

/**
 * Rating deviation given to a bot as an opponent. Bots do not change
 * strength, but their labels carry calibration error (about 50 to 100 points,
 * docs/BOTS.md), so they are not treated as exact.
 */
export const BOT_RATING_DEVIATION = 60;

export const RATING_SOURCE_LADDER = "ladder";

export interface FinishedLadderGame {
  botId: string;
  playerColor: PlayerColor;
  result: LadderResult;
  /** Default: now. */
  at?: string;
  reason?: string;
  plies?: number;
  gameUid?: string;
  /**
   * Record id. Pass a stable id (for example the saved game uid) to make
   * recording idempotent: a second call with the same id changes nothing.
   * Default: a new unique id.
   */
  id?: string;
}

export interface RecordedLadderGame {
  id: string;
  game: LadderGame;
  /** Missing only for an earlier record whose event has not synced yet. */
  ratingEvent?: RatingEvent;
  ratingBefore: Glicko2Rating;
  ratingAfter: Glicko2Rating;
  /** Set when this game decided the match. */
  matchOutcome?: MatchOutcome;
  /** True when this game beat the bot for the first time. */
  newlyBeaten: boolean;
  /** Ladder state after this game. */
  ladder: LadderState;
  /** False when a record with this id already existed (nothing written). */
  created: boolean;
}

/** Whether a game decided the match, from the bot's ladder state before and after it. */
const matchOutcomeOf = (
  before: { matchesWon: number; matchesLost: number },
  after: { matchesWon: number; matchesLost: number }
): MatchOutcome | undefined =>
  after.matchesWon > before.matchesWon
    ? "won"
    : after.matchesLost > before.matchesLost
      ? "lost"
      : undefined;

const scoreOf = (result: LadderResult): Score => resultPoints(result) as Score;

/** The ladder game record for a finished game (pure). */
export const buildLadderGame = (
  bot: LadderBot,
  finished: FinishedLadderGame
): LadderGame => {
  const game: LadderGame = {
    v: 1,
    botId: bot.id,
    botElo: bot.elo,
    playerColor: finished.playerColor,
    result: finished.result,
    at: finished.at ?? nowIso(),
  };
  if (finished.reason) game.reason = finished.reason;
  if (finished.plies !== undefined) game.plies = finished.plies;
  if (finished.gameUid) game.gameUid = finished.gameUid;
  return game;
};

/**
 * Stores a finished ladder game and the resulting play rating change.
 * Returns what the result screen needs: the rating before and after, whether
 * the match was decided and the new ladder state.
 */
export const recordLadderGame = async (
  finished: FinishedLadderGame
): Promise<RecordedLadderGame> => {
  const bot = getLadderBot(finished.botId);
  if (!bot) throw new Error(`Unknown ladder bot: ${finished.botId}`);
  const id = finished.id ?? newId();

  const [existingGames, events] = await Promise.all([
    ladderGames.list(),
    ratingEvents.list(),
  ]);
  const previous = existingGames.find((r) => r.id === id);
  const before = deriveLadderState(existingGames);
  const wasBeaten =
    before.bots.find((b) => b.bot.id === bot.id)?.status === "beaten";

  if (previous) {
    // Already recorded: report it without writing anything.
    const event = events.find(
      (e) => e.data.source === RATING_SOURCE_LADDER && e.data.ref === id
    )?.data;
    const ratingBefore = event?.before ?? foldRatings(events, "play");
    const ratingAfter = event
      ? {
          rating: event.before.rating + event.delta.rating,
          deviation: event.before.deviation + event.delta.deviation,
          volatility: event.before.volatility + event.delta.volatility,
        }
      : ratingBefore;
    // Replay the ladder up to this game, so a result screen rebuilt after a
    // reload still shows the match line and the match outcome this game made.
    const upTo = existingGames.filter((r) => r.data.at <= previous.data.at);
    const without = upTo.filter((r) => r.id !== id);
    const ladderBefore = deriveLadderState(without);
    const ladderAfter = deriveLadderState(upTo);
    const botPrev = ladderBefore.bots.find((b) => b.bot.id === bot.id)!;
    const botNext = ladderAfter.bots.find((b) => b.bot.id === bot.id)!;
    return {
      id,
      game: previous.data,
      ratingEvent: event,
      ratingBefore,
      ratingAfter,
      matchOutcome: matchOutcomeOf(botPrev, botNext),
      newlyBeaten: botPrev.status !== "beaten" && botNext.status === "beaten",
      ladder: ladderAfter,
      created: false,
    };
  }

  const game = buildLadderGame(bot, finished);
  const current = foldRatings(events, "play");
  const { event, after } = createRatingEvent(current, {
    kind: "play",
    opponent: { rating: bot.elo, deviation: BOT_RATING_DEVIATION },
    score: scoreOf(finished.result),
    at: game.at,
    source: RATING_SOURCE_LADDER,
    ref: id,
  });

  await ladderGames.put(id, game);
  await ratingEvents.add(event);

  const ladder = deriveLadderState([
    ...existingGames,
    {
      collection: ladderGames.name,
      id,
      data: game,
      updatedAt: game.at,
      deviceId: "",
    },
  ]);
  const botBefore = before.bots.find((b) => b.bot.id === bot.id)!;
  const botAfter = ladder.bots.find((b) => b.bot.id === bot.id)!;
  const matchOutcome = matchOutcomeOf(botBefore, botAfter);

  return {
    id,
    game,
    ratingEvent: event,
    ratingBefore: {
      rating: current.rating,
      deviation: current.deviation,
      volatility: current.volatility,
    },
    ratingAfter: after,
    matchOutcome,
    newlyBeaten: !wasBeaten && botAfter.status === "beaten",
    ladder,
    created: true,
  };
};
