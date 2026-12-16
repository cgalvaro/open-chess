// Lesson file format, schema version 1. See docs/LESSON_SCHEMA.md.

export const LESSON_SCHEMA_VERSION = 1;
export const LESSON_FORMAT = "chess.daro-lesson";
export const CATALOGUE_FORMAT = "chess.daro-lesson-catalogue";

export type Side = "white" | "black";

/** Catalogue groups, shown in this order. */
export const COURSE_GROUPS = [
  "openings",
  "principles",
  "tactics",
  "middlegame",
  "endgames",
] as const;
export type CourseGroup = (typeof COURSE_GROUPS)[number];

export const COURSE_GROUP_TITLES: Record<CourseGroup, string> = {
  openings: "Openings",
  principles: "Principles",
  tactics: "Tactics",
  middlegame: "Middlegame",
  endgames: "Endgames",
};

export const COURSE_LEVELS = ["beginner", "intermediate", "advanced"] as const;
export type CourseLevel = (typeof COURSE_LEVELS)[number];

/** Same kinds as the Board's arrows. */
export const ARROW_KINDS = ["best", "idea", "alternative", "bad"] as const;
export type LessonArrowKind = (typeof ARROW_KINDS)[number];

/**
 * Square marks. "key" draws the key-square ring; "good", "bad" and "hint"
 * tint the square.
 */
export const SQUARE_MARK_KINDS = ["key", "good", "bad", "hint"] as const;
export type LessonSquareKind = (typeof SQUARE_MARK_KINDS)[number];

export interface LessonArrow {
  from: string;
  to: string;
  /** Default "idea". */
  kind?: LessonArrowKind;
}

export interface LessonSquare {
  square: string;
  kind: LessonSquareKind;
}

/** One move in both notations. */
export interface MoveRef {
  san: string;
  uci: string;
}

/** A move that is also fine at this step. */
export interface LessonAlternative extends MoveRef {
  /** One line: why it is also fine. */
  note: string;
}

/** A tempting wrong move at a learner step, with its punishment. */
export interface LessonMistake extends MoveRef {
  /** Why it is worse, one or two sentences. */
  why: string;
  /** The punishment, starting with the reply to the mistake. */
  refutation: MoveRef[];
  /**
   * Minimum loss in centipawns against the expected move that the verifier
   * demands. Default 80.
   */
  minLoss?: number;
}

/** Engine tolerance for a deliberately practical move. */
export interface PracticalMove {
  /** Allowed loss in centipawns against the engine's best move. */
  margin: number;
  /** Why the move is taught anyway. */
  reason: string;
}

export interface LessonStep extends MoveRef {
  /** Position before the move. */
  fen: string;
  /** Side to move in `fen`. */
  side: Side;
  /**
   * Learner steps: the idea, why this move (one to three short sentences).
   * Opponent steps: a short note shown while the move plays.
   */
  text: string;
  arrows?: LessonArrow[];
  squares?: LessonSquare[];
  /** Learner steps only: moves that are also fine. */
  alternatives?: LessonAlternative[];
  /** Learner steps only: common mistakes and how they are punished. */
  mistakes?: LessonMistake[];
  /** Learner steps only: wider engine margin for a practical move. */
  practical?: PracticalMove;
  /**
   * Opponent steps only: this move is a deliberate error that the learner
   * then punishes. The verifier checks that it really loses.
   */
  opponentMistake?: { minLoss?: number };
}

export interface LessonLine {
  /** Unique inside the lesson, kebab-case. */
  id: string;
  title: string;
  /** Defaults to the lesson's startFen. */
  startFen?: string;
  steps: LessonStep[];
  /**
   * Optional check on the final position: the learner's evaluation in
   * centipawns must be at least this. Used by "punish" lines.
   */
  minEndEval?: number;
}

export interface Lesson {
  format: typeof LESSON_FORMAT;
  schemaVersion: number;
  /** "<course-id>.<slug>", see the naming scheme. */
  id: string;
  courseId: string;
  title: string;
  /** One paragraph: what the learner will be able to do. */
  goal: string;
  /** The side the learner plays. */
  side: Side;
  startFen: string;
  lines: LessonLine[];
  /** Three bullets at most. */
  takeaways: string[];
  /** Line ids replayed from memory in the recall quiz. */
  recall: string[];
  /** Lichess opening tags, e.g. "Italian_Game". */
  openingTags?: string[];
}

export interface CatalogueLessonEntry {
  id: string;
  title: string;
  /** Path under public/lessons, e.g. "italian-game/pianissimo.json". */
  file: string;
}

export interface CatalogueCourse {
  id: string;
  title: string;
  summary: string;
  group: CourseGroup;
  level: CourseLevel;
  /** Sort order inside the group, ascending. */
  order: number;
  /** Lichess opening tags, used to attach matching puzzles. */
  openingTags?: string[];
  /** Lessons in teaching order. */
  lessons: CatalogueLessonEntry[];
}

export interface Catalogue {
  format: typeof CATALOGUE_FORMAT;
  schemaVersion: number;
  courses: CatalogueCourse[];
}

export const STARTING_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

/** Text limits from the authoring guide. */
export const TEXT_LIMITS = {
  idea: 220,
  opponentNote: 160,
  mistake: 200,
  alternativeNote: 140,
  goal: 400,
  takeaway: 140,
  title: 60,
  summary: 200,
  takeaways: 3,
} as const;

/** Engine defaults used by the verifier. */
export const ENGINE_DEFAULTS = {
  depth: 18,
  /** Allowed loss of an expected or alternative move, in centipawns. */
  margin: 60,
  /** Minimum loss of a "mistake", in centipawns. */
  mistakeMinLoss: 80,
} as const;
