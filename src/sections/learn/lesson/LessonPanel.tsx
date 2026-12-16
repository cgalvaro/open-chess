import { Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { ReactNode } from "react";
import {
  KeyHint,
  MoveSequence,
  MoveText,
  Panel,
  QualityBadge,
  SegmentedProgress,
  StatusChip,
  TextLink,
  UiIcon,
} from "@/components/ui";
import { NavButton } from "@/sections/analysis/ui";
import { assetPath } from "@/lib/assetPath";
import { board } from "@/theme/tokens";
import type { CatalogueCourse, CatalogueLessonEntry } from "@/lib/lessons";
import { learnerMoves } from "@/lib/lessons/learnPlan";
import { MoveProse } from "../MoveProse";
import { courseHref } from "../links";
import type { Feedback, LessonPlayer } from "./useLessonPlayer";
import { plyOfFen } from "./useLessonPlayer";
import { RecallResult } from "./RecallResult";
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
  margin: "var(--space-2xs) 0 0",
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
  fontWeight: 600,
  lineHeight: 1.2,
  letterSpacing: "var(--tracking-head)",
  color: "var(--color-ink)",
  textWrap: "balance",
});

const LineHead = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-xs)",
  "& .row": {
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: "var(--space-sm)",
    fontSize: "var(--text-sm)",
    color: "var(--color-ink-2)",
  },
  "& .name": {
    fontWeight: 600,
    color: "var(--color-ink)",
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  "& .count": {
    flex: "none",
    color: "var(--color-muted)",
    fontVariantNumeric: "tabular-nums",
  },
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
  "@media (max-width: 599px)": { fontSize: "var(--text-md)" },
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
})<{ tone: "ok" | "info" | "warn" }>(({ tone }) => ({
  display: "grid",
  gridTemplateColumns: "auto minmax(0, 1fr)",
  columnGap: "var(--space-sm)",
  alignItems: "start",
  padding: "var(--space-sm) var(--space-md)",
  borderRadius: "var(--radius-card)",
  fontSize: "var(--text-sm)",
  lineHeight: 1.5,
  background:
    tone === "ok"
      ? "var(--color-accent-soft)"
      : tone === "warn"
        ? "var(--color-error-soft)"
        : "var(--color-paper-2)",
  color:
    tone === "ok"
      ? "var(--color-accent-soft-ink)"
      : tone === "warn"
        ? "var(--color-error-soft-ink)"
        : "var(--color-ink-2)",
  "& .icon": { display: "inline-flex", paddingTop: 2 },
  "& b": { fontWeight: 600 },
  "& .more": { marginTop: "var(--space-2xs)", color: "var(--color-ink-2)" },
}));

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
  gap: "var(--space-2xs)",
  "& .lbl": { fontSize: "var(--text-xs)", color: "var(--color-muted)" },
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

const Actions = styled("div")({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: "var(--space-sm)",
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

/* ---------- header ---------- */

function Header({ p, ctx }: { p: LessonPlayer; ctx: LessonContext }) {
  const { lesson } = p;
  return (
    <header>
      <Title>{lesson.title}</Title>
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
    </header>
  );
}

function LineProgress({
  name,
  lineIndex,
  lines,
  total,
  done,
  current,
}: {
  name: string;
  lineIndex: number;
  lines: number;
  total: number;
  done: number;
  current?: number;
}) {
  return (
    <LineHead>
      <div className="row">
        <span className="name">{name}</span>
        <span className="count">
          {lines > 1 ? `Line ${lineIndex + 1} of ${lines}` : "One line"}
        </span>
      </div>
      <SegmentedProgress
        total={total}
        done={done}
        current={current}
        label={`Move ${Math.min(done + 1, total)} of ${total} in this line`}
      />
    </LineHead>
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
            <UiIcon name="check" size={16} strokeWidth={2.2} />
          </span>
          <span>
            <b>
              <Num f={f} />
            </b>{" "}
            {f.kind === "expected" ? "Right, that is the idea." : "Right."}
          </span>
        </FeedbackLine>
      );
    case "alternative":
      return (
        <FeedbackLine tone="info">
          <span className="icon">
            <QualityBadge quality="good" size={18} />
          </span>
          <span>
            <b>
              <Num f={f} /> is also good.
            </b>{" "}
            <MoveProse text={f.note} fallback={f.side} />
            <div className="more">
              This lesson follows another move. Find the one the idea describes.
            </div>
          </span>
        </FeedbackLine>
      );
    case "recallAlternative":
      return (
        <FeedbackLine tone="info">
          <span className="icon">
            <QualityBadge quality="good" size={18} />
          </span>
          <span>
            <Num f={f} /> is also playable, but the lesson played something else
            here. Try again.
          </span>
        </FeedbackLine>
      );
    case "wrong":
      return (
        <FeedbackLine tone="info" role="alert">
          <span className="icon">
            <UiIcon name="close" size={16} strokeWidth={2.2} />
          </span>
          <span>
            <b>
              Not this one: <Num f={f} />
            </b>
            <div className="more">{wrongMoveAdvice(p.arrows.length > 0)}</div>
          </span>
        </FeedbackLine>
      );
    case "recallWrong":
      return (
        <FeedbackLine tone="info" role="alert">
          <span className="icon">
            <UiIcon name="close" size={16} strokeWidth={2.2} />
          </span>
          <span>
            <b>
              Not <Num f={f} />.
            </b>{" "}
            {f.triesLeft > 0
              ? `${plural(f.triesLeft, "try", "tries")} left on this move.`
              : ""}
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
            <b>
              The move was <Num f={f} />.
            </b>{" "}
            This line comes back for review.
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
                <b>Move your {f.piece}.</b> It is marked on the board. Choose
                Show the move to see it.
              </>
            ) : (
              <>
                <b>
                  Play <Num f={f} />.
                </b>{" "}
                The green arrow shows it.
              </>
            )}
          </span>
        </FeedbackLine>
      );
    case "mistake":
      return <MistakeView f={f} p={p} />;
  }
}

function MistakeView({
  f,
  p,
}: {
  f: Extract<Feedback, { kind: "mistake" }>;
  p: LessonPlayer;
}) {
  const moves = f.mistake.refutation.map((r) => r.san);
  return (
    <Panel padding="md" role="alert" aria-live="assertive">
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
          <span>
            <Num f={f} /> is a mistake
          </span>
        </div>
        <Note style={{ color: "var(--color-ink)", fontSize: "var(--text-md)" }}>
          <MoveProse text={f.mistake.why} fallback={f.side} />
        </Note>
        <Moves>
          <span className="lbl">
            {f.stage === "playing"
              ? `How it is punished, move ${Math.max(f.shown, 1)} of ${moves.length}`
              : "How it is punished"}
          </span>
          <MoveSequence
            moves={moves.slice(
              0,
              Math.max(f.shown, f.stage === "back" ? moves.length : 0)
            )}
            startPly={f.startPly}
            wrap
          />
        </Moves>
        {f.stage === "back" && (
          <Actions>
            <span
              style={{
                fontSize: "var(--text-sm)",
                color: "var(--color-ink-2)",
              }}
            >
              Back to the position. Find a better move.
            </span>
            <Button
              variant="text"
              size="small"
              onClick={p.actions.replayMistake}
            >
              Watch again
            </Button>
          </Actions>
        )}
      </Stack>
    </Panel>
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
  const { lesson, player, guidedLine: line, view, shownStep } = p;
  const side = lesson.side === "white" ? "w" : "b";
  const lineDone = player.status === "lineDone";
  const lastLine = player.lineIndex === lesson.lines.length - 1;
  const played = line.steps.slice(0, player.stepIndex).map((s) => s.san);
  const startPly = line.steps[0] ? plyOfFen(line.steps[0].fen) : 0;
  const viewing = view !== null && shownStep;
  const learnerTurn = player.status === "learner" && !viewing;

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
          <Button variant="text" size="small" onClick={p.actions.goLive}>
            Back to the game
          </Button>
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
  } else if (lineDone) {
    const errors = player.results[player.results.length - 1]?.errors ?? 0;
    body = (
      <Panel tone="tint" padding="md">
        <Stack>
          <H2>{lastLine ? "Last line played" : "Line played"}</H2>
          <Note style={{ color: "inherit" }}>
            {errors === 0
              ? "No errors on the way. "
              : `${plural(errors, "error")} on the way. `}
            {lastLine
              ? "Next, the takeaways and a short quiz from memory."
              : `Next line: ${lesson.lines[player.lineIndex + 1].title}.`}
          </Note>
          <Actions>
            <Button
              variant="contained"
              data-learn-primary=""
              onClick={p.actions.continueLine}
            >
              {lastLine ? "See the takeaways" : "Next line"}
              <KeyHint keys={["Enter"]} tone="onAccent" />
            </Button>
          </Actions>
        </Stack>
      </Panel>
    );
  } else if (shownStep) {
    body = (
      <Stack>
        <Prompt>
          <span className="who">
            <SideTile side={side} />
            {learnerTurn
              ? `Your move as ${sideWord(side)}`
              : `${sideWord(side === "w" ? "b" : "w")} is thinking`}
          </span>
        </Prompt>
        <Idea aria-live="polite">
          <MoveProse
            text={shownStep.text}
            fen={shownStep.fen}
            fallback={side}
          />
        </Idea>
      </Stack>
    );
  }

  return (
    <>
      <LineProgress
        name={line.title}
        lineIndex={player.lineIndex}
        lines={lesson.lines.length}
        total={line.steps.length}
        done={player.stepIndex}
        current={view ?? undefined}
      />
      {p.reply && !viewing && !lineDone && (
        <Reply aria-live="polite">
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
      {player.lineIndex === 0 && player.stepIndex === 0 && !p.resumed && (
        <Intro>
          <MoveProse text={lesson.goal} fallback={side} />
        </Intro>
      )}
      {p.resumed && !viewing && !lineDone && (
        <Resumed>
          <span>Picked up where you stopped.</span>
          <Button variant="text" size="small" onClick={p.actions.restartLesson}>
            Start over
          </Button>
        </Resumed>
      )}
      {body}
      {feedbackHere && !viewing && p.feedback && !lineDone && (
        <div role="status">
          <FeedbackView f={p.feedback} p={p} />
        </div>
      )}
      <Toolbar aria-label="Lesson controls">
        <NavButton
          label="Previous move"
          icon="chevronLeft"
          shortcut="ArrowLeft"
          onClick={p.actions.back}
          disabled={p.busy || (view ?? player.stepIndex) <= 0}
        />
        <NavButton
          label="Next move"
          icon="chevronRight"
          shortcut="ArrowRight"
          onClick={p.actions.forward}
          disabled={p.busy || view === null}
        />
        <span className="grow" />
        <Button
          variant="outlined"
          onClick={p.actions.hint}
          disabled={!learnerTurn || p.busy}
          startIcon={<UiIcon name="bulb" size={17} />}
        >
          {p.hint === 0 ? "Hint" : p.hint === 1 ? "Show the move" : "Shown"}
          <KeyHint keys={["H"]} />
        </Button>
        <NavButton
          label="Restart this line"
          icon="undo"
          onClick={p.actions.restart}
          disabled={p.busy || (player.stepIndex === 0 && !lineDone)}
        />
      </Toolbar>
      {played.length > 0 && (
        <Moves>
          <span className="lbl">
            Moves of this line. Select one to see its idea again.
          </span>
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
    </>
  );
}

/* ---------- takeaways ---------- */

function SummaryView({ p, ctx }: { p: LessonPlayer; ctx: LessonContext }) {
  const { lesson, player } = p;
  const errors = player.results.reduce((n, r) => n + r.errors, 0);
  const recallCount = (
    lesson.recall.length ? lesson.recall : lesson.lines.map((l) => l.id)
  ).length;
  return (
    <>
      <Stack>
        <div>
          <StatusChip
            variant="ok"
            icon="check"
            label={
              errors === 0
                ? "Lesson done, no errors"
                : `Lesson done, ${plural(errors, "error")}`
            }
          />
        </div>
        <Note>
          <MoveProse
            text={lesson.goal}
            fallback={lesson.side === "white" ? "w" : "b"}
          />
        </Note>
      </Stack>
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
      <Panel tone="tint" padding="md">
        <Stack>
          <H2>Now from memory</H2>
          <Note style={{ color: "inherit" }}>
            Replay {recallCount === 1 ? "the line" : `the ${recallCount} lines`}{" "}
            without the text. A line you miss comes back for review tomorrow.
          </Note>
          <Actions>
            <Button
              variant="contained"
              data-learn-primary=""
              onClick={p.actions.beginRecall}
            >
              Start the quiz
              <KeyHint keys={["Enter"]} tone="onAccent" />
            </Button>
            <Button
              variant="text"
              component={NextLink}
              href={ctx.course ? courseHref(ctx.course.id) : "/learn"}
            >
              Later
            </Button>
          </Actions>
        </Stack>
      </Panel>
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
  const { lesson, recall, quizLine } = p;
  if (!recall || !quizLine) return null;
  const side = lesson.side === "white" ? "w" : "b";
  const lineDone = recall.status === "lineDone";
  const last = recall.lineIndex === recall.lineIds.length - 1;
  const moves = learnerMoves(lesson, quizLine);
  return (
    <>
      <LineProgress
        name={quizLine.title}
        lineIndex={recall.lineIndex}
        lines={recall.lineIds.length}
        total={quizLine.steps.length}
        done={recall.stepIndex}
      />
      {lineDone ? (
        <Panel tone="tint" padding="md">
          <Stack>
            <H2>{recall.errors === 0 ? "Line remembered" : "Line finished"}</H2>
            <Note style={{ color: "inherit" }}>
              {recall.errors === 0
                ? "Every move from memory."
                : `${plural(recall.errors, "error")}. It comes back for review.`}
            </Note>
            <Actions>
              <Button
                variant="contained"
                data-learn-primary=""
                onClick={p.actions.continueRecall}
              >
                {last ? "See the result" : "Next line"}
                <KeyHint keys={["Enter"]} tone="onAccent" />
              </Button>
            </Actions>
          </Stack>
        </Panel>
      ) : (
        <Stack>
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
                ? "No errors"
                : plural(recall.errors, "error")}
            </span>
          </Prompt>
          <Idea>
            Play the {plural(moves, "move")} of this line from memory. No text,
            no arrows. Two misses on one move and it is shown.
          </Idea>
        </Stack>
      )}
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
}: {
  p: LessonPlayer;
  ctx: LessonContext;
  /** The page shows LessonFeedback elsewhere (phones). */
  feedbackOutside?: boolean;
}) {
  return (
    <Root>
      <Header p={p} ctx={ctx} />
      {p.phase === "guided" && (
        <GuidedView p={p} feedbackHere={!feedbackOutside} />
      )}
      {p.phase === "summary" && <SummaryView p={p} ctx={ctx} />}
      {p.phase === "recall" && (
        <RecallView p={p} feedbackHere={!feedbackOutside} />
      )}
      {p.phase === "result" && <RecallResult p={p} ctx={ctx} />}
    </Root>
  );
}
