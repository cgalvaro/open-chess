// Rating maths (Glicko-2) and rating history helpers. See docs/STORAGE.md.
import { COLLECTIONS, defineCollection } from "@/lib/storage/collections";
import type { RatingEvent } from "./history";

export * from "./glicko2";
export * from "./history";
export * from "./replay";

/** Typed handle on the "ratingEvents" collection. */
export const ratingEvents = defineCollection<RatingEvent>(
  COLLECTIONS.ratingEvents
);
