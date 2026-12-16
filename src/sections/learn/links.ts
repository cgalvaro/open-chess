// Links of the Learn feature. Static export: ids travel as query parameters.
import { OPENING_FAMILIES, puzzleHref } from "@/lib/puzzles";

export const learnHref = (): string => "/learn";

export const courseHref = (courseId: string): string =>
  `/learn?course=${encodeURIComponent(courseId)}`;

export const lessonHref = (lessonId: string): string =>
  `/learn/lesson?id=${encodeURIComponent(lessonId)}`;

/** A review session over every due line, or over one lesson's due lines. */
export const reviewHref = (lessonId?: string): string =>
  lessonId
    ? `/learn/lesson?review=1&id=${encodeURIComponent(lessonId)}`
    : "/learn/lesson?review=1";

/**
 * The puzzles page filters by opening family key (see src/lib/puzzles/query.ts).
 * Returns the family that holds any of the course's Lichess opening tags.
 */
export const openingFamilyFor = (tags: string[] | undefined) =>
  tags?.length
    ? OPENING_FAMILIES.find((f) => f.tags.some((t) => tags.includes(t)))
    : undefined;

export const openingPuzzlesHref = (familyKey: string): string =>
  puzzleHref({ opening: familyKey });
