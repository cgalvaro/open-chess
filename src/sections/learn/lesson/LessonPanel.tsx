import { Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { ReactNode, useState } from "react";
import {
  Card,
  KeyHint,
  MoveSequence,
  MoveText,
  Panel,
  ProgressBar,
  QualityBadge,
  StatusChip,
  TextLink,
  UiIcon,
} from "@/components/ui";
import { assetPath } from "@/lib/assetPath";
import { board } from "@/theme/tokens";
import type { CatalogueCourse, CatalogueLessonEntry } from "@/lib/lessons";
import { learnerMoves } from "@/lib/lessons/learnPlan";
import { MoveProse } from "../MoveProse";
import { courseHref } from "../links";
import type { Feedback, LessonPlayer } from "./useLessonPlayer";
import { plyOfFen } from "./useLessonPlayer";
import { RecallResult } from "./RecallResult";
import {
  Actions,
  Dock,
  HeroCard,
  LessonNav,
  PhoneCtx,
  btnSize,
  usePhone,
} from "./dock";
import { wrongMoveAdvice } from "./copy";

/* ---------- context the page passes in ---------- */

export interface PuzzleOffer {
  href: string;
  name: string;
  count: number;
}

export interface LessonContext {
  course?: CatalogueCourse;
  /** Index of the lesson in its course. */
  index: number;
  nextLesson?: CatalogueLessonEntry;
  /** Puzzles from the course's opening, offered after its last lesson. */
  puzzles?: PuzzleOffer;
  /** Set in a review session. */
  review?: {
    position: number;
    total: number;
    /** The next lesson of the session, or undefined at the end. */
    next?: { title: string; onNext: () => void };
  };
}

/* ---------- building blocks ---------- */

const Root = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-lg)",
  minWidth: 0,
});

/* The course and lesson number, a muted line under the title. */
const Crumb = styled("p")({
  margin: "0 0 var(--space-2xs)",
  display: "flex",
  alignItems: "baseline",
  flexWrap: "wrap",
  gap: "var(--space-xs)",
  fontSize: "var(--text-sm)",
  color: "var(--color-muted)",
});

const Title = styled("h1")({
  margin: 0,
  fontFamily: "var(--font-display)",
  fontSize: "var(--text-xl)",
  fontWeight: "var(--title-weight)",
  lineHeight: 1.2,
  letterSpacing: "var(--tracking-head)",
  color: "var(--color-ink)",
  textWrap: "balance",
  "@media (max-width: 959px)": { fontSize: "var(--text-lg)" },
});

const Reply = styled("div")({
  display: "grid",
  gridTemplateColumns: "auto minmax(0, 1fr)",
  columnGap: "var(--space-sm)",
  alignItems: "baseline",
  fontSize: "var(--text-sm)",
  lineHeight: 1.5,
  color: "var(--color-ink-2)",
  "& .mv": { fontWeight: 600, color: "var(--color-ink)", whiteSpace: "nowrap" },
});

const Prompt = styled("div")({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "var(--space-sm)",
  minHeight: 32,
  fontSize: "var(--text-sm)",
  fontWeight: 600,
  color: "var(--color-ink)",
  "& .who": { display: "inline-flex", alignItems: "center", gap: 8 },
  "& .tile": {
    display: "inline-grid",
    placeItems: "center",
    width: 24,
    height: 24,
    borderRadius: "var(--radius-sm)",
    background: "var(--sq-light)",
    lineHeight: 0,
  },
});

/** The idea of the step, in comfortable reading size. */
const Idea = styled("p")({
  margin: 0,
  fontSize: "var(--text-lg)",
  lineHeight: 1.55,
  color: "var(--color-ink)",
  textWrap: "pretty",
  maxWidth: "40ch",
  "@media (max-width: 599px)": {
    fontSize: "var(--text-md)",
    lineHeight: 1.4,
  },
});

const Note = styled("p")({
  margin: 0,
  fontSize: "var(--text-sm)",
  lineHeight: 1.55,
  color: "var(--color-ink-2)",
  textWrap: "pretty",
});

const FeedbackLine = styled("div", {
  shouldForwardProp: (p) => p !== "tone",
})<{ tone: "ok" | "info" | "warn" | "wrong" }>(({ tone }) => {
  const palette = {
    ok: [
      "var(--color-accent-soft)",
      "var(--color-accent-soft-ink)",
      "var(--color-accent)",
      "var(--color-accent-ink)",
    ],
    wrong: [
      "var(--color-error-soft)",
      "var(--color-error-soft-ink)",
      "var(--color-error-soft-ink)",
      "var(--color-error-soft)",
    ],
    warn: [
      "var(--color-error-soft)",
      "var(--color-error-soft-ink)",
      "var(--color-error-soft-ink)",
      "var(--color-error-soft)",
    ],
    info: [
      "var(--color-paper-2)",
      "var(--color-ink-2)",
      "var(--color-paper-3)",
      "var(--color-ink-2)",
    ],
  }[tone];
  return {
    display: "grid",
    gridTemplateColumns: "auto minmax(0, 1fr)",
    columnGap: "var(--space-sm)",
    alignItems: "start",
    padding: "var(--space-xs) var(--space-md)",
    borderRadius: "var(--radius-card)",
    fontSize: "var(--text-sm)",
    lineHeight: 1.4,
    background: palette[0],
    color: palette[1],
    "& .icon": {
      display: "inline-grid",
      placeItems: "center",
      width: 28,
      height: 28,
      borderRadius: "50%",
      background: palette[2],
      color: palette[3],
    },
    "& .head": {
      display: "block",
      fontSize: "var(--text-md)",
      fontWeight: 700,
      lineHeight: "28px",
    },
    "& b": { fontWeight: 700 },
    "& .more": { display: "block", color: "inherit" },
    "@media (max-width: 599px)": {
      padding: "6px var(--space-sm)",
      "& .icon": { width: 24, height: 24 },
      "& .head": { fontSize: "var(--text-md)", lineHeight: "24px" },
      "& .more": { lineHeight: 1.3 },
    },
  };
});

const Intro = styled("p")({
  margin: 0,
  padding: "var(--space-sm) var(--space-md)",
  borderRadius: "var(--radius-card)",
  background: "var(--color-paper-2)",
  fontSize: "var(--text-sm)",
  lineHeight: 1.55,
  color: "var(--color-ink-2)",
  textWrap: "pretty",
});

const Resumed = styled("div")({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "var(--space-sm)",
  marginBottom: "calc(-1 * var(--space-sm))",
  fontSize: "var(--text-sm)",
  color: "var(--color-muted)",
});

const Toolbar = styled("div")({
  display: "flex",
  alignItems: "center",
  gap: "var(--space-xs)",
  flexWrap: "wrap",
  "& .grow": { flex: 1 },
});

const Moves = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-xs)",
  "& .lbl": { fontSize: "var(--text-sm)", color: "var(--color-muted)" },
  // Played moves you can tap: each one a small pill.
  "& button": {
    margin: "0 2px 4px 0 !important",
    padding: "6px 10px !important",
    minHeight: 36,
    borderRadius: "var(--radius-control) !important",
    background: "var(--color-paper-2) !important",
    boxShadow: "inset 0 0 0 1px var(--color-rule-2)",
    "&:hover": { background: "var(--color-paper-3) !important" },
  },
});

const LineList = styled("ol")({
  listStyle: "none",
  margin: 0,
  padding: 0,
  display: "flex",
  flexDirection: "column",
  gap: 4,
  "& li": {
    display: "grid",
    gridTemplateColumns: "28px minmax(0, 1fr)",
    alignItems: "center",
    minHeight: 40,
    padding: "0 var(--space-sm)",
    borderRadius: "var(--radius-control)",
    fontSize: "var(--text-sm)",
    color: "var(--color-ink-2)",
  },
  "& li[aria-current='step']": {
    background: "var(--color-accent-soft)",
    color: "var(--color-accent-soft-ink)",
    fontWeight: 600,
  },
  "& .mark": { display: "inline-flex", color: "var(--color-accent)" },
});

const Takeaways = styled("ol")({
  listStyle: "none",
  margin: 0,
  padding: 0,
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-sm)",
  counterReset: "tk",
  "& li": {
    display: "grid",
    gridTemplateColumns: "28px minmax(0, 1fr)",
    gap: "var(--space-sm)",
    alignItems: "start",
    fontSize: "var(--text-md)",
    lineHeight: 1.5,
    color: "var(--color-ink)",
    counterIncrement: "tk",
  },
  "& li::before": {
    content: "counter(tk)",
    display: "grid",
    placeItems: "center",
    width: 26,
    height: 26,
    borderRadius: "var(--radius-sm)",
    background: "var(--color-accent-soft)",
    color: "var(--color-accent-soft-ink)",
    fontSize: "var(--text-xs)",
    fontWeight: 600,
  },
});

const H2 = styled("h2")({
  margin: 0,
  fontFamily: "var(--font-display)",
  fontSize: "var(--text-lg)",
  fontWeight: 600,
  letterSpacing: "var(--tracking-head)",
  color: "var(--color-ink)",
});

const Stack = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-sm)",
});

/** The learner's king on a small light-square tile, as in the player strips. */
function SideTile({ side }: { side: "w" | "b" }) {
  return (
    <span className="tile" aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element -- static export, a tiny local SVG */}
      <img
        src={assetPath(`/piece/${board.figurineSet}/${side}K.svg`)}
        alt=""
        width={20}
        height={20}
        draggable={false}
      />
    </span>
  );
}

export const sideWord = (side: "w" | "b") => (side === "w" ? "White" : "Black");

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

const Progress = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: 6,
  "& .row": {
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: "var(--space-sm)",
    fontSize: "var(--text-sm)",
  },
  "& .n": {
    fontWeight: 700,
    color: "var(--color-ink)",
    fontVariantNumeric: "tabular-nums",
  },
  "& .line": {
    color: "var(--color-muted)",
    fontVariantNumeric: "tabular-nums",
    textAlign: "right",
  },
  "& .name": {
    fontSize: "var(--text-xs)",
    color: "var(--color-muted)",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
});

/** Step n of m with a bar, and which line of the lesson this is. */
function StepProgress({
  name,
  lineIndex,
  lines,
  done,
  total,
  barOnly = false,
  finishedText,
}: {
  /** What to say once every move is played. */
  finishedText?: string;
  /** On phones: only the bar, the count sits in the prompt row. */
  barOnly?: boolean;
  name: string;
  lineIndex: number;
  lines: number;
  /** The learner's own moves already played. */
  done: number;
  total: number;
}) {
  const phone = usePhone();
  const finished = done >= total;
  const text = finished
    ? (finishedText ?? `All ${total} moves played`)
    : `Your move ${done + 1} of ${total}`;
  if (phone && barOnly)
    return (
      <ProgressBar
        value={total ? (done / total) * 100 : 0}
        height={4}
        label={text}
      />
    );
  return (
    <Progress>
      <div className="row">
        <span className="n">{text}</span>
        {(lines > 1 || !phone) && (
          <span className="line">
            {lines > 1 ? `Line ${lineIndex + 1} of ${lines}` : "One line"}
          </span>
        )}
      </div>
      <ProgressBar
        value={total ? (done / total) * 100 : 0}
        height={phone ? 6 : 8}
        label={text}
      />
      {!phone && <span className="name">{name}</span>}
    </Progress>
  );
}

/* ---------- header ---------- */

const CompactHead = styled("header")({
  display: "flex",
  alignItems: "center",
  gap: "var(--space-xs)",
  minHeight: 40,
  minWidth: 0,
  "& .back": {
    flex: "none",
    display: "grid",
    placeItems: "center",
    width: 44,
    height: 44,
    margin: "0 -8px 0 -12px",
    borderRadius: "var(--radius-control)",
    color: "var(--color-ink-2)",
    "&:focus-visible": {
      outline: "2px solid var(--color-focus)",
      outlineOffset: -2,
    },
  },
  "& h1": {
    flex: 1,
    minWidth: 0,
    margin: 0,
    fontFamily: "var(--font-display)",
    fontSize: "var(--text-md)",
    fontWeight: 700,
    color: "var(--color-ink)",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  "& .n": {
    flex: "none",
    fontSize: "var(--text-sm)",
    color: "var(--color-muted)",
    fontVariantNumeric: "tabular-nums",
  },
});

export function Header({
  p,
  ctx,
  compact = false,
}: {
  p: LessonPlayer;
  ctx: LessonContext;
  /** Phones: one row, the title cut to one line. */
  compact?: boolean;
}) {
  const { lesson } = p;
  if (compact) {
    const href = ctx.review
      ? "/learn"
      : ctx.course
        ? courseHref(ctx.course.id)
        : "/learn";
    const where = ctx.review
      ? `${ctx.review.position} of ${ctx.review.total}`
      : ctx.course
        ? `${ctx.index + 1} of ${ctx.course.lessons.length}`
        : "";
    return (
      <CompactHead>
        <NextLink
          className="back"
          href={href}
          aria-label={
            ctx.course && !ctx.review ? `Back to ${ctx.course.title}` : "Back"
          }
        >
          <UiIcon name="chevronLeft" size={20} strokeWidth={2.2} />
        </NextLink>
        <h1 title={lesson.title}>{lesson.title}</h1>
        {where && <span className="n">{where}</span>}
      </CompactHead>
    );
  }
  return (
    <header>
      <Crumb>
        {ctx.review ? (
          <>
            <TextLink href="/learn">Review</TextLink>
            <span>
              lesson {ctx.review.position} of {ctx.review.total}
            </span>
          </>
        ) : ctx.course ? (
          <>
            <TextLink href={courseHref(ctx.course.id)}>
              {ctx.course.title}
            </TextLink>
            <span>
              lesson {ctx.index + 1} of {ctx.course.lessons.length}
            </span>
          </>
        ) : (
          <TextLink href="/learn">Learn</TextLink>
        )}
      </Crumb>
      <Title>{lesson.title}</Title>
    </header>
  );
}

/* ---------- feedback ---------- */

/** A move with its number, e.g. 3.Nf3 or 2...Nc6. */
function Num({ f }: { f: { san: string; side: "w" | "b"; num: string } }) {
  return (
    <span style={{ whiteSpace: "nowrap" }}>
      {f.num}
      <MoveText san={f.san} side={f.side} />
    </span>
  );
}

function FeedbackView({ f, p }: { f: Feedback; p: LessonPlayer }) {
  switch (f.kind) {
    case "expected":
    case "correct":
      return (
        <FeedbackLine tone="ok">
          <span className="icon">
            <UiIcon name="check" size={16} strokeWidth={2.6} />
          </span>
          <span>
            <span className="head">
              Right: <Num f={f} />
            </span>
            <span className="more">
              {f.kind === "expected"
                ? "That is the idea of this step."
                : "A good move."}
            </span>
          </span>
        </FeedbackLine>
      );
    case "alternative":
      return (
        <FeedbackLine tone="info">
          <span className="icon">
            <UiIcon name="check" size={16} strokeWidth={2.6} />
          </span>
          <span>
            <span className="head">
              <Num f={f} /> is also good
            </span>
            <span className="more">
              <MoveProse text={f.note} fallback={f.side} /> This lesson follows
              another move. Find the one the idea describes.
            </span>
          </span>
        </FeedbackLine>
      );
    case "recallAlternative":
      return (
        <FeedbackLine tone="info">
          <span className="icon">
            <UiIcon name="check" size={16} strokeWidth={2.6} />
          </span>
          <span>
            <span className="head">
              <Num f={f} /> is playable
            </span>
            <span className="more">
              But the lesson played something else here. Try again.
            </span>
          </span>
        </FeedbackLine>
      );
    case "wrong":
      return (
        <FeedbackLine tone="wrong" role="alert">
          <span className="icon">
            <UiIcon name="close" size={16} strokeWidth={2.6} />
          </span>
          <span>
            <span className="head">
              Not quite: <Num f={f} />
            </span>
            <span className="more">{wrongMoveAdvice(p.arrows.length > 0)}</span>
          </span>
        </FeedbackLine>
      );
    case "recallWrong":
      return (
        <FeedbackLine tone="wrong" role="alert">
          <span className="icon">
            <UiIcon name="close" size={16} strokeWidth={2.6} />
          </span>
          <span>
            <span className="head">
              Not quite: <Num f={f} />
            </span>
            <span className="more">
              {f.triesLeft > 0
                ? "A miss here means this line comes back tomorrow."
                : "Take another look."}
            </span>
          </span>
        </FeedbackLine>
      );
    case "revealed":
      return (
        <FeedbackLine tone="warn" role="alert">
          <span className="icon">
            <UiIcon name="eye" size={16} />
          </span>
          <span>
            <span className="head">
              The move was <Num f={f} />
            </span>
            <span className="more">This line comes back for review.</span>
          </span>
        </FeedbackLine>
      );
    case "hint":
      return (
        <FeedbackLine tone="info">
          <span className="icon">
            <UiIcon name="bulb" size={16} />
          </span>
          <span>
            {f.level === 1 ? (
              <>
                <span className="head">Move your {f.piece}</span>
                <span className="more">
                  It is marked on the board. Choose Show move to see it.
                </span>
              </>
            ) : (
              <>
                <span className="head">
                  Play <Num f={f} />
                </span>
                <span className="more">The green arrow shows it.</span>
              </>
            )}
          </span>
        </FeedbackLine>
      );
    case "mistake":
      return <MistakeView f={f} p={p} />;
  }
}

/** The first sentence of the explanation; the full text only lives in the lesson file. */
const firstSentence = (t: string) => {
  const m = t.match(/^.*?[.!?](?=\s|$)/);
  return m ? m[0] : t;
};

function MistakeView({
  f,
  p,
}: {
  f: Extract<Feedback, { kind: "mistake" }>;
  p: LessonPlayer;
}) {
  const moves = f.mistake.refutation.map((r) => r.san);
  const playing = f.stage === "playing";
  return (
    <Panel
      padding="md"
      role="alert"
      aria-live="assertive"
      style={{ padding: "var(--space-xs) var(--space-md)" }}
    >
      <Stack>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "var(--space-xs)",
            fontWeight: 600,
            color: "var(--color-ink)",
          }}
        >
          <QualityBadge quality="mistake" size={20} />
          <span style={{ flex: 1 }}>
            <Num f={f} /> is a mistake
          </span>
          {!playing && (
            <Button
              variant="text"
              size="small"
              onClick={p.actions.replayMistake}
              startIcon={<UiIcon name="undo" size={16} />}
              sx={{ margin: "-6px -8px -6px 0", flex: "none", minHeight: 36 }}
            >
              Watch again
            </Button>
          )}
        </div>
        <Note style={{ color: "var(--color-ink)", lineHeight: 1.4 }}>
          <MoveProse text={firstSentence(f.mistake.why)} fallback={f.side} />
        </Note>
        {playing ? (
          <Moves>
            <span className="lbl">
              How it is punished, move {Math.max(f.shown, 1)} of {moves.length}
            </span>
            <MoveSequence
              moves={moves.slice(0, f.shown)}
              startPly={f.startPly}
              wrap
            />
          </Moves>
        ) : null}
      </Stack>
    </Panel>
  );
}

/** The lesson goal: two lines on a phone with a clear way to read it all. */
function IntroBlock({ children }: { children: ReactNode }) {
  const phone = usePhone();
  const [open, setOpen] = useState(false);
  if (!phone) return <Intro>{children}</Intro>;
  return (
    <div>
      <Button
        variant="text"
        size="small"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        endIcon={
          <UiIcon name={open ? "chevronDown" : "chevronRight"} size={16} />
        }
        sx={{ marginLeft: "-8px", minHeight: 32 }}
      >
        About this lesson
      </Button>
      {open && <Intro>{children}</Intro>}
    </div>
  );
}

/* ---------- guided run ---------- */

function GuidedView({
  p,
  feedbackHere,
}: {
  p: LessonPlayer;
  feedbackHere: boolean;
}) {
  const phone = usePhone();
  const { lesson, player, guidedLine: line, view, shownStep } = p;
  const side = lesson.side === "white" ? "w" : "b";
  const lineDone = player.status === "lineDone";
  const lastLine = player.lineIndex === lesson.lines.length - 1;
  const played = line.steps.slice(0, player.stepIndex).map((s) => s.san);
  const startPly = line.steps[0] ? plyOfFen(line.steps[0].fen) : 0;
  const viewing = view !== null && shownStep;
  const learnerTurn = player.status === "learner" && !viewing;
  // The learner's own moves in this line, so the count matches the quiz.
  const total = learnerMoves(lesson, line);
  const doneSteps = lineDone
    ? total
    : learnerMoves(lesson, {
        ...line,
        steps: line.steps.slice(0, player.stepIndex),
      });

  const progress = (
    <StepProgress
      name={line.title}
      lineIndex={player.lineIndex}
      lines={lesson.lines.length}
      done={doneSteps}
      total={total}
      barOnly={!lineDone}
      finishedText={`Line ${player.lineIndex + 1} done`}
    />
  );
  const count = `Your move ${Math.min(doneSteps + 1, total)} of ${total}`;

  let body: ReactNode;
  if (viewing) {
    const mover = shownStep.side === "white" ? "w" : "b";
    body = (
      <Stack>
        <Prompt>
          <span className="who">
            <UiIcon name="undo" size={17} />
            Move {view + 1} of {line.steps.length}, already played
          </span>
        </Prompt>
        <Idea>
          <span style={{ fontWeight: 600 }}>
            {plyOfFen(shownStep.fen) % 2 === 1
              ? `${Math.floor(plyOfFen(shownStep.fen) / 2) + 1}...`
              : `${Math.floor(plyOfFen(shownStep.fen) / 2) + 1}.`}
            <MoveText san={shownStep.san} side={mover} />
          </span>{" "}
          <MoveProse
            text={shownStep.text}
            fen={shownStep.fen}
            fallback={mover}
          />
        </Idea>
      </Stack>
    );
  } else if (shownStep && !lineDone) {
    body = (
      <Stack>
        <Prompt>
          <span className="who">
            <SideTile side={side} />
            {learnerTurn
              ? `Your move as ${sideWord(side)}`
              : `${sideWord(side === "w" ? "b" : "w")} is thinking`}
          </span>
          {phone && (
            <span
              style={{
                fontWeight: 400,
                color: "var(--color-muted)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {count}
            </span>
          )}
        </Prompt>
        <Idea
          aria-live="polite"
          style={
            phone && p.feedback?.kind === "mistake"
              ? {
                  display: "-webkit-box",
                  WebkitBoxOrient: "vertical",
                  WebkitLineClamp: 2,
                  overflow: "hidden",
                }
              : undefined
          }
        >
          <MoveProse
            text={shownStep.text}
            fen={shownStep.fen}
            fallback={side}
          />
        </Idea>
      </Stack>
    );
  }

  const errors = lineDone
    ? (player.results[player.results.length - 1]?.errors ?? 0)
    : 0;

  const controls = (
    <Toolbar aria-label="Lesson controls">
      <LessonNav
        label="Previous move"
        icon="chevronLeft"
        shortcut="ArrowLeft"
        onClick={p.actions.back}
        disabled={p.busy || (view ?? player.stepIndex) <= 0}
      />
      <LessonNav
        label="Next move"
        icon="chevronRight"
        shortcut="ArrowRight"
        onClick={p.actions.forward}
        disabled={p.busy || view === null}
      />
      <span className="grow" />
      {!phone && (
        <Button
          variant="outlined"
          onClick={p.actions.hint}
          disabled={!learnerTurn || p.busy}
          startIcon={<UiIcon name="bulb" size={17} />}
        >
          {p.hint === 0 ? "Hint" : p.hint === 1 ? "Show move" : "Shown"}
          <KeyHint keys={["H"]} />
        </Button>
      )}
      <LessonNav
        label="Restart this line"
        icon="undo"
        onClick={p.actions.restart}
        disabled={p.busy || (player.stepIndex === 0 && !lineDone)}
      />
    </Toolbar>
  );

  return (
    <>
      {lineDone ? (
        <>
          {!phone && <Card padding="md">{progress}</Card>}
          <HeroCard
            compact={phone}
            scene="learn"
            neutral={errors > 0}
            title={`Line ${player.lineIndex + 1} done${errors > 0 ? ", with misses" : ""}`}
          >
            <Stack>
              <Note style={{ color: "inherit" }}>
                {errors === 0
                  ? "No errors on the way. "
                  : `${plural(errors, "miss", "misses")} on the way. `}
                {lastLine
                  ? "Next, the takeaways and a short quiz from memory."
                  : `Next line: ${lesson.lines[player.lineIndex + 1].title}.`}
              </Note>
              {!phone && (
                <Actions>
                  <Button
                    variant="contained"
                    size="large"
                    data-learn-primary=""
                    onClick={p.actions.continueLine}
                  >
                    {lastLine ? "See the takeaways" : "Next line"}
                    <KeyHint keys={["Enter"]} tone="onAccent" />
                  </Button>
                </Actions>
              )}
            </Stack>
          </HeroCard>
          {phone && (
            <Dock label="Lesson actions">
              <Button
                variant="outlined"
                size="hero"
                onClick={p.actions.restart}
                disabled={p.busy}
                startIcon={<UiIcon name="undo" size={18} />}
                sx={{ flex: "0 0 auto !important" }}
              >
                Retry
              </Button>
              <Button
                variant="contained"
                size="hero"
                data-learn-primary=""
                onClick={p.actions.continueLine}
              >
                {lastLine ? "Takeaways" : "Next line"}
              </Button>
            </Dock>
          )}
        </>
      ) : (
        <Card padding={phone ? "sm" : "md"}>
          <Stack>
            {p.resumed && !viewing && (
              <Resumed>
                <span>Picked up where you stopped.</span>
                <Button variant="outlined" onClick={p.actions.restartLesson}>
                  Start over
                </Button>
              </Resumed>
            )}
            {p.reply && !viewing && (
              <Reply
                aria-live="polite"
                style={phone ? { order: 1 } : undefined}
              >
                <span className="mv">
                  {p.reply.ply % 2 === 1
                    ? `${Math.floor(p.reply.ply / 2) + 1}...`
                    : `${Math.floor(p.reply.ply / 2) + 1}.`}
                  <MoveText
                    san={p.reply.step.san}
                    side={p.reply.ply % 2 ? "b" : "w"}
                  />
                </span>
                <span>
                  <MoveProse
                    text={p.reply.step.text}
                    fen={p.reply.step.fen}
                    fallback={p.reply.ply % 2 ? "b" : "w"}
                  />
                </span>
              </Reply>
            )}
            {body}
            {player.lineIndex === 0 && player.stepIndex === 0 && !p.resumed && (
              <div style={phone ? { order: 1 } : undefined}>
                <IntroBlock>
                  <MoveProse text={lesson.goal} fallback={side} />
                </IntroBlock>
              </div>
            )}
            <div style={phone ? { order: 2 } : undefined}>{progress}</div>
          </Stack>
        </Card>
      )}
      {feedbackHere && !viewing && p.feedback && !lineDone && (
        <div role="status">
          <FeedbackView f={p.feedback} p={p} />
        </div>
      )}
      {!lineDone && controls}
      {played.length > 0 && !lineDone && (
        <Moves>
          <span className="lbl">Tap a move to see its idea again.</span>
          <MoveSequence
            moves={played}
            startPly={startPly}
            emphasizeFirst={false}
            clickable="all"
            onMoveClick={(i) => p.actions.showStep(i)}
            wrap
          />
        </Moves>
      )}
      {!phone && lesson.lines.length > 1 && (
        <Moves>
          <span className="lbl">Lines in this lesson</span>
          <LineList>
            {lesson.lines.map((l, i) => (
              <li
                key={l.id}
                aria-current={i === player.lineIndex ? "step" : undefined}
              >
                <span className="mark" aria-hidden>
                  {i < player.lineIndex ||
                  (i === player.lineIndex && lineDone) ? (
                    <UiIcon name="check" size={16} strokeWidth={2.6} />
                  ) : (
                    <span style={{ width: 16 }} />
                  )}
                </span>
                <span>
                  {l.title}
                  {i < player.lineIndex
                    ? ", played"
                    : i === player.lineIndex
                      ? ", now"
                      : ""}
                </span>
              </li>
            ))}
          </LineList>
        </Moves>
      )}
      {phone && !lineDone && (
        <Dock label="Lesson actions">
          {viewing ? (
            <Button
              variant="contained"
              size="hero"
              onClick={p.actions.goLive}
              startIcon={<UiIcon name="chevronRight" size={18} />}
            >
              Back to the game
            </Button>
          ) : (
            <>
              <Button
                variant="outlined"
                size="hero"
                onClick={p.actions.hint}
                disabled={!learnerTurn || p.busy}
                startIcon={<UiIcon name="bulb" size={18} />}
              >
                {p.hint === 0 ? "Hint" : p.hint === 1 ? "Show move" : "Shown"}
              </Button>
              {player.stepIndex > 0 && (
                <Button
                  variant="outlined"
                  size="hero"
                  onClick={p.actions.restart}
                  disabled={p.busy}
                  startIcon={<UiIcon name="undo" size={18} />}
                >
                  Retry line
                </Button>
              )}
            </>
          )}
        </Dock>
      )}
      {!phone && viewing && (
        <Actions>
          <Button variant="contained" size="large" onClick={p.actions.goLive}>
            Back to the game
          </Button>
        </Actions>
      )}
    </>
  );
}

/* ---------- takeaways ---------- */

function SummaryView({ p, ctx }: { p: LessonPlayer; ctx: LessonContext }) {
  const phone = usePhone();
  const { lesson, player } = p;
  const errors = player.results.reduce((n, r) => n + r.errors, 0);
  const missedLines = player.results.filter((r) => r.errors > 0).length;
  const recallCount = (
    lesson.recall.length ? lesson.recall : lesson.lines.map((l) => l.id)
  ).length;
  const later = (
    <Button
      variant="outlined"
      size={btnSize(phone)}
      component={NextLink}
      href={ctx.course ? courseHref(ctx.course.id) : "/learn"}
      sx={phone ? { flex: "0 0 auto !important" } : undefined}
    >
      Later
    </Button>
  );
  const start = (
    <Button
      variant="contained"
      size={btnSize(phone)}
      data-learn-primary=""
      onClick={p.actions.beginRecall}
    >
      Start the quiz
      {!phone && <KeyHint keys={["Enter"]} tone="onAccent" />}
    </Button>
  );
  return (
    <>
      <div
        role="status"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "var(--space-sm)",
          minHeight: 32,
        }}
      >
        <H2>Lines played</H2>
        <StatusChip
          variant={errors === 0 ? "ok" : "warn"}
          icon={errors === 0 ? "check" : "undo"}
          label={
            errors === 0
              ? "No errors"
              : `${plural(errors, "miss", "misses")}, ${plural(missedLines, "line")} to revisit`
          }
        />
      </div>
      <Card as="section" padding="md" aria-label="Key takeaways">
        <Stack>
          <H2>Key takeaways</H2>
          <Takeaways>
            {lesson.takeaways.map((t) => (
              <li key={t}>
                <span>
                  <MoveProse
                    text={t}
                    fallback={lesson.side === "white" ? "w" : "b"}
                  />
                </span>
              </li>
            ))}
          </Takeaways>
        </Stack>
      </Card>
      <Card as="section" padding="md" aria-label="Quiz from memory">
        <Stack>
          <H2>Quiz pending: from memory</H2>
          <Note>
            Replay {recallCount === 1 ? "the line" : `the ${recallCount} lines`}{" "}
            without the text. A line you miss comes back for review tomorrow.
          </Note>
          {!phone && (
            <Actions>
              {start}
              {later}
            </Actions>
          )}
        </Stack>
      </Card>
      {phone && (
        <Dock label="Lesson actions">
          {later}
          {start}
        </Dock>
      )}
    </>
  );
}

/* ---------- recall quiz ---------- */

function RecallView({
  p,
  feedbackHere,
}: {
  p: LessonPlayer;
  feedbackHere: boolean;
}) {
  const phone = usePhone();
  const { lesson, recall, quizLine } = p;
  if (!recall || !quizLine) return null;
  const side = lesson.side === "white" ? "w" : "b";
  const lineDone = recall.status === "lineDone";
  const last = recall.lineIndex === recall.lineIds.length - 1;
  const moves = learnerMoves(lesson, quizLine);
  const next = (
    <Button
      variant="contained"
      size={btnSize(phone)}
      data-learn-primary=""
      onClick={p.actions.continueRecall}
    >
      {last ? "See the result" : "Next line"}
      {!phone && <KeyHint keys={["Enter"]} tone="onAccent" />}
    </Button>
  );
  return (
    <>
      {!(lineDone && phone) && (
        <Card padding="md">
          <Stack>
            <StepProgress
              name={quizLine.title}
              finishedText={`Line ${recall.lineIndex + 1} done`}
              lineIndex={recall.lineIndex}
              lines={recall.lineIds.length}
              done={learnerMoves(lesson, {
                ...quizLine,
                steps: quizLine.steps.slice(0, recall.stepIndex),
              })}
              total={moves}
            />
            {!lineDone && (
              <>
                <Prompt>
                  <span className="who">
                    <SideTile side={side} />
                    {recall.status === "learner"
                      ? `Your move as ${sideWord(side)}`
                      : `${sideWord(side === "w" ? "b" : "w")} is replying`}
                  </span>
                  <span
                    style={{
                      fontWeight: 400,
                      color: "var(--color-muted)",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {recall.errors === 0
                      ? "No misses"
                      : plural(recall.errors, "miss", "misses")}
                  </span>
                </Prompt>
                <Idea>
                  Play the {plural(moves, "move")} of this line from memory. No
                  text, no arrows. Two misses on one move and it is shown.
                </Idea>
              </>
            )}
          </Stack>
        </Card>
      )}
      {lineDone && (
        <HeroCard
          compact={phone}
          neutral={recall.errors > 0}
          scene={recall.errors === 0 ? "allDone" : "learn"}
          title={
            recall.errors === 0
              ? "Line remembered"
              : "Line finished, with misses"
          }
        >
          <Stack>
            <Note style={{ color: "inherit" }}>
              {recall.errors === 0
                ? "Every move from memory."
                : `${plural(recall.errors, "miss", "misses")}. It comes back for review.`}
            </Note>
            {!phone && <Actions>{next}</Actions>}
          </Stack>
        </HeroCard>
      )}
      {lineDone && phone && <Dock label="Quiz actions">{next}</Dock>}
      {recall.stepIndex > 0 && (
        <Moves>
          <span className="lbl">Played so far</span>
          <MoveSequence
            moves={quizLine.steps.slice(0, recall.stepIndex).map((s) => s.san)}
            startPly={plyOfFen(quizLine.steps[0].fen)}
            emphasizeFirst={false}
            wrap
          />
        </Moves>
      )}
      {feedbackHere && p.feedback && !lineDone && (
        <div role="status">
          <FeedbackView f={p.feedback} p={p} />
        </div>
      )}
    </>
  );
}

/* ---------- the panel ---------- */

/**
 * Feedback on the last move, for phones where it sits right under the board
 * so it is seen without scrolling. The panel then leaves it out.
 */
export function LessonFeedback({ p }: { p: LessonPlayer }) {
  const f = p.feedback;
  if (!f) return null;
  if (
    p.phase === "guided" &&
    (p.view !== null || p.player.status === "lineDone")
  )
    return null;
  if (p.phase === "recall" && p.recall?.status === "lineDone") return null;
  if (p.phase !== "guided" && p.phase !== "recall") return null;
  return (
    <div role="status">
      <FeedbackView f={f} p={p} />
    </div>
  );
}

export function LessonPanel({
  p,
  ctx,
  feedbackOutside = false,
  hideHeader = false,
}: {
  /** The page shows the header elsewhere (phones: above the board). */
  hideHeader?: boolean;
  p: LessonPlayer;
  ctx: LessonContext;
  /** The page shows LessonFeedback elsewhere (phones). */
  feedbackOutside?: boolean;
}) {
  return (
    <PhoneCtx.Provider value={feedbackOutside}>
      <Root>
        {!hideHeader && <Header p={p} ctx={ctx} />}
        {p.phase === "guided" && (
          <GuidedView p={p} feedbackHere={!feedbackOutside} />
        )}
        {p.phase === "summary" && <SummaryView p={p} ctx={ctx} />}
        {p.phase === "recall" && (
          <RecallView p={p} feedbackHere={!feedbackOutside} />
        )}
        {p.phase === "result" && <RecallResult p={p} ctx={ctx} />}
      </Root>
    </PhoneCtx.Provider>
  );
}
