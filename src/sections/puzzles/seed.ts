// Seeds the puzzle rating from the chess.com tactics rating, once, while the
// owner has fewer than PUZZLE_SEED_MAX_ATTEMPTS rated puzzles. One record with
// a fixed id, so two devices never stack seeds, and it syncs like any rating
// event. A rating that already has many puzzles is never touched.

import { ratingEvents } from "@/lib/rating";
import {
  buildPuzzleSeedEvent,
  needsPuzzleSeed,
  PUZZLE_SEED_EVENT_ID,
  seedFromTactics,
} from "@/lib/puzzles";
import { nowIso } from "@/lib/storage/ids";

/** Writes the seed when it applies. Returns the seeded rating, if any. */
export const seedPuzzleRating = async (
  tactics: { highest?: number; lowest?: number } | undefined,
  username: string
): Promise<number | undefined> => {
  if (!tactics) return undefined;
  const rating = seedFromTactics(tactics);
  if (rating === undefined) return undefined;
  if (!needsPuzzleSeed(await ratingEvents.list())) return undefined;
  await ratingEvents.put(
    PUZZLE_SEED_EVENT_ID,
    buildPuzzleSeedEvent(rating, nowIso(), username)
  );
  return rating;
};
