import { Box, Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { useState, type ElementType, type ReactNode } from "react";
import {
  Card,
  KeyHint,
  MoveSequence,
  MoveText,
  type MoveTextProps,
  ResultBadge,
  StickyActionBar,
  UiIcon,
} from "@/components/ui";
import { assetPath } from "@/lib/assetPath";
import { board } from "@/theme/tokens";
import {
  dueLabel,
  isDisplayTheme,
  isMistakePuzzle,
  themeDescription,
  themeName,
  type Puzzle,
} from "@/lib/puzzles";
import { formatGameDate, parsePgnDate } from "@/sections/games/gameSummary";
import { puzzleAnalysisLink } from "./analysisLink";
import type { PuzzlePlayer } from "./usePuzzlePlayer";

const NoWrapMove = (props: MoveTextProps) => (
  <span style={{ whiteSpace: "nowrap" }}>
    <MoveText {...props} />
  </span>
);

const WarnBadge = styled("span")({
  display: "inline-grid",
  placeItems: "center",
  flex: "none",
  width: 40,
  height: 40,
  boxSizing: "border-box",
  borderRadius: "var(--radius-sm)",
  background:
    "color-mix(in oklch, var(--color-warning) 22%, var(--color-surface))",
  boxShadow: "inset 0 0 0 2px var(--color-warning)",
  color: "var(--color-ink)",
  fontFamily: "var(--font-display)",
  fontSize: "var(--text-xl)",
  fontWeight: 800,
  lineHeight: 1,
  userSelect: "none",
});

const SIDE_NAME = { w: "White", b: "Black" } as const;

const Title = styled("h2")({
  margin: 0,
  display: "flex",
  alignItems: "center",
  gap: "var(--space-sm)",
  fontFamily: "var(--font-display)",
  fontSize: "var(--text-xl)",
  fontWeight: "var(--title-weight)",
  lineHeight: 1.2,
  letterSpacing: "var(--tracking-head)",
  color: "var(--color-ink)",
});

const Text = styled("p")({
  margin: "var(--space-xs) 0 0",
  fontSize: "var(--text-md)",
  lineHeight: 1.55,
  color: "var(--color-ink-2)",
  textWrap: "pretty",
});

const Muted = styled("p")({
  margin: 0,
  fontSize: "var(--text-sm)",
  lineHeight: 1.5,
  color: "var(--color-muted)",
});

const Mark = styled("span")({
  display: "inline-grid",
  placeItems: "center",
  width: 40,
  height: 40,
  flex: "none",
  borderRadius: "var(--radius-control)",
  background: "var(--color-paper-2)",
  "& img": { width: 32, height: 32 },
});

/** Opacity-only entrance for a new status, none with reduced motion. */
const Status = styled("div")({
  "@keyframes puzzleStatusIn": {
    from: { opacity: 0, transform: "translateY(4px)" },
    to: { opacity: 1, transform: "none" },
  },
  animation: "puzzleStatusIn var(--dur-short, 180ms) var(--ease-out, ease-out)",
  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
});

const ThemeButton = styled("button")({
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  minHeight: 44,
  padding: "0 16px",
  border: "none",
  borderRadius: "var(--radius-control)",
  background: "var(--color-paper-2)",
  color: "var(--color-ink-2)",
  font: "inherit",
  fontSize: "var(--text-sm)",
  fontWeight: 500,
  cursor: "pointer",
  transition:
    "background-color var(--dur-micro) var(--ease-out), color var(--dur-micro) var(--ease-out)",
  "&:hover": { background: "var(--color-paper-3)", color: "var(--color-ink)" },
  "&:active": { transform: "translateY(1px)" },
  "&:focus-visible": {
    outline: "2px solid var(--color-accent)",
    outlineOffset: 2,
  },
  "&[aria-expanded='true']": {
    background: "var(--color-accent-soft)",
    color: "var(--color-accent-soft-ink)",
  },
  "@media (prefers-reduced-motion: reduce)": {
    transition: "none",
    "&:active": { transform: "none" },
  },
});

const StepButton = styled("button")({
  display: "inline-flex",
  alignItems: "center",
  minHeight: 44,
  padding: "0 12px",
  border: "none",
  borderRadius: "var(--radius-control)",
  background: "transparent",
  color: "var(--color-ink-2)",
  font: "inherit",
  fontSize: "var(--text-sm)",
  fontWeight: 500,
  cursor: "pointer",
  transition: "background-color var(--dur-micro) var(--ease-out)",
  "& > span": { marginLeft: 6 },
  "&:hover": { background: "var(--color-paper-2)", color: "var(--color-ink)" },
  "&:active": { background: "var(--color-paper-3)" },
  "&:focus-visible": {
    outline: "2px solid var(--color-accent)",
    outlineOffset: 1,
  },
  "&:disabled": { opacity: 0.45, cursor: "default", background: "transparent" },
  "@media (prefers-reduced-motion: reduce)": { transition: "none" },
});

const SideMark = ({ side }: { side: "w" | "b" }) => (
  <Mark aria-hidden>
    {/* eslint-disable-next-line @next/next/no-img-element -- static export, a tiny local SVG */}
    <img
      src={assetPath(`/piece/${board.figurineSet}/${side}K.svg`)}
      alt=""
      draggable={false}
    />
  </Mark>
);

const lastOpponentMove = (player: PuzzlePlayer) => {
  const sol = player.solution;
  const step = player.pstate?.step ?? 1;
  if (!sol || step < 1) return undefined;
  const index = step - 1;
  const ply = sol.startPly + index;
  return { san: sol.san[index], side: ply % 2 === 0 ? "w" : "b" } as const;
};

const gameLine = (puzzle: Puzzle) => {
  if (!isMistakePuzzle(puzzle)) return null;
  const date = formatGameDate(parsePgnDate(puzzle.date), new Date());
  return `From your game against ${puzzle.opponent}${
    puzzle.date ? `, ${date}` : ""
  }`;
};

/* ---------- the status while solving ---------- */

function SolvingStatus({
  player,
  compact = false,
}: {
  player: PuzzlePlayer;
  compact?: boolean;
}) {
  const { puzzle, phase, feedback, userColor, outcome } = player;
  if (!puzzle) return null;
  const opponent = userColor === "w" ? "b" : "w";
  const last = lastOpponentMove(player);
  const mine = isMistakePuzzle(puzzle) ? puzzle : undefined;

  if (phase === "intro") {
    return (
      <Status key="intro">
        <Title>
          <SideMark side={userColor} />
          You play {SIDE_NAME[userColor]}
        </Title>
        <Text>
          {SIDE_NAME[opponent]} moves first. Watch the move, then find the best
          reply.
        </Text>
      </Status>
    );
  }

  if (feedback?.kind === "wrong") {
    const counts = outcome?.failure === "wrong";
    return (
      <Status key={`wrong-${feedback.san}-${player.pstate?.mistakes}`}>
        <Title>
          <ResultBadge
            className="oc-pop"
            outcome="loss"
            size={compact ? 32 : 40}
          />
          Not this one
        </Title>
        <Text>
          <NoWrapMove san={feedback.san} side={userColor} /> does not work here.
          {compact && counts
            ? " Counts as a miss."
            : " Try again or show the solution."}
        </Text>
        {!compact && counts && (
          <Muted sx={{ marginTop: "var(--space-xs)" }}>
            {player.card
              ? "This review counts as missed."
              : "Counts as missed, comes back for review."}
          </Muted>
        )}
      </Status>
    );
  }

  if (feedback?.kind === "correct" && !player.pstate?.solved) {
    return (
      <Status key={`ok-${player.pstate?.step}`}>
        <Title>
          <ResultBadge className="oc-pop" outcome="win" size={40} />
          {phase === "replay" ? "Right" : "Right, keep going"}
        </Title>
        <Text>
          <NoWrapMove san={feedback.san} side={userColor} /> was the move.
          {phase === "solving" && last && (
            <>
              {" "}
              {SIDE_NAME[opponent]} answered{" "}
              <NoWrapMove san={last.san} side={last.side} />. Find the next one.
            </>
          )}
        </Text>
      </Status>
    );
  }

  return (
    <Status key="solve">
      <Title>
        <SideMark side={userColor} />
        Your move
      </Title>
      {mine ? (
        <Text>
          You played <NoWrapMove san={mine.playedSan} side={mine.ownerSide} />{" "}
          here, a {mine.classification}. Find the better move for{" "}
          {SIDE_NAME[userColor]}.
        </Text>
      ) : (
        <Text>
          {last && phase !== "replay" ? (
            <>
              {SIDE_NAME[opponent]} played{" "}
              <NoWrapMove san={last.san} side={last.side} />. Find the best move
              for {SIDE_NAME[userColor]}.
            </>
          ) : (
            <>Find the best move for {SIDE_NAME[userColor]}.</>
          )}
        </Text>
      )}
      {player.hintLevel > 0 && (
        <Muted sx={{ marginTop: "var(--space-xs)" }}>
          {player.hintLevel === 1 && compact
            ? "The ringed piece moves. A hint counts as a miss."
            : player.hintLevel === 1
              ? "The ringed piece moves. Choose Show the move to see where. A hint counts the puzzle as missed, so it comes back for review."
              : "The arrow shows the move."}
        </Muted>
      )}
    </Status>
  );
}

/* ---------- after the puzzle ---------- */

const FAILURE_TEXT = {
  wrong: "Missed",
  hint: "Solved with a hint",
  solution: "Solution shown",
} as const;

function ResultStatus({
  player,
  meta,
  compact = false,
  more,
}: {
  player: PuzzlePlayer;
  meta?: string | null;
  /** Phones: one header row and one short line; the rest goes behind More. */
  compact?: boolean;
  more?: ReactNode;
}) {
  const { outcome, puzzle, card } = player;
  if (!outcome || !puzzle) return null;
  const recorded = outcome.recorded;
  const mine = isMistakePuzzle(puzzle);
  const shown = player.revealed || outcome.failure === "solution";
  const title = outcome.solved
    ? "Solved"
    : shown
      ? outcome.failure === "wrong"
        ? "Missed"
        : "Solution shown"
      : outcome.failure === "wrong"
        ? "Solved after a miss"
        : FAILURE_TEXT[outcome.failure ?? "wrong"];

  const stored = player.solution?.san[(player.solution?.puzzleLength ?? 0) - 1];
  const played = player.feedback?.kind === "correct" ? player.feedback.san : "";
  const altMate =
    outcome.solved && stored && played.endsWith("#") && played !== stored
      ? { san: played, stored }
      : undefined;

  let change: number | undefined;
  let rating = "";
  if (!recorded) rating = "Saving";
  else if (recorded.rated && recorded.delta !== undefined)
    change = Math.round(recorded.delta);
  else if (mine) rating = "Puzzles from your games are not rated.";
  else if (card) rating = "Reviews are not rated; only the first try counts.";
  else rating = "Not rated: you had tried this puzzle before.";

  const missed = !outcome.solved;
  let next = "";
  if (recorded?.queued && recorded.card) {
    next = `This puzzle comes back ${dueLabel(new Date(recorded.card.due), new Date())}.`;
  } else if (recorded && card && outcome.solved) {
    next = "It has stuck: no more reviews.";
  }
  const why = missed
    ? shown
      ? "You saw the solution, so it counts as a miss. Step through it below, or go to the next puzzle."
      : "Counts as a miss."
    : "";

  const changeText =
    change === undefined
      ? ""
      : change > 0
        ? `+${change}`
        : change < 0
          ? `\u2212${Math.abs(change)}`
          : "0";
  const changeColor =
    change === undefined
      ? undefined
      : change > 0
        ? "var(--color-success)"
        : change < 0
          ? "var(--color-error)"
          : "var(--color-ink)";

  if (compact) {
    const line = rating || (missed ? "Counts as a miss." : "");
    return (
      <Status key="result">
        <Box
          sx={{ display: "flex", alignItems: "center", gap: "var(--space-sm)" }}
        >
          {outcome.solved ? (
            <ResultBadge className="oc-pop" outcome="win" size={36} />
          ) : shown ? (
            <ResultBadge className="oc-pop" outcome="loss" size={36} />
          ) : (
            <WarnBadge aria-label="Counts as a miss">!</WarnBadge>
          )}
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Title as="div" sx={{ fontSize: "var(--text-lg)" }}>
              {title}
            </Title>
          </Box>
          {change !== undefined && (
            <Box sx={{ textAlign: "right", flex: "none" }}>
              <Box
                component="span"
                sx={{
                  display: "block",
                  fontFamily: "var(--font-body)",
                  fontSize: "var(--text-xl)",
                  fontWeight: 600,
                  lineHeight: 1,
                  fontVariantNumeric: "tabular-nums lining-nums",
                  color: changeColor,
                }}
              >
                {changeText}
              </Box>
            </Box>
          )}
        </Box>
        {(line || next) && (
          <Text sx={{ fontSize: "var(--text-sm)", lineHeight: 1.4 }}>
            {line}
            {line && next ? " " : ""}
            {next}
          </Text>
        )}
        {altMate && (
          <Muted sx={{ marginTop: "var(--space-xs)" }}>
            Your <NoWrapMove san={altMate.san} side={player.userColor} /> mates
            too; the stored line ends with{" "}
            <NoWrapMove san={altMate.stored} side={player.userColor} />.
          </Muted>
        )}
        {more}
      </Status>
    );
  }

  return (
    <Status key="result">
      <Box
        sx={{ display: "flex", alignItems: "center", gap: "var(--space-sm)" }}
      >
        {outcome.solved ? (
          <ResultBadge className="oc-pop" outcome="win" size={40} />
        ) : shown ? (
          <ResultBadge className="oc-pop" outcome="loss" size={40} />
        ) : (
          <WarnBadge aria-label="Counts as a miss">!</WarnBadge>
        )}
        <Box sx={{ minWidth: 0 }}>
          <Title as="div">{title}</Title>
          {meta && (
            <Muted as="span" sx={{ display: "block", marginTop: "2px" }}>
              {meta}
            </Muted>
          )}
        </Box>
      </Box>
      {change !== undefined && (
        <Box
          sx={{
            marginTop: "var(--space-sm)",
            display: "flex",
            alignItems: "baseline",
            gap: "var(--space-sm)",
          }}
        >
          <Box
            component="span"
            sx={{
              fontFamily: "var(--font-body)",
              fontSize: "var(--text-2xl)",
              fontWeight: 600,
              lineHeight: 1,
              fontVariantNumeric: "tabular-nums lining-nums",
              color: changeColor,
            }}
          >
            {changeText}
          </Box>
          <Box
            component="span"
            sx={{ fontSize: "var(--text-md)", color: "var(--color-ink-2)" }}
          >
            rating, now {Math.round(recorded?.after ?? 0)}
          </Box>
        </Box>
      )}
      <Text>
        {rating || why}
        {rating && why ? " " : ""}
        {next && (rating || why ? " " : "")}
        {next}
      </Text>
      {altMate && (
        <Muted sx={{ marginTop: "var(--space-xs)" }}>
          Your <NoWrapMove san={altMate.san} side={player.userColor} /> mates
          too; the stored line ends with{" "}
          <NoWrapMove san={altMate.stored} side={player.userColor} />.
        </Muted>
      )}
    </Status>
  );
}

function Themes({ puzzle }: { puzzle: Puzzle }) {
  const [open, setOpen] = useState<string>();
  const themes = puzzle.themes.filter(isDisplayTheme);
  if (!themes.length) return null;
  return (
    <Box>
      <Box
        role="group"
        aria-label="Themes"
        sx={{ display: "flex", flexWrap: "wrap", gap: "var(--space-xs)" }}
      >
        {themes.map((t) => (
          <ThemeButton
            key={t}
            type="button"
            aria-expanded={open === t}
            aria-controls="puzzle-theme-note"
            onClick={() => setOpen((o) => (o === t ? undefined : t))}
          >
            {themeName(t)}
            <UiIcon name="info" size={14} />
          </ThemeButton>
        ))}
      </Box>
      <Muted
        id="puzzle-theme-note"
        aria-live="polite"
        sx={{
          marginTop: open ? "var(--space-sm)" : 0,
          color: "var(--color-ink-2)",
        }}
      >
        {open ? themeDescription(open) : ""}
      </Muted>
    </Box>
  );
}

function Solution({ player }: { player: PuzzlePlayer }) {
  const { solution, shownIndex, viewMove } = player;
  if (!solution || !solution.san.length) return null;
  const last = solution.san.length - 1;
  const continuation = solution.san.length > solution.puzzleLength;
  return (
    <Box>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "var(--space-sm)",
          marginBottom: "var(--space-2xs)",
        }}
      >
        <Muted id="puzzle-solution-label" sx={{ fontWeight: 500 }}>
          Solution
        </Muted>
        <Box sx={{ display: "flex", gap: "var(--space-3xs)" }}>
          <StepButton
            type="button"
            aria-label="Previous move"
            disabled={shownIndex < 0}
            onClick={() => viewMove(shownIndex - 1)}
          >
            Back
            <KeyHint keys={["\u2190"]} tone="subtle" />
          </StepButton>
          <StepButton
            type="button"
            aria-label="Next move"
            disabled={shownIndex >= last}
            onClick={() => viewMove(shownIndex + 1)}
          >
            Forward
            <KeyHint keys={["\u2192"]} tone="subtle" />
          </StepButton>
        </Box>
      </Box>
      <Box
        aria-labelledby="puzzle-solution-label"
        sx={{
          fontSize: "var(--text-md)",
          "& button": { minHeight: 44 },
          // The move on the board gets the green tint.
          [`& .step:nth-of-type(${shownIndex + 1}) button`]: {
            background: "var(--color-accent-soft)",
            color: "var(--color-accent-soft-ink)",
          },
        }}
      >
        <MoveSequence
          moves={solution.san}
          startPly={solution.startPly}
          onMoveClick={viewMove}
          clickable="all"
          wrap
          emphasizeFirst={false}
        />
      </Box>
      {continuation && (
        <Muted sx={{ marginTop: "var(--space-2xs)" }}>
          After your move, the engine&apos;s best line.
        </Muted>
      )}
    </Box>
  );
}

/* ---------- the panel ---------- */

export interface PuzzlePanelProps {
  player: PuzzlePlayer;
  /** Phones: a compact result with the extras behind "More". */
  compact?: boolean;
}

export function PuzzlePanel({ player, compact = false }: PuzzlePanelProps) {
  const { puzzle, phase } = player;
  const [copied, setCopied] = useState(false);
  const [moreFor, setMoreFor] = useState<string>();
  if (!puzzle) return null;
  const done = phase === "done";
  const mine = isMistakePuzzle(puzzle) ? puzzle : undefined;
  const meta = mine
    ? gameLine(puzzle)
    : `Puzzle rated ${puzzle.rating}${player.card ? ", due for review" : ""}`;

  const copyFen = async () => {
    try {
      await navigator.clipboard.writeText(puzzle.fen);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const extras = done ? (
    <>
      {compact && meta && (
        <Muted sx={{ marginTop: "var(--space-xs)" }}>{meta}</Muted>
      )}
      <Box
        sx={{
          marginTop: "var(--space-md)",
          display: "flex",
          flexWrap: "wrap",
          gap: "var(--space-xs)",
        }}
      >
        <Button
          variant="outlined"
          component={NextLink as ElementType}
          {...({
            href: mine
              ? `/analysis?gameId=${mine.gameId}`
              : puzzleAnalysisLink(puzzle),
          } as { href: string })}
          startIcon={<UiIcon name="analysis" size={18} />}
        >
          {mine ? "Open the game in analysis" : "Open in analysis"}
        </Button>
        {!mine && (
          <Button variant="text" onClick={copyFen}>
            {copied ? "FEN copied" : "Copy FEN"}
          </Button>
        )}
      </Box>
      <Box
        sx={{
          marginTop: "var(--space-lg)",
          display: "grid",
          gap: "var(--space-md)",
        }}
      >
        <Solution player={player} />
        <Themes puzzle={puzzle} />
      </Box>
    </>
  ) : null;
  const moreOpen = moreFor === puzzle.id;
  const more = compact ? (
    <>
      <Button
        variant="text"
        size="small"
        aria-expanded={moreOpen}
        aria-controls="puzzle-more"
        onClick={() => setMoreFor(moreOpen ? undefined : puzzle.id)}
        endIcon={<UiIcon name="chevronDown" size={16} />}
        sx={{
          marginTop: "var(--space-2xs)",
          marginLeft: "calc(-1 * var(--space-sm))",
        }}
      >
        {moreOpen ? "Less" : "More: solution, analysis"}
      </Button>
      <Box id="puzzle-more" hidden={!moreOpen}>
        {moreOpen && extras}
      </Box>
    </>
  ) : undefined;

  return (
    <Box>
      <Card
        as="section"
        padding={compact ? "sm" : "md"}
        aria-label="Puzzle status"
      >
        <Box
          role="status"
          aria-live="polite"
          data-puzzle-id={puzzle.id}
          data-phase={phase}
          sx={{ minHeight: compact ? 0 : 96 }}
        >
          {done ? (
            <ResultStatus
              player={player}
              meta={meta}
              compact={compact}
              more={more}
            />
          ) : (
            <>
              <SolvingStatus player={player} compact={compact} />
              {!compact && (
                <Muted sx={{ marginTop: "var(--space-sm)" }}>{meta}</Muted>
              )}
            </>
          )}
        </Box>
        {done && !compact && extras}
      </Card>
    </Box>
  );
}

const Caption = ({ children }: { children: ReactNode }) => (
  <Box
    component="small"
    sx={{
      display: "block",
      fontSize: "var(--text-xs)",
      fontWeight: 600,
      lineHeight: 1.2,
      opacity: 0.8,
    }}
  >
    {children}
  </Box>
);
const Label = ({
  children,
  caption,
}: {
  children: ReactNode;
  caption?: string;
}) => (
  <Box
    component="span"
    sx={{ display: "block", textAlign: "center", lineHeight: 1.15 }}
  >
    {children}
    {caption && <Caption>{caption}</Caption>}
  </Box>
);

export interface PuzzleActionsProps {
  player: PuzzlePlayer;
  showKeys?: boolean;
  /** Phones: dock above the tab bar instead of sitting in the flow. */
  docked?: boolean;
}

/** Hint and Show solution while solving; Next puzzle afterwards. */
export function PuzzleActions({
  player,
  showKeys = true,
  docked = false,
}: PuzzleActionsProps) {
  const { puzzle, phase } = player;
  if (!puzzle) return null;
  const done = phase === "done";
  const missed = !!player.outcome?.failure;
  const waiting = !done && phase !== "solving";
  const actions: ReactNode = waiting ? (
    <Box
      role="status"
      sx={{
        minHeight: 60,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "var(--space-xs)",
        fontSize: "var(--text-md)",
        fontWeight: 600,
        color: "var(--color-ink-2)",
      }}
    >
      {phase === "intro" ? "The opponent is moving…" : "Playing the solution…"}
    </Box>
  ) : !done ? (
    <>
      <Button
        variant="outlined"
        size="hero"
        onClick={player.hint}
        startIcon={<UiIcon name="bulb" size={20} />}
      >
        <Label caption={docked && !missed ? "counts as a miss" : undefined}>
          {player.hintLevel === 0 ? "Hint" : "Show the move"}
          {showKeys && <KeyHint keys={["H"]} tone="subtle" />}
        </Label>
      </Button>
      <Button
        variant="text"
        size="hero"
        onClick={player.showSolution}
        startIcon={<UiIcon name="eye" size={20} />}
      >
        <Label
          caption={
            docked
              ? missed
                ? "already a miss"
                : "counts as a miss"
              : undefined
          }
        >
          Show solution
          {showKeys && <KeyHint keys={["S"]} tone="subtle" />}
        </Label>
      </Button>
    </>
  ) : (
    <Button
      variant="contained"
      size="hero"
      onClick={() => void player.next()}
      data-next="true"
      autoFocus
    >
      Next puzzle
      {showKeys && <KeyHint keys={["Enter"]} tone="onAccent" />}
    </Button>
  );
  return docked ? (
    <StickyActionBar label="Puzzle actions">{actions}</StickyActionBar>
  ) : (
    <Box
      role="group"
      aria-label="Puzzle actions"
      sx={{
        display: "flex",
        flexWrap: "wrap",
        gap: "var(--space-sm)",
        "& > .MuiButton-root": {
          flex: "1 1 0",
          minWidth: 150,
        },
      }}
    >
      {actions}
      {!waiting && !done && (
        <Box
          component="small"
          sx={{
            flexBasis: "100%",
            fontSize: "var(--text-xs)",
            color: "var(--color-muted)",
            textAlign: "center",
          }}
        >
          {missed
            ? "Already counted as a miss."
            : "A hint or the solution counts as a miss."}
        </Box>
      )}
    </Box>
  );
}
