import { Box, Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import { useState } from "react";
import {
  KeyHint,
  MoveSequence,
  MoveText,
  TextLink,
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

const SIDE_NAME = { w: "White", b: "Black" } as const;

const Title = styled("h2")({
  margin: 0,
  display: "flex",
  alignItems: "center",
  gap: "var(--space-sm)",
  fontFamily: "var(--font-display)",
  fontSize: "var(--text-xl)",
  fontWeight: 600,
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

const Mark = styled("span", {
  shouldForwardProp: (p) => p !== "tone",
})<{ tone: "ok" | "bad" | "side" }>(({ tone }) => ({
  display: "inline-grid",
  placeItems: "center",
  width: 32,
  height: 32,
  flex: "none",
  borderRadius: "var(--radius-pill)",
  background:
    tone === "ok"
      ? "var(--color-accent-soft)"
      : tone === "bad"
        ? "var(--color-error-soft)"
        : "var(--color-paper-2)",
  color:
    tone === "ok"
      ? "var(--color-accent-soft-ink)"
      : tone === "bad"
        ? "var(--color-error-soft-ink)"
        : "var(--color-ink)",
  "& img": { width: 26, height: 26 },
}));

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
  height: 30,
  padding: "0 12px",
  border: "none",
  borderRadius: "var(--radius-pill)",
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
  height: 32,
  padding: "0 8px",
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
  <Mark tone="side" aria-hidden>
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

function SolvingStatus({ player }: { player: PuzzlePlayer }) {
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
    return (
      <Status key={`wrong-${feedback.san}-${player.pstate?.mistakes}`}>
        <Title>
          <Mark tone="bad">
            <UiIcon name="close" size={16} title="Wrong move" />
          </Mark>
          Not this one
        </Title>
        <Text>
          <MoveText san={feedback.san} side={userColor} /> does not work here.
          The piece went back, so try again or show the solution.
        </Text>
        {outcome?.failure === "wrong" && (
          <Muted sx={{ marginTop: "var(--space-xs)" }}>
            {player.card
              ? "This review counts as missed."
              : "This puzzle counts as missed and comes back for review."}
          </Muted>
        )}
      </Status>
    );
  }

  if (feedback?.kind === "correct" && !player.pstate?.solved) {
    return (
      <Status key={`ok-${player.pstate?.step}`}>
        <Title>
          <Mark tone="ok">
            <UiIcon name="check" size={16} title="Right move" />
          </Mark>
          {phase === "replay" ? "Right" : "Right, keep going"}
        </Title>
        <Text>
          <MoveText san={feedback.san} side={userColor} /> was the move.
          {phase === "solving" && last && (
            <>
              {" "}
              {SIDE_NAME[opponent]} answered{" "}
              <MoveText san={last.san} side={last.side} />. Find the next one.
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
          You played <MoveText san={mine.playedSan} side={mine.ownerSide} />{" "}
          here, a {mine.classification}. Find the better move for{" "}
          {SIDE_NAME[userColor]}.
        </Text>
      ) : (
        <Text>
          {last && phase !== "replay" ? (
            <>
              {SIDE_NAME[opponent]} played{" "}
              <MoveText san={last.san} side={last.side} />. Find the best move
              for {SIDE_NAME[userColor]}.
            </>
          ) : (
            <>Find the best move for {SIDE_NAME[userColor]}.</>
          )}
        </Text>
      )}
      {player.hintLevel > 0 && (
        <Muted sx={{ marginTop: "var(--space-xs)" }}>
          {player.hintLevel === 1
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

function ResultStatus({ player }: { player: PuzzlePlayer }) {
  const { outcome, puzzle, card } = player;
  if (!outcome || !puzzle) return null;
  const recorded = outcome.recorded;
  const mine = isMistakePuzzle(puzzle);
  const title = outcome.solved
    ? "Solved"
    : player.revealed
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

  let rating: string;
  if (!recorded) rating = "Saving";
  else if (recorded.rated && recorded.delta !== undefined) {
    const d = Math.round(recorded.delta);
    rating = `Rating ${d >= 0 ? "+" : "−"}${Math.abs(d)}, now ${Math.round(
      recorded.after ?? 0
    )}.`;
  } else if (mine) rating = "Puzzles from your games are not rated.";
  else if (card) rating = "Reviews are not rated; only the first try counts.";
  else rating = "Not rated: you had tried this puzzle before.";

  let next = "";
  if (recorded?.queued && recorded.card) {
    next = ` It comes back ${dueLabel(new Date(recorded.card.due), new Date())}.`;
  } else if (recorded && card && outcome.solved) {
    next = " It has stuck: no more reviews.";
  }

  return (
    <Status key="result">
      <Title>
        <Mark tone={outcome.solved ? "ok" : "bad"}>
          <UiIcon
            name={outcome.solved ? "check" : "close"}
            size={16}
            title={outcome.solved ? "Solved" : "Missed"}
          />
        </Mark>
        {title}
      </Title>
      <Text>
        {rating}
        {next}
      </Text>
      {altMate && (
        <Muted sx={{ marginTop: "var(--space-xs)" }}>
          Your <MoveText san={altMate.san} side={player.userColor} /> mates too;
          the stored line ends with{" "}
          <MoveText san={altMate.stored} side={player.userColor} />.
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
  /** Wide layout: shortcuts are shown next to the buttons. */
  showKeys?: boolean;
}

export function PuzzlePanel({ player, showKeys = true }: PuzzlePanelProps) {
  const { puzzle, phase } = player;
  const [copied, setCopied] = useState(false);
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

  return (
    <Box sx={{ display: "grid", gap: "var(--space-lg)" }}>
      <Box
        role="status"
        aria-live="polite"
        data-puzzle-id={puzzle.id}
        data-phase={phase}
        sx={{ minHeight: 112 }}
      >
        {done ? (
          <ResultStatus player={player} />
        ) : (
          <SolvingStatus player={player} />
        )}
        <Muted sx={{ marginTop: "var(--space-sm)" }}>{meta}</Muted>
      </Box>

      {!done ? (
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: "var(--space-xs)" }}>
          <Button
            variant="outlined"
            onClick={player.hint}
            disabled={phase !== "solving"}
            startIcon={<UiIcon name="bulb" size={16} />}
          >
            {player.hintLevel === 0 ? "Hint" : "Show the move"}
            {showKeys && <KeyHint keys={["H"]} tone="subtle" />}
          </Button>
          <Button
            variant="text"
            onClick={player.showSolution}
            disabled={phase !== "solving"}
          >
            Show solution
            {showKeys && <KeyHint keys={["S"]} tone="subtle" />}
          </Button>
        </Box>
      ) : (
        <>
          <Box
            sx={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "var(--space-sm) var(--space-lg)",
            }}
          >
            <Button
              variant="contained"
              size="large"
              onClick={() => void player.next()}
              data-next="true"
              autoFocus
            >
              Next puzzle
              {showKeys && <KeyHint keys={["Enter"]} tone="onAccent" />}
            </Button>
            {mine ? (
              <TextLink href={`/analysis?gameId=${mine.gameId}`}>
                Open the game in analysis
              </TextLink>
            ) : (
              <>
                <TextLink href={puzzleAnalysisLink(puzzle)}>
                  Open in analysis
                </TextLink>
                <Button variant="text" onClick={copyFen}>
                  {copied ? "Position copied" : "Copy position (FEN)"}
                </Button>
              </>
            )}
          </Box>
          <Solution player={player} />
          <Themes puzzle={puzzle} />
        </>
      )}
    </Box>
  );
}
