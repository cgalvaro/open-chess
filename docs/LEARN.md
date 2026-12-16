# Learn

Pre-written lessons played on the board. Content and its format live in `public/lessons` and `docs/LESSON_SCHEMA.md`; this page covers the feature built on them.

## Routes

- `/learn` the library: the one recommended next step, due reviews (or the ones coming up), then every course grouped by the catalogue's groups.
- `/learn?course=<id>` one course: its lessons in order with status, the course's opening puzzles when it has opening tags.
- `/learn/lesson?id=<lessonId>` the lesson player.
- `/learn/lesson?review=1` a review session over every due line, one lesson at a time. Add `&id=<lessonId>` to review one lesson.

The catalogue is read at run time; no course id is hardcoded.

## The lesson player

- Board on the left, lesson on the right; on phones the board comes first and the feedback on the last move sits right under it.
- Each learner step shows the idea text, the step's arrows and square marks, and "Your move as White/Black".
- The expected move is confirmed and the line goes on. An alternative is praised with its note, and the lesson's move is still asked for. A known mistake shows why it is worse, plays the refutation on the board move by move, then returns to the position. Any other move gets "Not this one".
- Hint (H): the first press marks the piece, the second draws the move. Hints are not counted as errors.
- Opponent steps play by themselves with their note shown above the idea.
- Left and Right revisit the moves already played in the line (also by selecting a move in the list); Enter runs the panel's primary action.
- After the last line: the takeaways, then the recall quiz. In the quiz there is no text and no arrows; two misses on one move reveal it. Lines with any error get a spaced-review card.
- After the last lesson of an opening course whose opening has puzzles, the result offers `/puzzles?opening=<family key>` (the puzzles page filters by opening family, see `src/lib/puzzles/query.ts`).

Moves in prose go through `MoveProse`, which finds them with `splitMoveText` (`src/lib/lessons/textMoves.ts`) and draws them with `MoveText`.

## Storage

All through `src/lib/storage`:

- `lessonProgress`: completion records from `recordLessonCompletion` and `recordRecall`, plus one mutable record per lesson with id `position:<lessonId>` holding where a run stopped (`LessonPosition` in `src/lib/lessons/learnPlan.ts`). A position older than the lesson's last completion is ignored.
- `srsCards`: lesson line cards through `recordRecall`.
- `activity`: the shared day record, id `YYYY-MM-DD`; Learn adds `"lessons"` to its kinds (same merge as puzzles).

## For Home

From `@/sections/learn`:

- `useContinueLesson()` returns `{ item, loading }`; `item` has `kind` ("continue" or "next"), `course`, `lesson` (id, title, index, total), `step` (line, lines, ordinal, total) for an unfinished run, `href`, `label` and `first`.
- `useDueLessonReviews()` returns `{ count, lessons, href, loading }`.
- `useCompletedLessonCount()` returns `{ count, total, loading }`.
- Links: `learnHref`, `courseHref`, `lessonHref`, `reviewHref`.

## Tests

- `src/lib/lessons/catalogueWalk.test.ts` walks every catalogue lesson through the player (each mistake, alternative and an unknown move), the refutations, the recall quiz and the resume helper.
- `learnPlan.test.ts` and `textMoves.test.ts` cover the recommendation, resume and figurine parsing.
