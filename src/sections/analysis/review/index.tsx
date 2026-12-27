import { Box, Button, IconButton, useMediaQuery } from "@mui/material";
import { useAtomValue, useSetAtom } from "jotai";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Card,
  EvalChip,
  KeyHint,
  MoveSequence,
  MoveText,
  Panel,
  QualityBadge,
  qualityFromClassification,
  UiIcon,
  VisuallyHidden,
} from "@/components/ui";
import { pieceSetAtom } from "@/components/board/states";
import { usePlayersData } from "@/hooks/usePlayersData";
import { assetPath } from "@/lib/assetPath";
import { moveLineUciToSan } from "@/lib/chess";
import { explainMistake } from "@/lib/insights";
import { ReasonText } from "@/sections/coach/ReasonText";
import { Color, MoveClassification } from "@/types/enums";
import type { LineEval } from "@/types/eval";
import {
  currentPositionAtom,
  cursorAtom,
  gameAtom,
  gameEvalAtom,
} from "../states";
import { useBoardKeys } from "../hooks/useBoardKeys";
import {
  buildReviewHeadline,
  describeSwing,
  isErrorClassification,
  playedMoveQuality,
  reviewActions,
  reviewHeadlineParts,
} from "../reviewText";
import MovesClassificationsRecap from "../panelBody/classificationTab/movesClassificationsRecap";
import { useJumpToClassification } from "./useJumpToClassification";
import { moveCounts, playedLikeText } from "./playedLike";
import {
  buildPreviewLine,
  buildWhyLine,
  firstMoveOnly,
  previewBoard,
} from "./previewLine";
import {
  bestLinePreviewAtom,
  previewBoardAtom,
  previewPositionAtom,
} from "./previewState";

/** The calm pace of the auto-played best line. */
const PREVIEW_STEP_MS = 1300;

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
    target.isContentEditable);

/** A 44 px hit area around a 40 px button, without changing its look. */
const HIT_44 = {
  "&::after": { content: '""', position: "absolute", inset: "-2px 0" },
} as const;

/** A 44 px square button for the line's previous and next move. */
const PREVIEW_BUTTON = {
  width: 44,
  height: 44,
  borderRadius: "var(--radius-sm)",
  color: "var(--color-ink-2)",
  "&:focus-visible": { outline: "2px solid var(--color-focus)" },
} as const;

const ERRORS = [
  MoveClassification.Inaccuracy,
  MoveClassification.Mistake,
  MoveClassification.Blunder,
];

const ERROR_BY_QUALITY = {
  inaccuracy: MoveClassification.Inaccuracy,
  mistake: MoveClassification.Mistake,
  blunder: MoveClassification.Blunder,
} as const;

const ERROR_QUALITIES = ["inaccuracy", "mistake", "blunder"] as const;

const PLURAL: Record<(typeof ERROR_QUALITIES)[number], string> = {
  inaccuracy: "inaccuracies",
  mistake: "mistakes",
  blunder: "blunders",
};

/** A star before the best move: a shape and a word, not only a colour. */
function BestStar({ inherit = false }: { inherit?: boolean }) {
  return (
    <Box
      component="span"
      sx={{
        display: "inline-flex",
        color: inherit ? "inherit" : "var(--color-accent)",
      }}
    >
      <UiIcon name="star" size={16} title="best move" fill="currentColor" />
    </Box>
  );
}

const evaluationOf = (line?: LineEval) =>
  line && (line.cp !== undefined || line.mate !== undefined)
    ? { cp: line.cp, mate: line.mate }
    : undefined;

/**
 * The verdict, in a soft panel: the selected move's quality glyph, one plain
 * sentence with the moves in figurine notation, the evaluation before and
 * after as chips, and the jump to the next error (N). Mount it once: it owns
 * the N key.
 */
export function ReviewVerdict({
  compact = false,
}: {
  /** Phones: tighter padding, and the headline leaves the engine's move to
   * the "Best" button right under it, so the panel fits above the dock. */
  compact?: boolean;
}) {
  const gameEval = useAtomValue(gameEvalAtom);
  const position = useAtomValue(currentPositionAtom);
  const { jump, findNext } = useJumpToClassification();

  const cursor = useAtomValue(cursorAtom);
  const preview = useAtomValue(bestLinePreviewAtom);
  const setPreview = useSetAtom(bestLinePreviewAtom);
  const setPreviewBoard = useSetAtom(previewBoardAtom);
  const setPreviewPosition = useSetAtom(previewPositionAtom);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [playing, setPlaying] = useState(false);

  const lastMove = position.lastMove;
  const playedUci = lastMove
    ? `${lastMove.from}${lastMove.to}${lastMove.promotion ?? ""}`
    : undefined;
  const playedBest = !!playedUci && position.lastEval?.bestMove === playedUci;
  const bestLine = useMemo(
    () =>
      lastMove && position.lastEval
        ? buildPreviewLine(
            lastMove.before,
            position.lastEval.lines[0]?.pv ?? [],
            position.lastEval.bestMove
          )
        : undefined,
    [lastMove, position.lastEval]
  );

  // The engine's reply to the played move: the PV of the position after it.
  const whyLine = useMemo(
    () =>
      lastMove && playedUci && position.eval
        ? buildWhyLine(
            lastMove.before,
            playedUci,
            position.eval.lines[0]?.pv ?? []
          )
        : undefined,
    [lastMove, playedUci, position.eval]
  );
  const whyReady = !!whyLine && whyLine.ucis.length > 1;
  const whyEvalLines = useMemo(
    () => position.eval?.lines.slice(0, 1) ?? [],
    [position.eval]
  );
  const playedInfo = useMemo(
    () =>
      lastMove
        ? {
            san: lastMove.san,
            glyph:
              playedMoveQuality(position.eval?.moveClassification)?.glyph ?? "",
            side: (lastMove.color === "b" ? "b" : "w") as "w" | "b",
          }
        : undefined,
    [lastMove, position.eval?.moveClassification]
  );

  const evalLines = useMemo(
    () => position.lastEval?.lines.slice(0, 1) ?? [],
    [position.lastEval]
  );

  const bestOnly = useMemo(
    () => (bestLine ? firstMoveOnly(bestLine) : undefined),
    [bestLine]
  );

  const showStep = useCallback(
    (step: number, mode: "best" | "line" | "why" = preview?.mode ?? "line") => {
      const line =
        mode === "best" ? bestOnly : mode === "why" ? whyLine : bestLine;
      if (!line) return;
      const clamped = Math.max(1, Math.min(step, line.ucis.length));
      setPreviewBoard(previewBoard(line, clamped));
      setPreviewPosition({
        eval: { lines: mode === "why" ? whyEvalLines : evalLines },
      });
      setPreview({
        line,
        step: clamped,
        mode,
        played: mode === "why" ? playedInfo : undefined,
      });
    },
    [
      bestLine,
      bestOnly,
      whyLine,
      whyEvalLines,
      playedInfo,
      evalLines,
      preview?.mode,
      setPreview,
      setPreviewBoard,
      setPreviewPosition,
    ]
  );
  const closePreview = useCallback(() => {
    setPlaying(false);
    setPreview(undefined);
  }, [setPreview]);
  // Best: the one best move. Show: the whole line, played on its own.
  const toggleBest = useCallback(() => {
    if (preview?.mode === "best") {
      closePreview();
      return;
    }
    if (!bestOnly) return;
    setPlaying(false);
    showStep(1, "best");
  }, [preview?.mode, bestOnly, closePreview, showStep]);
  const toggleShow = useCallback(() => {
    if (preview?.mode === "line") {
      closePreview();
      return;
    }
    if (!bestLine) return;
    showStep(1, "line");
    // Auto-play only for people who did not ask for less motion.
    setPlaying(!reducedMotion && bestLine.ucis.length > 1);
  }, [preview?.mode, bestLine, closePreview, showStep, reducedMotion]);

  const toggleWhy = useCallback(() => {
    if (preview?.mode === "why") {
      closePreview();
      return;
    }
    if (!whyReady || !whyLine) return;
    showStep(1, "why");
    setPlaying(!reducedMotion);
  }, [preview?.mode, whyReady, whyLine, closePreview, showStep, reducedMotion]);

  // One source for the played move's quality: the actions follow it.
  const actions = reviewActions(position.eval?.moveClassification, playedBest);
  const offersWhy = !!actions.why;
  const keys = useMemo(
    () => ({
      n: () => jump(ERRORS),
      b: playedBest ? () => {} : toggleBest,
      s: toggleShow,
      w: offersWhy ? toggleWhy : () => {},
    }),
    [jump, toggleBest, toggleShow, toggleWhy, playedBest, offersWhy]
  );
  useBoardKeys(keys);

  // A different move on the board ends the preview; so does leaving the page.
  useEffect(() => {
    closePreview();
  }, [cursor, closePreview]);
  useEffect(() => closePreview, [closePreview]);

  // Calm auto-play, stopping on the last move of the line.
  const step = preview?.step ?? 0;
  const total = preview?.line.ucis.length ?? 0;
  useEffect(() => {
    if (!playing || !preview) return;
    if (step >= total) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => showStep(step + 1), PREVIEW_STEP_MS);
    return () => clearTimeout(t);
  }, [playing, preview, step, total, showStep]);

  // While previewing, the arrows step the line and Escape returns.
  useEffect(() => {
    if (!preview) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      const act =
        e.key === "ArrowRight" && preview.mode !== "best"
          ? () => showStep(step + 1)
          : e.key === "ArrowLeft" && preview.mode !== "best"
            ? () => showStep(step - 1)
            : e.key === "Escape"
              ? closePreview
              : undefined;
      if (!act) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setPlaying(false);
      act();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [preview, step, showStep, closePreview]);

  const ply = position.currentMoveIdx;
  const classification = position.eval?.moveClassification;

  const bestSan = useMemo(() => {
    const best = position.lastEval?.bestMove;
    if (!best || !lastMove) return undefined;
    return moveLineUciToSan(lastMove.before)(best);
  }, [position.lastEval?.bestMove, lastMove]);

  // Why it was a mistake, read off the engine's own lines.
  const reason = useMemo(
    () =>
      lastMove &&
      playedUci &&
      isErrorClassification(position.eval?.moveClassification)
        ? explainMistake({
            fenBefore: lastMove.before,
            played: playedUci,
            bestLine: position.lastEval?.lines[0],
            replyLine: position.eval?.lines[0],
          })
        : undefined,
    [lastMove, playedUci, position.lastEval, position.eval]
  );

  if (!gameEval) return null;

  const onMainLine = ply !== undefined && ply > 0 && !!lastMove;
  const input =
    onMainLine && classification
      ? {
          ply,
          san: lastMove.san,
          classification,
          bestSan,
          opening: position.eval?.opening || position.opening,
        }
      : undefined;
  const parts = input ? reviewHeadlineParts(input) : undefined;
  const isError = isErrorClassification(classification);
  const before = evaluationOf(position.lastEval?.lines[0]);
  const after = evaluationOf(position.eval?.lines[0]);
  const swing =
    onMainLine && isError
      ? describeSwing(
          position.lastEval?.lines[0],
          position.eval?.lines[0],
          lastMove.color === "w"
        )
      : undefined;
  const hasNextError = findNext(ERRORS) > 0;
  // Wide panel, no move chosen (or a variation): everything on one row.
  const oneRow = !compact && !onMainLine;
  const side = lastMove?.color === "b" ? "b" : "w";

  const evalChips =
    parts && (before || after) ? (
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: "var(--space-xs)",
          marginTop: "var(--space-2xs)",
        }}
      >
        <VisuallyHidden>Evaluation before</VisuallyHidden>
        {before ? (
          <EvalChip {...before} size="sm" />
        ) : (
          <span aria-label="unknown">?</span>
        )}
        <Box
          component="span"
          aria-hidden
          sx={{ display: "inline-flex", color: "var(--color-muted)" }}
        >
          <UiIcon name="arrowRight" size={14} />
        </Box>
        <VisuallyHidden>after</VisuallyHidden>
        {after ? (
          <EvalChip {...after} size="sm" />
        ) : (
          <span aria-label="unknown">?</span>
        )}
      </Box>
    ) : null;

  const nextButtonFor = (where: "head" | "solo") => (
    <Button
      variant="contained"
      onClick={() => jump(ERRORS)}
      disabled={!hasNextError}
      aria-keyshortcuts="N"
      sx={{
        ...HIT_44,
        flex: "1 1 auto",
        padding: "0 14px",
        // Beside the evaluations, at every width.
        ...(where === "head" && { flex: "none" }),
      }}
    >
      Next error
      <KeyHint keys={["N"]} tone="onAccent" />
    </Button>
  );

  const actionSx = {
    ...HIT_44,
    minHeight: 44,
    padding: "0 14px",
    gap: "var(--space-xs)",
    flex: "1 1 auto",
    justifyContent: "center",
  } as const;

  return (
    <Panel
      as="section"
      padding={compact || oneRow ? "none" : "md"}
      aria-labelledby="review-headline"
      style={{
        display: "grid",
        gap: compact ? "6px" : "var(--space-sm)",
        ...(compact && { padding: "10px 12px" }),
        ...(oneRow && { padding: "10px 12px" }),
      }}
    >
      <Box
        sx={{
          display: "flex",
          gap: "var(--space-sm)",
          alignItems: oneRow ? "center" : "flex-start",
        }}
      >
        {parts && classification ? (
          <Box sx={{ flex: "none" }}>
            <QualityBadge
              quality={qualityFromClassification(classification)}
              size={40}
            />
          </Box>
        ) : (
          <Box
            aria-hidden
            sx={{
              flex: "none",
              display: "grid",
              placeItems: "center",
              width: 40,
              height: 40,
              borderRadius: "50%",
              background: "var(--color-paper-3)",
              color: "var(--color-muted)",
            }}
          >
            <UiIcon name="analysis" size={20} />
          </Box>
        )}
        <Box sx={{ minWidth: 0, flex: 1, alignSelf: "center" }}>
          <Box
            id="review-headline"
            aria-live="polite"
            sx={{
              minWidth: 0,
              margin: 0,
              fontFamily: "var(--font-display)",
              fontSize: compact || oneRow ? "var(--text-md)" : "var(--text-lg)",
              lineHeight: 1.3,
              fontWeight: "var(--display-weight)",
              letterSpacing: "var(--tracking-head)",
              textWrap: "pretty",
              color: "var(--color-ink)",
            }}
          >
            {parts && input ? (
              <>
                <VisuallyHidden>{buildReviewHeadline(input)}</VisuallyHidden>
                <span aria-hidden>
                  <span>{parts.number}</span>
                  <MoveText san={parts.san} side={side} /> {parts.verdict}
                  {parts.bestSan && !compact ? (
                    <>
                      : the engine preferred{" "}
                      <MoveText san={parts.bestSan} side={side} />
                    </>
                  ) : parts.opening ? (
                    `, ${parts.opening}`
                  ) : null}
                  .
                </span>
              </>
            ) : ply === undefined ? (
              "A variation. The review covers the main line; N goes to its next error."
            ) : (
              "Step through the game to read each verdict."
            )}
          </Box>
          {onMainLine && (
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "var(--space-sm)",
              }}
            >
              {evalChips ?? <span />}
              {nextButtonFor("head")}
            </Box>
          )}
          {!onMainLine && evalChips}
        </Box>
        {/* Before a move is chosen the verdict is one row: glyph, a short
            line and the way into the first error. */}
        {oneRow && nextButtonFor("head")}
      </Box>

      {onMainLine && reason && (
        <Box
          component="p"
          sx={{
            margin: 0,
            fontSize: "var(--text-md)",
            lineHeight: 1.5,
            color: "var(--color-ink)",
            textWrap: "pretty",
          }}
        >
          <ReasonText reason={reason} />
        </Box>
      )}

      {swing && (
        <Box
          component="p"
          sx={{
            margin: 0,
            fontSize: "var(--text-sm)",
            lineHeight: 1.45,
            color: "var(--color-ink-2)",
          }}
        >
          {swing}
        </Box>
      )}

      {onMainLine && (
        <Box sx={{ display: "grid", gap: compact ? "6px" : "var(--space-xs)" }}>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              columnGap: "var(--space-xs)",
              rowGap: "var(--space-xs)",
              minHeight: 44,
            }}
          >
            {bestLine && bestSan ? (
              <>
                {playedBest ? (
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: "var(--space-xs)",
                      fontSize: "var(--text-sm)",
                      color: "var(--color-ink-2)",
                      marginRight: "var(--space-xs)",
                    }}
                  >
                    <BestStar />
                    <span>Best move</span>
                    {before && <EvalChip {...before} size="sm" />}
                  </Box>
                ) : (
                  <Button
                    variant={
                      preview?.mode === "best" ? "contained" : "outlined"
                    }
                    onClick={toggleBest}
                    aria-pressed={preview?.mode === "best"}
                    aria-keyshortcuts="B"
                    aria-label={`${actions.alternative === "Best" ? "Best move" : "Engine's choice"} ${bestSan}, show on the board`}
                    sx={{
                      ...actionSx,
                      // Pressed, the button is the light accent fill even in dark
                      // mode: the black figurine keeps its true dark body there.
                      '[data-theme="dark"] &[aria-pressed="true"] [data-side="b"] .fig':
                        { filter: "none" },
                    }}
                  >
                    <span aria-hidden>{actions.alternative}</span>
                    <BestStar inherit={preview?.mode === "best"} />
                    <MoveText
                      san={bestSan}
                      side={side}
                      style={{ fontWeight: 600 }}
                    />
                  </Button>
                )}
                <Button
                  variant={preview?.mode === "line" ? "contained" : "outlined"}
                  onClick={toggleShow}
                  aria-pressed={preview?.mode === "line"}
                  aria-keyshortcuts="S"
                  aria-label={
                    playedBest ? "Show the continuation" : "Show the best line"
                  }
                  sx={actionSx}
                >
                  {playedBest ? "Continuation" : "Best line"}
                </Button>
                {offersWhy && (
                  <Button
                    variant={preview?.mode === "why" ? "contained" : "outlined"}
                    onClick={toggleWhy}
                    disabled={!whyReady}
                    aria-pressed={preview?.mode === "why"}
                    aria-keyshortcuts="W"
                    aria-label={`Show why: your move ${lastMove.san}${playedInfo?.glyph ?? ""}, then the engine's reply`}
                    sx={actionSx}
                  >
                    <span aria-hidden>
                      {position.eval ? actions.why : "Finding the reply…"}
                    </span>
                  </Button>
                )}
              </>
            ) : !position.lastEval ? (
              <Box
                role="status"
                sx={{
                  fontSize: "var(--text-sm)",
                  color: "var(--color-muted)",
                }}
              >
                Finding the best move…
              </Box>
            ) : null}
          </Box>
          {(preview?.mode === "line" || preview?.mode === "why") && (
            <Box
              sx={{
                display: "grid",
                gap: "var(--space-xs)",
                padding: "var(--space-xs) var(--space-sm) var(--space-2xs)",
                borderRadius: "var(--radius-control)",
                background: "var(--color-paper-2)",
              }}
            >
              <MoveSequence
                moves={preview.line.sans}
                startPly={preview.line.startPly}
                emphasizeFirst={false}
                clickable="all"
                wrap
                onMoveClick={(i) => {
                  setPlaying(false);
                  showStep(i + 1);
                }}
              />
              <Box sx={{ display: "flex", gap: "var(--space-xs)" }}>
                <IconButton
                  aria-label="Previous move of the line"
                  disabled={step <= 1}
                  onClick={() => {
                    setPlaying(false);
                    showStep(step - 1);
                  }}
                  sx={PREVIEW_BUTTON}
                >
                  <UiIcon name="chevronLeft" size={18} />
                </IconButton>
                {!reducedMotion && (
                  <Button
                    variant="text"
                    onClick={() => {
                      if (step >= total) showStep(1);
                      setPlaying((v) => !v);
                    }}
                    sx={{ minHeight: 44, minWidth: 44 }}
                  >
                    {playing ? "Pause" : step >= total ? "Replay" : "Play"}
                  </Button>
                )}
                <IconButton
                  aria-label="Next move of the line"
                  disabled={step >= total}
                  onClick={() => {
                    setPlaying(false);
                    showStep(step + 1);
                  }}
                  sx={PREVIEW_BUTTON}
                >
                  <UiIcon name="chevronRight" size={18} />
                </IconButton>
              </Box>
            </Box>
          )}
        </Box>
      )}

      {!onMainLine && !oneRow && (
        <Box sx={{ display: "flex" }}>{nextButtonFor("solo")}</Box>
      )}
    </Panel>
  );
}

/**
 * The summary of both players as airy rows: the side's king, the name and the
 * estimated game rating, accuracy with a bar, then the count of each error.
 * A count jumps to the next such move. "All move types" opens every count.
 */
export function ReviewSummary() {
  const gameEval = useAtomValue(gameEvalAtom);
  const pieceSet = useAtomValue(pieceSetAtom);
  const { white, black } = usePlayersData(gameAtom);
  const { jump } = useJumpToClassification();
  const [showAll, setShowAll] = useState(false);

  const counts = useMemo(() => {
    const empty = { inaccuracy: 0, mistake: 0, blunder: 0 };
    const result = { [Color.White]: { ...empty }, [Color.Black]: { ...empty } };
    gameEval?.positions.forEach((p, idx) => {
      if (idx === 0 || !isErrorClassification(p.moveClassification)) return;
      const side = idx % 2 === 1 ? Color.White : Color.Black;
      const key = p.moveClassification as "inaccuracy" | "mistake" | "blunder";
      result[side][key] += 1;
    });
    return result;
  }, [gameEval]);

  if (!gameEval) return null;

  const mc = moveCounts(gameEval.positions.length);
  const rows = [
    {
      color: Color.White,
      name: white.name,
      accuracy: gameEval.accuracy.white,
      elo: gameEval.estimatedElo?.white,
      moves: mc.white,
    },
    {
      color: Color.Black,
      name: black.name,
      accuracy: gameEval.accuracy.black,
      elo: gameEval.estimatedElo?.black,
      moves: mc.black,
    },
  ];

  return (
    <Box component="section" aria-label="Review summary" sx={{ minWidth: 0 }}>
      <Card padding="none" style={{ padding: "4px 0" }}>
        <Box
          component="ul"
          aria-label="Accuracy and errors per player"
          sx={{ listStyle: "none", margin: 0, padding: 0 }}
        >
          {rows.map(({ color, name, accuracy, elo, moves }, i) => (
            <Box
              component="li"
              key={color}
              sx={{
                position: "relative",
                display: "grid",
                gridTemplateColumns: "28px minmax(0, 1fr) auto auto",
                alignItems: "center",
                columnGap: "var(--space-sm)",
                minHeight: 48,
                ...(i > 0 && {
                  borderTop: "1px solid var(--color-rule-2)",
                }),
              }}
            >
              <Box
                aria-hidden
                sx={{
                  width: 28,
                  height: 28,
                  borderRadius: "var(--radius-sm)",
                  backgroundColor: "var(--sq-light)",
                  backgroundImage: `url(${assetPath(
                    `/piece/${pieceSet}/${color === Color.White ? "w" : "b"}K.svg`
                  )})`,
                  backgroundSize: "78%",
                  backgroundPosition: "center",
                  backgroundRepeat: "no-repeat",
                }}
              />
              <Box sx={{ minWidth: 0, lineHeight: 1.3 }}>
                <Box
                  title={name}
                  sx={{
                    // Two lines before a long name gives way.
                    display: "-webkit-box",
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: "vertical",
                    overflow: "hidden",
                    overflowWrap: "anywhere",
                    fontSize: "var(--text-sm)",
                    fontWeight: 600,
                    color: "var(--color-ink)",
                  }}
                >
                  {name}
                </Box>
                <Box
                  sx={{
                    fontSize: "var(--text-xs)",
                    color: "var(--color-muted)",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {playedLikeText(moves, elo)}
                </Box>
              </Box>
              <Box
                role="img"
                aria-label={`${name} accuracy ${Math.round(accuracy)} out of 100`}
                sx={{ textAlign: "end", lineHeight: 1.1 }}
              >
                <Box
                  aria-hidden
                  sx={{
                    fontFamily: "var(--font-display)",
                    fontWeight: "var(--figure-weight)",
                    fontSize: "var(--text-xl)",
                    letterSpacing: "var(--tracking-display)",
                    fontVariantNumeric: "tabular-nums lining-nums",
                    color: "var(--color-ink)",
                  }}
                >
                  {Math.round(accuracy)}
                </Box>
                <Box
                  aria-hidden
                  sx={{
                    fontSize: "var(--text-xs)",
                    color: "var(--color-muted)",
                  }}
                >
                  accuracy
                </Box>
              </Box>
              <Box sx={{ display: "flex", gap: "2px", marginRight: "-6px" }}>
                {ERROR_QUALITIES.map((q) => {
                  const n = counts[color][q];
                  return (
                    <Box
                      key={q}
                      component="button"
                      type="button"
                      disabled={!n}
                      onClick={() => jump([ERROR_BY_QUALITY[q]], color)}
                      aria-label={`${n} ${n === 1 ? q : PLURAL[q]} by ${
                        color === Color.White ? "White" : "Black"
                      }${n ? ", go to the next one" : ""}`}
                      sx={{
                        minWidth: 44,
                        height: 44,
                        display: "inline-flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "1px",
                        padding: 0,
                        border: 0,
                        borderRadius: "var(--radius-control)",
                        background: "transparent",
                        font: "inherit",
                        fontSize: "var(--text-sm)",
                        fontVariantNumeric: "tabular-nums",
                        fontWeight: n ? 700 : 500,
                        lineHeight: 1,
                        color: n ? `var(--q-text-${q})` : "var(--color-muted)",
                        cursor: n ? "pointer" : "default",
                        "& .badge": { opacity: n ? 1 : 0.45 },
                        "@media (hover: hover)": {
                          "&:hover:not(:disabled)": {
                            background: "var(--color-paper-2)",
                          },
                        },
                        "&:active:not(:disabled)": {
                          background: "var(--color-paper-3)",
                        },
                        "&:focus-visible": {
                          outline: "2px solid var(--color-focus)",
                          outlineOffset: -2,
                        },
                      }}
                    >
                      <span
                        className="badge"
                        style={{ display: "inline-flex" }}
                      >
                        <QualityBadge quality={q} size={20} />
                      </span>
                      <span aria-hidden>{n}</span>
                    </Box>
                  );
                })}
              </Box>
            </Box>
          ))}
        </Box>
      </Card>

      <Button
        variant="text"
        size="small"
        onClick={() => setShowAll((v) => !v)}
        aria-expanded={showAll}
        endIcon={
          <Box
            component="span"
            sx={{
              display: "inline-flex",
              transform: showAll ? "rotate(180deg)" : "none",
              transition: "transform var(--dur-micro) var(--ease-out)",
            }}
          >
            <UiIcon name="chevronDown" size={14} />
          </Box>
        }
        sx={{
          ...HIT_44,
          marginTop: 0,
          height: 32,
          color: "var(--color-ink-2)",
          "&::after": { ...HIT_44["&::after"], inset: "-6px 0" },
        }}
      >
        All move types
      </Button>
      {showAll && <MovesClassificationsRecap />}
    </Box>
  );
}

/** Verdict and summary together, for the one-column layout. */
export default function ReviewBlock() {
  const gameEval = useAtomValue(gameEvalAtom);
  if (!gameEval) return null;
  return (
    <Box sx={{ display: "grid", gap: "var(--space-lg)" }}>
      <ReviewVerdict />
      <ReviewSummary />
    </Box>
  );
}
