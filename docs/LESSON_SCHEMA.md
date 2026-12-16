# Lesson format and authoring guide

Learn mode ships pre-written lessons as static JSON in `public/lessons`. There is no live coach: every line and every claimed mistake is checked against Stockfish before it ships. This document defines the format (schema version 1), the library in `src/lib/lessons`, the verifier, and the rules for writing lessons.

## Files and versioning

- `public/lessons/catalogue.json`: every course, grouped, with its ordered lesson list.
- `public/lessons/<course-id>/<slug>.json`: one lesson. The lesson id is `<course-id>.<slug>`.
- `scripts/lessons/courses/<course-id>.ts`: the source of a course. Authors write SAN moves and text here; `scripts/lessons/build-lessons.ts` fills in FEN, side and UCI and writes the JSON. Never edit the JSON by hand.
- `scripts/lessons/report.md`: the last verifier report, with the engine numbers for every checked move.

Every file carries `format` and `schemaVersion` (now `1`). A change that old readers cannot handle raises the version; the loader refuses files with another version, so update `LESSON_SCHEMA_VERSION` in `src/lib/lessons/types.ts`, the validator and this document together.

## Catalogue

```json
{
  "format": "chess.daro-lesson-catalogue",
  "schemaVersion": 1,
  "courses": [
    {
      "id": "italian-game",
      "title": "Italian Game",
      "summary": "A classic opening for White after 1.e4 e5: the bishop on c4 aims at f7.",
      "group": "openings",
      "level": "beginner",
      "order": 1,
      "openingTags": ["Italian_Game"],
      "lessons": [
        { "id": "italian-game.pianissimo", "title": "The quiet Italian: c3 and d3", "file": "italian-game/pianissimo.json" }
      ]
    }
  ]
}
```

- `group`: one of `openings`, `principles`, `tactics`, `middlegame`, `endgames`. The UI shows the groups in this order (`groupCourses()`), empty ones included.
- `level`: `beginner`, `intermediate` or `advanced`.
- `order`: sort key inside the group, ascending.
- `openingTags` (optional): Lichess opening tags, exactly as they appear in the `OpeningTags` column of the Lichess puzzle database (for example `Italian_Game`, `Italian_Game_Two_Knights_Defense`). `coursesForOpeningTags()` matches puzzles to courses. Lessons may carry their own, narrower tags.
- `lessons`: teaching order. `file` is always `<course-id>/<slug>.json`.

## Lesson

A lesson has an id, a title, a one-paragraph goal, the side the learner plays, a start position, one or more lines, up to three takeaways, and the list of lines for the recall quiz.

- `side`: `white` or `black`, the learner's colour. Steps of the other colour are opponent steps, played automatically.
- `startFen`: the lesson's start. A line may start elsewhere with its own `startFen`.
- `lines`: each has an `id` (kebab-case, unique in the lesson), a `title`, `steps`, and optionally `startFen` and `minEndEval`.
- `minEndEval` (optional): the verifier demands that the final position is at least this good for the learner, in centipawns. Use it on "punish" lines so the claimed advantage is checked.
- `takeaways`: one to three short bullets.
- `recall`: line ids replayed from memory in the recall quiz. The build script defaults it to every line.
- `openingTags` (optional): as in the catalogue.

### Step

Every move is a step, the learner's and the opponent's.

- `fen`: the position before the move. `side`: who moves in it.
- `san` and `uci`: the move (`e2e4`, castling as `e1g1`, promotion as `e7e8q`).
- `text`: on learner steps, the idea: why this move, one to three short sentences. On opponent steps, a short note shown while the move plays.
- `arrows` (optional): `{ from, to, kind }` with `kind` one of the Board's arrow kinds `best`, `idea` (default), `alternative`, `bad`.
- `squares` (optional): `{ square, kind }` with `kind` one of `key` (the Board's key-square ring), `good`, `bad`, `hint` (the Board's square tints of the same names).
- `alternatives` (learner steps): moves that are also fine, each with a one-line `note`. The player praises them and asks for the lesson's move.
- `mistakes` (learner steps): a tempting wrong move with `why` (one or two sentences) and `refutation`, the punishing line as moves starting with the reply. Optional `minLoss` overrides the verifier's 80 centipawn minimum.
- `practical` (learner steps, optional): `{ margin, reason }` widens the engine margin for a move taught on purpose although it is not the engine's choice. The reason is written for the next author, not shown to the learner.
- `opponentMistake` (opponent steps, optional): `{}` or `{ minLoss }`. Marks a deliberate error that the learner then punishes; the verifier checks that it really loses.

### Complete example

```json
{
  "format": "chess.daro-lesson",
  "schemaVersion": 1,
  "id": "opening-principles.example",
  "courseId": "opening-principles",
  "title": "Take the centre",
  "goal": "Learn why the first moves go to the middle of the board.",
  "side": "white",
  "startFen": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
  "lines": [
    {
      "id": "main",
      "title": "Pawns in the middle",
      "steps": [
        {
          "fen": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
          "side": "white",
          "san": "e4",
          "uci": "e2e4",
          "text": "Put a pawn in the centre. From e4 it controls d5 and f5, and it opens lines for your queen and your bishop on f1.",
          "arrows": [{ "from": "e4", "to": "d5" }, { "from": "e4", "to": "f5" }],
          "squares": [{ "square": "d5", "kind": "key" }, { "square": "f5", "kind": "key" }],
          "alternatives": [{ "san": "d4", "uci": "d2d4", "note": "The other centre pawn is just as good." }],
          "mistakes": [
            {
              "san": "g4",
              "uci": "g2g4",
              "why": "This pawn does nothing for the centre and opens the squares around your own king.",
              "refutation": [
                { "san": "d5", "uci": "d7d5" },
                { "san": "h3", "uci": "h2h3" },
                { "san": "e5", "uci": "e7e5" }
              ]
            }
          ]
        },
        {
          "fen": "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
          "side": "black",
          "san": "e5",
          "uci": "e7e5",
          "text": "Black also puts a pawn in the centre."
        },
        {
          "fen": "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
          "side": "white",
          "san": "Nf3",
          "uci": "g1f3",
          "text": "Develop a knight toward the centre. From f3 it attacks e5.",
          "arrows": [{ "from": "f3", "to": "e5", "kind": "best" }]
        }
      ]
    }
  ],
  "takeaways": ["Start with a centre pawn: e4 or d4.", "Develop knights toward the centre."],
  "recall": ["main"]
}
```

The same lesson as a source in `scripts/lessons/courses/<course-id>.ts`:

```ts
{
  slug: "example",
  title: "Take the centre",
  goal: "Learn why the first moves go to the middle of the board.",
  side: "white",
  lines: [
    {
      id: "main",
      title: "Pawns in the middle",
      moves: [
        {
          move: "e4",
          text: "Put a pawn in the centre. From e4 it controls d5 and f5, and it opens lines for your queen and your bishop on f1.",
          arrows: "e4d5 e4f5",
          squares: "d5:key f5:key",
          alternatives: [{ move: "d4", note: "The other centre pawn is just as good." }],
          mistakes: [
            {
              move: "g4",
              why: "This pawn does nothing for the centre and opens the squares around your own king.",
              refutation: "d5 h3 e5",
            },
          ],
        },
        { move: "e5", text: "Black also puts a pawn in the centre." },
        { move: "Nf3", text: "Develop a knight toward the centre. From f3 it attacks e5.", arrows: "f3e5:best" },
      ],
    },
  ],
  takeaways: ["Start with a centre pawn: e4 or d4.", "Develop knights toward the centre."],
}
```

Source shorthands: arrows as `"from-to[:kind]"` separated by spaces, squares as `"square:kind"`, refutations as space-separated SAN. `startMoves` (on a lesson or a line) replaces `startFen` with SAN moves from the initial position (or from the lesson start, for a line). `opponentMistake: true` is the same as `{}`.

## Library

Import from `@/lib/lessons`. Everything except the loaders and hooks is pure and tested.

- Types: `Lesson`, `LessonLine`, `LessonStep`, `LessonMistake`, `LessonAlternative`, `Catalogue`, `CatalogueCourse`, `CourseGroup`, `Side`.
- Validation: `validateLesson(raw)`, `validateCatalogue(raw)` (shape and text rules), `checkLessonMoves(lesson)` (chess.js replay).
- Catalogue: `groupCourses`, `findCourse`, `findLessonEntry`, `nextLessonEntry`, `coursesForOpeningTags`.
- Loaders: `loadCatalogue()`, `loadLesson(id)`. They fetch through `assetPath`, validate, and cache. Errors are `LessonLoadError` with a short message for the UI and `details` for debugging.
- Player: `startLesson(lesson, lineIndex?)`, `currentStep`, `currentFen`, `checkMove(step, move)`, `submitMove(lesson, state, move)`, `playOpponent`, `autoPlayOpponent`, `revealMove`, `nextLine`, `restartLine`, `isFinished`, `totalErrors`, `lessonProgressRatio`. The state's `status` is `learner`, `opponent`, `lineDone` or `finished`. A move verdict is `expected`, `alternative`, `mistake` (with the explanation and refutation), `wrong` or `illegal`. Mistakes and wrong moves count one error and stay on the step; alternatives do not count.
- Recall quiz: `startRecall(lesson, lineIds?)`, `recallMove` (two wrong tries reveal the move), `recallOpponent`, `recallAutoPlay`, `recallNextLine`, `passedLines`, `failedLines`.
- Spaced repetition: `scheduleLine(card, { lessonId, lineId, errors }, now)`, `dueLessonCards(records, now)`, `groupDueByLesson`, `lessonCardId`. A Leitner schedule: a failed line gets a card in box 1 (due tomorrow); each clean review moves it up one box (1, 3, 7, 14, 30, 60 days); a failure sends it back to box 1. Due dates fall on local midnight.
- Progress: `recordLessonCompletion(lesson, playerState)`, `recordRecall(lesson, recallState)`, `summariseLesson`, `summariseCourse`.
- Hooks: `useCatalogue()`, `useLesson(id)`, `useLessonProgress(id)`, `useCourseProgress(course)`, `useDueReviews(now?)`.

### Storage

- `lessonProgress`: immutable completion records, added with `add()`: `{ v: 1, kind: "lesson" | "recall", lessonId, courseId, at, errors, lines: [{ lineId, errors }] }`. A lesson counts as completed once one `lesson` record exists on any device.
- `srsCards`: one card per failed line, id `lessonLine:<lesson-id>:<line-id>`, latest wins: `{ v: 1, kind: "lessonLine", lessonId, lineId, box, due, lapses, reviews, lastReviewedAt }`. Other features may store other card kinds in the same collection; `dueLessonCards` ignores them.

## Verifier

```sh
STOCKFISH_PATH=/path/to/stockfish npm run verify:lessons
STOCKFISH_PATH=/path/to/stockfish npm run verify:lessons -- italian-game.fried-liver --depth 22
```

It never edits lesson files. For every lesson it checks:

1. The schema and text rules (the same validator the app uses).
2. With chess.js: every FEN legal and equal to the position after the previous step, the side to move, SAN spelled as chess.js writes it, UCI matching SAN, alternatives and mistakes legal and distinct, refutations legal.
3. With Stockfish at depth 18 (MultiPV 3, `searchmoves` for moves outside the top three):
   - each learner move is within 60 centipawns of the best move, or within the step's `practical.margin`;
   - each alternative is within the same margin;
   - each mistake is at least 80 centipawns (or its `minLoss`) worse than the expected move, and is not the engine's first choice;
   - after the mistake and its refutation, the learner is still worse: no better than the mistake's score plus 60, and at least half of `minLoss` below the expected move;
   - each `opponentMistake` loses at least 80 centipawns (or its `minLoss`);
   - `minEndEval`, if present.
4. The catalogue: valid, every listed file exists with matching id and course, no unlisted lesson files.

Warnings do not fail the run but must be read: an opponent move that loses more than 100 centipawns without `opponentMistake`, a practical margin that is not needed, a refutation that relies on a further learner blunder (say so in the `why` text), or a move below the margin while both it and the best move are winning (400 centipawns or more).

Options: `--depth`, `--threads` (default 2), `--hash`, `--margin`, `--mistake-min`, `--report <file>` (default `scripts/lessons/report.md`), `--cache <file>`, `--no-cache`. Results are cached in `node_modules/.cache/chess-daro/lesson-engine-cache.json`, keyed by position, depth and options. The process exits 1 on any failure and 2 on a setup error.

`src/lib/lessons/content.test.ts` runs the structural checks (1, 2 and 4) inside `npm test` without the engine, and fails when a JSON file differs from what its source builds.

Authoring helper, which prints the engine's view of every move of a line and of candidate moves at the end:

```sh
STOCKFISH_PATH=... npx tsx scripts/lessons/explore.ts "e4 e5 Nf3 Nc6 Bc4 Nd4" --try "Nxe5,Nxd4,O-O"
```

## Authoring guide

The reader is an improving beginner, about 800 rapid. Write for that player.

### Tone

- Short sentences. One idea per step. Concrete squares and pieces: "the knight on c6 defends e5", not "the pawn is overprotected".
- Explain every term the first time a lesson uses it, in five words or fewer: "a fork: one piece attacks two", "it pins the knight: if it moves, the queen is lost". Avoid theory names unless the lesson is about them.
- Say what to do and why, never only what is wrong. Praise the learner's side calmly; no exclamation marks except for checkmate, a sacrifice or a trap.
- English, plain, no em or en dashes (the validator rejects them), no emoji.
- Be honest about the engine's view: if the line ends equal, do not claim an advantage; if a punishment needs a further mistake, say so.

### Length limits

- Idea text (learner step): 220 characters, one to three sentences.
- Opponent note: 160 characters, usually one sentence.
- Mistake `why`: 200 characters, one or two sentences.
- Alternative note: 140 characters, one line.
- Goal: 400 characters, one paragraph. Takeaways: three at most, 140 characters each. Titles: 60 characters.
- Lines: usually 6 to 10 moves for each side, stopping where a clear plan can be stated in the last step.

### Mistakes worth showing

- Moves a beginner really plays: grabbing a defended pawn, an early lone knight or queen attack, Bxf7+ for one pawn, moving the king by hand, ignoring a mate threat.
- Each must lose clearly (80 centipawns or more) and have a short, forcing refutation of one to five moves that a beginner can follow. If the engine's punishment is long or quiet, pick another mistake.
- Do not call a move a mistake because it looks ugly: check it with `explore.ts` first. Several famous "traps" are fine for the side that falls in according to Stockfish (for example 8.hxg4 against ...h5 in the quiet Italian), and they are left out.
- Prefer one or two good mistakes per lesson step at the critical moments over many weak ones.

### Ids and files

- Course id: kebab-case, `italian-game`. Lesson id: `<course-id>.<slug>`, slug kebab-case, `italian-game.fried-liver`. Line id: kebab-case, unique in the lesson, `main`, `punish`, `grab`.
- Files: `scripts/lessons/courses/<course-id>.ts` (source), `public/lessons/<course-id>/<slug>.json` (generated). Register a new course in `scripts/lessons/courses/index.ts`.
- Never rename a published lesson or line id: progress records and review cards refer to them. Retire a lesson by removing it from the catalogue instead.

### Workflow

1. Explore the line with `scripts/lessons/explore.ts`: check that each learner move is within 60 centipawns of the best, and find the losses of candidate mistakes and their refutations.
2. Write the course source.
3. `npx tsx scripts/lessons/build-lessons.ts` to generate the JSON.
4. `STOCKFISH_PATH=... npm run verify:lessons` and fix every failure by rewriting or removing the text, never by widening a margin without a written `practical.reason`.
5. Read the warnings in the report and fix or justify them.
6. `npx vitest run src/lib/lessons` to run the structural checks.

### Checklist

- [ ] Ids follow the naming scheme and the course is registered in `scripts/lessons/courses/index.ts`.
- [ ] The goal is one paragraph and says what the learner will be able to do.
- [ ] Every learner step has an idea text of at most 220 characters, one idea, concrete squares.
- [ ] Every term is explained the first time it appears.
- [ ] Arrows and squares illustrate the idea of the step, not every possible move.
- [ ] Each mistake is a move a beginner plays, with a `why` of at most 200 characters and a short refutation.
- [ ] Punish lines have `opponentMistake` on the opponent's error and a `minEndEval`.
- [ ] Lines are 6 to 10 moves for each side and end with a plan.
- [ ] Three takeaways at most; the recall list holds the lines worth replaying.
- [ ] The JSON was regenerated with `build-lessons.ts`; `npx vitest run src/lib/lessons` passes.
- [ ] `npm run verify:lessons` passes with STOCKFISH_PATH set, and every warning in `scripts/lessons/report.md` is fixed or explained in the text.
