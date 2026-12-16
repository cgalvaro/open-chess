/**
 * Reads and writes of the puzzle feature, all through src/lib/storage:
 * - "puzzleAttempts": one immutable record per attempt.
 * - "ratingEvents": one record per rated attempt (kind "puzzle").
 * - "srsCards": one card per missed puzzle, id "puzzle:<id>", latest wins.
 * - "activity": the day record, id "YYYY-MM-DD", gets "puzzles" in its kinds.
 */
import {
  COLLECTIONS,
  defineCollection,
  getRecord,
  listGames,
  listRecords,
  putRecord,
} from "@/lib/storage";
import { ratingEvents } from "@/lib/rating";
import {
  activityHasKind,
  attemptedIds,
  dueCards,
  extractMistakePuzzles,
  isMistakePuzzle,
  isPuzzleCard,
  localDateKey,
  mergeActivityDay,
  openingFamily,
  pickPuzzle,
  puzzleCardId,
  puzzleCardsOf,
  puzzleLoader,
  puzzleRating,
  validPuzzleRating,
  puzzleRatingEvent,
  schedulePuzzleCard,
  targetRating,
  type MistakePuzzle,
  type MistakeSourceGame,
  type Puzzle,
  type PuzzleAttempt,
  type PuzzleCard,
  type PuzzleQuery,
} from "@/lib/puzzles";
import { getOwnerSide, readKnownUsernames } from "@/sections/games/gameSummary";

export const puzzleAttempts = defineCollection<PuzzleAttempt>(
  COLLECTIONS.puzzleAttempts
);

/** Saved games, newest first, as sources for "My mistakes". */
export const loadSourceGames = async (): Promise<MistakeSourceGame[]> => {
  const games = await listGames();
  return games
    .slice()
    .sort((a, b) => b.id - a.id)
    .map((g) => ({
      id: g.id,
      uid: g.uid,
      pgn: g.pgn,
      white: g.white,
      black: g.black,
      date: g.date,
      eval: g.eval,
    }));
};

export const ownerSideOf = (game: MistakeSourceGame) =>
  getOwnerSide(game, readKnownUsernames());

export const mistakesFrom = (games: MistakeSourceGame[]): MistakePuzzle[] =>
  extractMistakePuzzles(games, { sideOf: ownerSideOf });

/** A Lichess puzzle by id, looked up in the band of its rating. */
export const findLichessPuzzle = async (
  id: string,
  rating: number
): Promise<Puzzle | undefined> => {
  const band = await puzzleLoader.loadBand(rating);
  return band.find((p) => p.id === id);
};

export interface PickContext {
  query: PuzzleQuery;
  rating: number;
  mistakes: MistakePuzzle[];
  /** Ids to skip in this sitting (puzzles already shown). */
  skip: ReadonlySet<string>;
  now: Date;
}

export type PickResult =
  | { kind: "puzzle"; puzzle: Puzzle; card?: PuzzleCard }
  | { kind: "none" };

/** The next puzzle for the chosen mode, or none when the mode is empty. */
export const pickNextPuzzle = async (ctx: PickContext): Promise<PickResult> => {
  const { query, skip, now } = ctx;
  if (query.mode === "review") {
    const cards = puzzleCardsOf(await getCardData());
    for (const card of dueCards(cards, now)) {
      if (skip.has(card.puzzleId)) continue;
      const puzzle =
        card.source === "mine"
          ? ctx.mistakes.find((m) => m.id === card.puzzleId)
          : validPuzzleRating(card.rating) === undefined
            ? undefined
            : await findLichessPuzzle(card.puzzleId, card.rating as number);
      if (puzzle) return { kind: "puzzle", puzzle, card };
    }
    return { kind: "none" };
  }

  const seen = attemptedIds(await puzzleAttempts.list());
  if (query.mode === "mine") {
    const next = ctx.mistakes.find((m) => !seen.has(m.id) && !skip.has(m.id));
    return next ? { kind: "puzzle", puzzle: next } : { kind: "none" };
  }

  const family = openingFamily(query.opening);
  const exclude = new Set([...seen, ...skip]);
  const puzzle = await pickPuzzle(
    puzzleLoader,
    targetRating(ctx.rating, query.level),
    {
      themes: query.theme ? [query.theme] : undefined,
      openingTags: family?.tags,
      excludeIds: exclude,
    }
  );
  return puzzle ? { kind: "puzzle", puzzle } : { kind: "none" };
};

const getCardData = async (): Promise<unknown[]> => {
  const records = await listRecords<unknown>(COLLECTIONS.srsCards);
  return records.map((r) => r.data);
};

export interface ResultInput {
  puzzle: Puzzle;
  mode: PuzzleQuery["mode"];
  solved: boolean;
  failure?: PuzzleAttempt["failure"];
  ms: number;
  now?: Date;
}

export interface RecordedResult {
  rated: boolean;
  /** Rating change, when rated. */
  delta?: number;
  /** Rating after the attempt, when rated. */
  after?: number;
  /** True when this attempt put the puzzle in the retry queue. */
  queued: boolean;
  /** Days until the puzzle comes back, when it is in the queue. */
  card?: PuzzleCard;
}

/** Stores one attempt: the attempt, the rating event, the retry card and the day. */
export const recordPuzzleResult = async (
  input: ResultInput
): Promise<RecordedResult> => {
  const now = input.now ?? new Date();
  const at = now.toISOString();
  const { puzzle, solved } = input;
  const source = isMistakePuzzle(puzzle) ? "mine" : "lichess";
  const first = !attemptedIds(await puzzleAttempts.list()).has(puzzle.id);
  const rated = first && source === "lichess";

  let delta: number | undefined;
  let after: number | undefined;
  if (rated) {
    const current = puzzleRating(await ratingEvents.list());
    const result = puzzleRatingEvent(current, puzzle, solved, at);
    await ratingEvents.add(result.event);
    delta = result.event.delta.rating;
    after = result.after.rating;
  }

  await puzzleAttempts.add({
    v: 1,
    puzzleId: puzzle.id,
    source,
    ...(validPuzzleRating(puzzle.rating) !== undefined
      ? { rating: puzzle.rating }
      : {}),
    solved,
    ...(input.failure ? { failure: input.failure } : {}),
    first,
    mode: input.mode,
    ms: Math.max(0, Math.round(input.ms)),
    ...(delta !== undefined
      ? { ratingDelta: Math.round(delta * 10) / 10 }
      : {}),
    at,
  });

  const cardId = puzzleCardId(puzzle.id);
  const existing = await getRecord<unknown>(COLLECTIONS.srsCards, cardId);
  const existingCard =
    existing && isPuzzleCard(existing.data) ? existing.data : undefined;
  const card = schedulePuzzleCard(
    existingCard,
    { puzzleId: puzzle.id, source, rating: puzzle.rating, solved },
    now
  );
  if (card && card !== existingCard) {
    await putRecord(COLLECTIONS.srsCards, cardId, card);
  }

  const day = localDateKey(now);
  const dayRecord = await getRecord<unknown>(COLLECTIONS.activity, day);
  if (!activityHasKind(dayRecord?.data, "puzzles")) {
    await putRecord(
      COLLECTIONS.activity,
      day,
      mergeActivityDay(dayRecord?.data, day, "puzzles")
    );
  }

  return {
    rated,
    delta,
    after,
    queued: !!card && !card.retired,
    card: card && !card.retired ? card : undefined,
  };
};
