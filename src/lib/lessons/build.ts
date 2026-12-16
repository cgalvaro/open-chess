// Expands compact course sources (SAN only) into full lesson files with FEN,
// side and UCI on every step. Used by scripts/lessons/build-lessons.ts and by
// the content test that checks the shipped JSON is up to date.
import { Chess } from "chess.js";
import {
  CATALOGUE_FORMAT,
  Catalogue,
  CatalogueCourse,
  CourseGroup,
  CourseLevel,
  LESSON_FORMAT,
  LESSON_SCHEMA_VERSION,
  Lesson,
  LessonArrow,
  LessonArrowKind,
  LessonLine,
  LessonSquare,
  LessonSquareKind,
  LessonStep,
  MoveRef,
  PracticalMove,
  STARTING_FEN,
  Side,
} from "./types";
import { lessonFilePath, toUci } from "./validate";

/**
 * Arrows as objects or as a shorthand string: "c4f7 d2d4:best" (kind after a
 * colon, default idea).
 */
export type ArrowsSource = LessonArrow[] | string;
/** Squares as objects or as a shorthand string: "f7:bad e5:key". */
export type SquaresSource = LessonSquare[] | string;

export interface StepSource {
  /** The move in SAN. */
  move: string;
  text: string;
  arrows?: ArrowsSource;
  squares?: SquaresSource;
  alternatives?: { move: string; note: string }[];
  /** refutation: SAN moves separated by spaces, starting with the reply. */
  mistakes?: {
    move: string;
    why: string;
    refutation: string;
    minLoss?: number;
  }[];
  practical?: PracticalMove;
  opponentMistake?: true | { minLoss?: number };
}

export interface LineSource {
  id: string;
  title: string;
  startFen?: string;
  /** SAN moves from the lesson's start that lead to this line's start. */
  startMoves?: string;
  minEndEval?: number;
  moves: StepSource[];
}

export interface LessonSource {
  /** The part after the course id: "<course-id>.<slug>". */
  slug: string;
  title: string;
  goal: string;
  side: Side;
  startFen?: string;
  /** SAN moves from the initial position that lead to the start (instead of startFen). */
  startMoves?: string;
  lines: LineSource[];
  takeaways: string[];
  /** Line ids for the recall quiz. Default: every line. */
  recall?: string[];
  openingTags?: string[];
}

export interface CourseSource {
  id: string;
  title: string;
  summary: string;
  group: CourseGroup;
  level: CourseLevel;
  order: number;
  openingTags?: string[];
  lessons: LessonSource[];
}

export class LessonBuildError extends Error {}

export const parseArrows = (
  src: ArrowsSource | undefined
): LessonArrow[] | undefined => {
  if (src === undefined) return undefined;
  if (Array.isArray(src)) return src;
  return src
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => {
      const [squares, kind] = token.split(":");
      if (!/^[a-h][1-8][a-h][1-8]$/.test(squares)) {
        throw new LessonBuildError(`Bad arrow "${token}"`);
      }
      const arrow: LessonArrow = {
        from: squares.slice(0, 2),
        to: squares.slice(2, 4),
      };
      if (kind) arrow.kind = kind as LessonArrowKind;
      return arrow;
    });
};

export const parseSquares = (
  src: SquaresSource | undefined
): LessonSquare[] | undefined => {
  if (src === undefined) return undefined;
  if (Array.isArray(src)) return src;
  return src
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => {
      const [square, kind] = token.split(":");
      if (!/^[a-h][1-8]$/.test(square) || !kind) {
        throw new LessonBuildError(`Bad square mark "${token}"`);
      }
      return { square, kind: kind as LessonSquareKind };
    });
};

const play = (chess: Chess, san: string, where: string) => {
  try {
    return chess.move(san);
  } catch {
    throw new LessonBuildError(`${where}: ${san} is illegal in ${chess.fen()}`);
  }
};

const refOf = (fen: string, san: string, where: string): MoveRef => {
  const m = play(new Chess(fen), san, where);
  return { san: m.san, uci: toUci(m) };
};

/** FEN after playing space-separated SAN moves from `fen`. */
export const fenAfterMoves = (
  fen: string,
  moves: string,
  where: string
): string => {
  const chess = new Chess(fen);
  for (const san of moves.split(/\s+/).filter(Boolean)) play(chess, san, where);
  return chess.fen();
};

const buildLine = (
  lessonId: string,
  src: LineSource,
  startFen: string
): LessonLine => {
  const lineStart = src.startMoves
    ? fenAfterMoves(
        startFen,
        src.startMoves,
        `${lessonId}/${src.id} startMoves`
      )
    : src.startFen;
  const chess = new Chess(lineStart ?? startFen);
  const steps: LessonStep[] = src.moves.map((s, i) => {
    const where = `${lessonId}/${src.id} move ${i + 1}`;
    const fen = chess.fen();
    const side: Side = chess.turn() === "w" ? "white" : "black";
    const step: LessonStep = { fen, side, san: "", uci: "", text: s.text };
    const arrows = parseArrows(s.arrows);
    if (arrows) step.arrows = arrows;
    const squares = parseSquares(s.squares);
    if (squares) step.squares = squares;
    if (s.alternatives) {
      step.alternatives = s.alternatives.map((a) => ({
        ...refOf(fen, a.move, `${where} alternative`),
        note: a.note,
      }));
    }
    if (s.mistakes) {
      step.mistakes = s.mistakes.map((m) => {
        const r = new Chess(fen);
        const wrong = play(r, m.move, `${where} mistake`);
        const refutation = m.refutation
          .split(/\s+/)
          .filter(Boolean)
          .map((san) => {
            const mv = play(r, san, `${where} refutation of ${m.move}`);
            return { san: mv.san, uci: toUci(mv) };
          });
        return {
          san: wrong.san,
          uci: toUci(wrong),
          why: m.why,
          refutation,
          ...(m.minLoss !== undefined ? { minLoss: m.minLoss } : {}),
        };
      });
    }
    if (s.practical) step.practical = s.practical;
    if (s.opponentMistake) {
      step.opponentMistake =
        s.opponentMistake === true ? {} : s.opponentMistake;
    }
    const m = play(chess, s.move, where);
    step.san = m.san;
    step.uci = toUci(m);
    // Keep a stable key order in the JSON.
    const { fen: f, side: sd, san, uci, text, ...rest } = step;
    return { fen: f, side: sd, san, uci, text, ...rest };
  });
  return {
    id: src.id,
    title: src.title,
    ...(lineStart ? { startFen: lineStart } : {}),
    steps,
    ...(src.minEndEval !== undefined ? { minEndEval: src.minEndEval } : {}),
  };
};

export const buildLesson = (courseId: string, src: LessonSource): Lesson => {
  const id = `${courseId}.${src.slug}`;
  const startFen = src.startMoves
    ? fenAfterMoves(STARTING_FEN, src.startMoves, `${id} startMoves`)
    : (src.startFen ?? STARTING_FEN);
  const lesson: Lesson = {
    format: LESSON_FORMAT,
    schemaVersion: LESSON_SCHEMA_VERSION,
    id,
    courseId,
    title: src.title,
    goal: src.goal,
    side: src.side,
    startFen,
    lines: src.lines.map((l) => buildLine(id, l, startFen)),
    takeaways: src.takeaways,
    recall: src.recall ?? src.lines.map((l) => l.id),
  };
  if (src.openingTags) lesson.openingTags = src.openingTags;
  return lesson;
};

export const buildCourse = (
  src: CourseSource
): { course: CatalogueCourse; lessons: Lesson[] } => {
  const lessons = src.lessons.map((l) => buildLesson(src.id, l));
  const course: CatalogueCourse = {
    id: src.id,
    title: src.title,
    summary: src.summary,
    group: src.group,
    level: src.level,
    order: src.order,
    ...(src.openingTags ? { openingTags: src.openingTags } : {}),
    lessons: lessons.map((l) => ({
      id: l.id,
      title: l.title,
      file: lessonFilePath(l.id),
    })),
  };
  return { course, lessons };
};

export const buildCatalogue = (
  sources: CourseSource[]
): { catalogue: Catalogue; lessons: Lesson[] } => {
  const built = sources.map(buildCourse);
  return {
    catalogue: {
      format: CATALOGUE_FORMAT,
      schemaVersion: LESSON_SCHEMA_VERSION,
      courses: built.map((b) => b.course),
    },
    lessons: built.flatMap((b) => b.lessons),
  };
};

/** Serialises a lesson or catalogue the way the build script writes it. */
export const toJson = (value: unknown): string =>
  `${JSON.stringify(value, null, 2)}\n`;
