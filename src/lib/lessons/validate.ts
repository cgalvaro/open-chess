// Runtime validation of lesson and catalogue files. Pure, no engine.
// validateLesson / validateCatalogue check the shape and the text rules;
// checkLessonMoves replays every line with chess.js.
import { Chess } from "chess.js";
import {
  ARROW_KINDS,
  CATALOGUE_FORMAT,
  COURSE_GROUPS,
  COURSE_LEVELS,
  Catalogue,
  LESSON_FORMAT,
  LESSON_SCHEMA_VERSION,
  Lesson,
  LessonStep,
  MoveRef,
  SQUARE_MARK_KINDS,
  Side,
  TEXT_LIMITS,
} from "./types";

export type ValidationResult<T> =
  | { ok: true; value: T; errors: [] }
  | { ok: false; value?: undefined; errors: string[] };

export const COURSE_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const LESSON_ID_RE =
  /^[a-z0-9]+(?:-[a-z0-9]+)*\.[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const LINE_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SQUARE_RE = /^[a-h][1-8]$/;
const UCI_RE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
const OPENING_TAG_RE = /^[A-Za-z0-9_-]+$/;
const FORBIDDEN_CHARS = /[—–]/; // em and en dash

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj =>
  typeof v === "object" && v !== null && !Array.isArray(v);

class Checker {
  errors: string[] = [];

  fail(path: string, msg: string) {
    this.errors.push(`${path}: ${msg}`);
  }

  text(
    o: Obj,
    key: string,
    path: string,
    max: number,
    optional = false
  ): string | undefined {
    const v = o[key];
    if (v === undefined && optional) return undefined;
    if (typeof v !== "string" || v.trim() === "") {
      this.fail(`${path}.${key}`, "must be a non-empty string");
      return undefined;
    }
    if (v.length > max) {
      this.fail(`${path}.${key}`, `is ${v.length} characters, limit ${max}`);
    }
    if (FORBIDDEN_CHARS.test(v)) {
      this.fail(`${path}.${key}`, "contains an em or en dash");
    }
    if (v !== v.trim())
      this.fail(`${path}.${key}`, "has leading or trailing space");
    return v;
  }

  oneOf<T extends string>(
    o: Obj,
    key: string,
    path: string,
    values: readonly T[],
    optional = false
  ): T | undefined {
    const v = o[key];
    if (v === undefined && optional) return undefined;
    if (typeof v !== "string" || !values.includes(v as T)) {
      this.fail(`${path}.${key}`, `must be one of ${values.join(", ")}`);
      return undefined;
    }
    return v as T;
  }

  matches(o: Obj, key: string, path: string, re: RegExp): string | undefined {
    const v = o[key];
    if (typeof v !== "string" || !re.test(v)) {
      this.fail(`${path}.${key}`, `must match ${re}`);
      return undefined;
    }
    return v;
  }

  array(
    o: Obj,
    key: string,
    path: string,
    optional = false
  ): unknown[] | undefined {
    const v = o[key];
    if (v === undefined && optional) return undefined;
    if (!Array.isArray(v)) {
      this.fail(`${path}.${key}`, "must be an array");
      return undefined;
    }
    return v;
  }

  positiveNumber(o: Obj, key: string, path: string): void {
    const v = o[key];
    if (v === undefined) return;
    if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) {
      this.fail(`${path}.${key}`, "must be a positive number");
    }
  }

  moveRef(o: Obj, path: string) {
    if (typeof o.san !== "string" || o.san === "") {
      this.fail(`${path}.san`, "must be a non-empty string");
    }
    this.matches(o, "uci", path, UCI_RE);
  }

  noExtraKeys(o: Obj, path: string, allowed: string[]) {
    for (const k of Object.keys(o)) {
      if (!allowed.includes(k)) this.fail(`${path}.${k}`, "unknown field");
    }
  }
}

const STEP_KEYS = [
  "fen",
  "side",
  "san",
  "uci",
  "text",
  "arrows",
  "squares",
  "alternatives",
  "mistakes",
  "practical",
  "opponentMistake",
];

const checkStep = (c: Checker, step: unknown, path: string, learner: Side) => {
  if (!isObj(step)) {
    c.fail(path, "must be an object");
    return;
  }
  c.noExtraKeys(step, path, STEP_KEYS);
  if (typeof step.fen !== "string")
    c.fail(`${path}.fen`, "must be a FEN string");
  const side = c.oneOf<Side>(step, "side", path, ["white", "black"]);
  c.moveRef(step, path);
  const isLearner = side === learner;
  c.text(
    step,
    "text",
    path,
    isLearner ? TEXT_LIMITS.idea : TEXT_LIMITS.opponentNote
  );

  const arrows = c.array(step, "arrows", path, true);
  arrows?.forEach((a, i) => {
    const p = `${path}.arrows[${i}]`;
    if (!isObj(a)) return c.fail(p, "must be an object");
    c.noExtraKeys(a, p, ["from", "to", "kind"]);
    c.matches(a, "from", p, SQUARE_RE);
    c.matches(a, "to", p, SQUARE_RE);
    c.oneOf(a, "kind", p, ARROW_KINDS, true);
  });
  const squares = c.array(step, "squares", path, true);
  squares?.forEach((s, i) => {
    const p = `${path}.squares[${i}]`;
    if (!isObj(s)) return c.fail(p, "must be an object");
    c.noExtraKeys(s, p, ["square", "kind"]);
    c.matches(s, "square", p, SQUARE_RE);
    c.oneOf(s, "kind", p, SQUARE_MARK_KINDS);
  });

  const alternatives = c.array(step, "alternatives", path, true);
  const mistakes = c.array(step, "mistakes", path, true);
  if (!isLearner) {
    if (alternatives?.length)
      c.fail(`${path}.alternatives`, "only on learner steps");
    if (mistakes?.length) c.fail(`${path}.mistakes`, "only on learner steps");
    if (step.practical !== undefined)
      c.fail(`${path}.practical`, "only on learner steps");
  } else if (step.opponentMistake !== undefined) {
    c.fail(`${path}.opponentMistake`, "only on opponent steps");
  }
  alternatives?.forEach((a, i) => {
    const p = `${path}.alternatives[${i}]`;
    if (!isObj(a)) return c.fail(p, "must be an object");
    c.noExtraKeys(a, p, ["san", "uci", "note"]);
    c.moveRef(a, p);
    c.text(a, "note", p, TEXT_LIMITS.alternativeNote);
  });
  mistakes?.forEach((m, i) => {
    const p = `${path}.mistakes[${i}]`;
    if (!isObj(m)) return c.fail(p, "must be an object");
    c.noExtraKeys(m, p, ["san", "uci", "why", "refutation", "minLoss"]);
    c.moveRef(m, p);
    c.text(m, "why", p, TEXT_LIMITS.mistake);
    c.positiveNumber(m, "minLoss", p);
    const ref = c.array(m, "refutation", p);
    if (ref && ref.length === 0)
      c.fail(`${p}.refutation`, "must have at least one move");
    ref?.forEach((r, j) => {
      if (!isObj(r))
        return c.fail(`${p}.refutation[${j}]`, "must be an object");
      c.moveRef(r, `${p}.refutation[${j}]`);
    });
  });
  if (step.practical !== undefined) {
    const p = `${path}.practical`;
    if (!isObj(step.practical)) {
      c.fail(p, "must be an object");
    } else {
      c.noExtraKeys(step.practical, p, ["margin", "reason"]);
      c.positiveNumber(step.practical, "margin", p);
      if (typeof step.practical.margin !== "number")
        c.fail(`${p}.margin`, "is required");
      c.text(step.practical, "reason", p, TEXT_LIMITS.idea);
    }
  }
  if (step.opponentMistake !== undefined) {
    const p = `${path}.opponentMistake`;
    if (!isObj(step.opponentMistake)) c.fail(p, "must be an object");
    else {
      c.noExtraKeys(step.opponentMistake, p, ["minLoss"]);
      c.positiveNumber(step.opponentMistake, "minLoss", p);
    }
  }
};

/** Checks the shape and text rules of a lesson file. */
export const validateLesson = (value: unknown): ValidationResult<Lesson> => {
  const c = new Checker();
  if (!isObj(value))
    return { ok: false, errors: ["lesson: must be an object"] };
  const path = typeof value.id === "string" ? value.id : "lesson";
  c.noExtraKeys(value, path, [
    "format",
    "schemaVersion",
    "id",
    "courseId",
    "title",
    "goal",
    "side",
    "startFen",
    "lines",
    "takeaways",
    "recall",
    "openingTags",
  ]);
  if (value.format !== LESSON_FORMAT)
    c.fail(`${path}.format`, `must be "${LESSON_FORMAT}"`);
  if (value.schemaVersion !== LESSON_SCHEMA_VERSION) {
    c.fail(`${path}.schemaVersion`, `must be ${LESSON_SCHEMA_VERSION}`);
  }
  const id = c.matches(value, "id", path, LESSON_ID_RE);
  const courseId = c.matches(value, "courseId", path, COURSE_ID_RE);
  if (id && courseId && !id.startsWith(`${courseId}.`)) {
    c.fail(`${path}.id`, "must start with the course id and a dot");
  }
  c.text(value, "title", path, TEXT_LIMITS.title);
  c.text(value, "goal", path, TEXT_LIMITS.goal);
  const side = c.oneOf<Side>(value, "side", path, ["white", "black"]);
  if (typeof value.startFen !== "string")
    c.fail(`${path}.startFen`, "must be a FEN string");

  const lineIds = new Set<string>();
  const lines = c.array(value, "lines", path);
  if (lines && lines.length === 0)
    c.fail(`${path}.lines`, "must have at least one line");
  lines?.forEach((line, i) => {
    const p = `${path}.lines[${i}]`;
    if (!isObj(line)) return c.fail(p, "must be an object");
    c.noExtraKeys(line, p, ["id", "title", "startFen", "steps", "minEndEval"]);
    const lineId = c.matches(line, "id", p, LINE_ID_RE);
    if (lineId) {
      if (lineIds.has(lineId))
        c.fail(`${p}.id`, `duplicate line id "${lineId}"`);
      lineIds.add(lineId);
    }
    c.text(line, "title", p, TEXT_LIMITS.title);
    if (line.startFen !== undefined && typeof line.startFen !== "string") {
      c.fail(`${p}.startFen`, "must be a FEN string");
    }
    if (line.minEndEval !== undefined && typeof line.minEndEval !== "number") {
      c.fail(`${p}.minEndEval`, "must be a number");
    }
    const steps = c.array(line, "steps", p);
    if (steps && steps.length === 0)
      c.fail(`${p}.steps`, "must have at least one step");
    if (side)
      steps?.forEach((s, j) => checkStep(c, s, `${p}.steps[${j}]`, side));
    if (side && steps && !steps.some((s) => isObj(s) && s.side === side)) {
      c.fail(`${p}.steps`, "has no learner step");
    }
  });

  const takeaways = c.array(value, "takeaways", path);
  if (takeaways) {
    if (takeaways.length === 0 || takeaways.length > TEXT_LIMITS.takeaways) {
      c.fail(
        `${path}.takeaways`,
        `must have 1 to ${TEXT_LIMITS.takeaways} items`
      );
    }
    takeaways.forEach((_, i) =>
      c.text(
        takeaways as unknown as Obj,
        String(i),
        `${path}.takeaways`,
        TEXT_LIMITS.takeaway
      )
    );
  }
  const recall = c.array(value, "recall", path);
  recall?.forEach((r, i) => {
    if (typeof r !== "string" || !lineIds.has(r)) {
      c.fail(`${path}.recall[${i}]`, "must name a line id of this lesson");
    }
  });
  if (recall && new Set(recall).size !== recall.length) {
    c.fail(`${path}.recall`, "has duplicates");
  }
  const tags = c.array(value, "openingTags", path, true);
  tags?.forEach((t, i) => {
    if (typeof t !== "string" || !OPENING_TAG_RE.test(t)) {
      c.fail(
        `${path}.openingTags[${i}]`,
        "must be a Lichess opening tag such as Italian_Game"
      );
    }
  });

  return c.errors.length
    ? { ok: false, errors: c.errors }
    : { ok: true, value: value as unknown as Lesson, errors: [] };
};

/** Checks the shape of the catalogue file. */
export const validateCatalogue = (
  value: unknown
): ValidationResult<Catalogue> => {
  const c = new Checker();
  if (!isObj(value))
    return { ok: false, errors: ["catalogue: must be an object"] };
  const path = "catalogue";
  c.noExtraKeys(value, path, ["format", "schemaVersion", "courses"]);
  if (value.format !== CATALOGUE_FORMAT)
    c.fail(`${path}.format`, `must be "${CATALOGUE_FORMAT}"`);
  if (value.schemaVersion !== LESSON_SCHEMA_VERSION) {
    c.fail(`${path}.schemaVersion`, `must be ${LESSON_SCHEMA_VERSION}`);
  }
  const courseIds = new Set<string>();
  const lessonIds = new Set<string>();
  const courses = c.array(value, "courses", path);
  courses?.forEach((course, i) => {
    const p = `${path}.courses[${i}]`;
    if (!isObj(course)) return c.fail(p, "must be an object");
    c.noExtraKeys(course, p, [
      "id",
      "title",
      "summary",
      "group",
      "level",
      "order",
      "openingTags",
      "lessons",
    ]);
    const id = c.matches(course, "id", p, COURSE_ID_RE);
    if (id) {
      if (courseIds.has(id)) c.fail(`${p}.id`, `duplicate course id "${id}"`);
      courseIds.add(id);
    }
    c.text(course, "title", p, TEXT_LIMITS.title);
    c.text(course, "summary", p, TEXT_LIMITS.summary);
    c.oneOf(course, "group", p, COURSE_GROUPS);
    c.oneOf(course, "level", p, COURSE_LEVELS);
    if (typeof course.order !== "number" || !Number.isFinite(course.order)) {
      c.fail(`${p}.order`, "must be a number");
    }
    const tags = c.array(course, "openingTags", p, true);
    tags?.forEach((t, j) => {
      if (typeof t !== "string" || !OPENING_TAG_RE.test(t)) {
        c.fail(
          `${p}.openingTags[${j}]`,
          "must be a Lichess opening tag such as Italian_Game"
        );
      }
    });
    const lessons = c.array(course, "lessons", p);
    if (lessons && lessons.length === 0)
      c.fail(`${p}.lessons`, "must have at least one lesson");
    lessons?.forEach((l, j) => {
      const lp = `${p}.lessons[${j}]`;
      if (!isObj(l)) return c.fail(lp, "must be an object");
      c.noExtraKeys(l, lp, ["id", "title", "file"]);
      const lid = c.matches(l, "id", lp, LESSON_ID_RE);
      if (lid) {
        if (lessonIds.has(lid))
          c.fail(`${lp}.id`, `duplicate lesson id "${lid}"`);
        lessonIds.add(lid);
        if (id && !lid.startsWith(`${id}.`))
          c.fail(`${lp}.id`, "must start with the course id");
        const expected = lessonFilePath(lid);
        if (l.file !== expected) c.fail(`${lp}.file`, `must be "${expected}"`);
      }
      c.text(l, "title", lp, TEXT_LIMITS.title);
    });
  });
  return c.errors.length
    ? { ok: false, errors: c.errors }
    : { ok: true, value: value as unknown as Catalogue, errors: [] };
};

/** "italian-game.pianissimo" -> "italian-game/pianissimo.json". */
export const lessonFilePath = (lessonId: string): string => {
  const dot = lessonId.indexOf(".");
  return `${lessonId.slice(0, dot)}/${lessonId.slice(dot + 1)}.json`;
};

const tryMove = (chess: Chess, san: string) => {
  try {
    return chess.move(san);
  } catch {
    return null;
  }
};

/** The UCI string of a chess.js move. */
export const toUci = (m: { from: string; to: string; promotion?: string }) =>
  `${m.from}${m.to}${m.promotion ?? ""}`;

const sideOf = (chess: Chess): Side =>
  chess.turn() === "w" ? "white" : "black";

const checkRef = (
  fen: string,
  ref: MoveRef,
  path: string,
  errors: string[]
): string | null => {
  const chess = new Chess(fen);
  const m = tryMove(chess, ref.san);
  if (!m) {
    errors.push(`${path}: ${ref.san} is not legal in ${fen}`);
    return null;
  }
  if (m.san !== ref.san) errors.push(`${path}: SAN should be written ${m.san}`);
  if (toUci(m) !== ref.uci)
    errors.push(`${path}: UCI is ${ref.uci}, expected ${toUci(m)}`);
  return chess.fen();
};

const validFen = (fen: string): boolean => {
  try {
    new Chess(fen);
    return true;
  } catch {
    return false;
  }
};

/**
 * Replays every line with chess.js: FENs legal and consistent step to step,
 * SAN and UCI agree, alternatives, mistakes and refutations legal.
 * Returns a list of errors (empty when everything is fine).
 */
export const checkLessonMoves = (lesson: Lesson): string[] => {
  const errors: string[] = [];
  if (!validFen(lesson.startFen)) {
    return [`${lesson.id}.startFen: invalid FEN`];
  }
  lesson.lines.forEach((line) => {
    const lp = `${lesson.id}/${line.id}`;
    const start = line.startFen ?? lesson.startFen;
    if (!validFen(start)) {
      errors.push(`${lp}.startFen: invalid FEN`);
      return;
    }
    const chess = new Chess(start);
    for (let i = 0; i < line.steps.length; i++) {
      const step: LessonStep = line.steps[i];
      const sp = `${lp} step ${i + 1} (${step.san})`;
      if (step.fen !== chess.fen()) {
        errors.push(`${sp}: fen is ${step.fen}, expected ${chess.fen()}`);
        return;
      }
      if (step.side !== sideOf(chess))
        errors.push(`${sp}: side should be ${sideOf(chess)}`);
      const seen = new Set<string>([step.uci]);
      for (const [k, alt] of (step.alternatives ?? []).entries()) {
        checkRef(step.fen, alt, `${sp} alternative ${k + 1}`, errors);
        if (seen.has(alt.uci))
          errors.push(`${sp}: alternative ${alt.san} repeats a move`);
        seen.add(alt.uci);
      }
      for (const [k, mistake] of (step.mistakes ?? []).entries()) {
        const mp = `${sp} mistake ${k + 1} (${mistake.san})`;
        const after = checkRef(step.fen, mistake, mp, errors);
        if (seen.has(mistake.uci))
          errors.push(`${mp}: repeats the expected move or another option`);
        seen.add(mistake.uci);
        if (after) {
          const refChess = new Chess(after);
          for (const [r, ref] of mistake.refutation.entries()) {
            const before = refChess.fen();
            const next = checkRef(
              before,
              ref,
              `${mp} refutation move ${r + 1}`,
              errors
            );
            if (!next) break;
            refChess.load(next);
          }
        }
      }
      const m = tryMove(chess, step.san);
      if (!m) {
        errors.push(`${sp}: ${step.san} is not legal`);
        return;
      }
      if (m.san !== step.san)
        errors.push(`${sp}: SAN should be written ${m.san}`);
      if (toUci(m) !== step.uci)
        errors.push(`${sp}: UCI is ${step.uci}, expected ${toUci(m)}`);
    }
  });
  return errors;
};
