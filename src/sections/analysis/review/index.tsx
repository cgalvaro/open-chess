import { Box, Button } from "@mui/material";
import { useAtomValue } from "jotai";
import { useMemo, useState } from "react";
import {
  AccuracyBar,
  EvalChip,
  KeyHint,
  MoveText,
  Panel,
  QualityBadge,
  qualityFromClassification,
  rowSeparator,
  UiIcon,
  VisuallyHidden,
} from "@/components/ui";
import { pieceSetAtom } from "@/components/board/states";
import { usePlayersData } from "@/hooks/usePlayersData";
import { assetPath } from "@/lib/assetPath";
import { moveLineUciToSan } from "@/lib/chess";
import { Color, MoveClassification } from "@/types/enums";
import type { LineEval } from "@/types/eval";
import { currentPositionAtom, gameAtom, gameEvalAtom } from "../states";
import { useBoardKeys } from "../hooks/useBoardKeys";
import {
  buildReviewHeadline,
  describeSwing,
  isErrorClassification,
  reviewHeadlineParts,
} from "../reviewText";
import MovesClassificationsRecap from "../panelBody/classificationTab/movesClassificationsRecap";
import { useJumpToClassification } from "./useJumpToClassification";

/** A 44 px hit area around a 40 px button, without changing its look. */
const HIT_44 = {
  "&::after": { content: '""', position: "absolute", inset: "-2px 0" },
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

/** Grid shared by the labels and the rows of the summary. */
const COLUMNS = "minmax(0, 1fr) 6.5rem repeat(3, 2.25rem)";
/** In a narrow column the bar and the counts give the names more room. */
const NARROW_COLUMNS = {
  "@container review-summary (max-width: 419px)": {
    gridTemplateColumns: "minmax(0, 1fr) 4.5rem repeat(3, 1.9rem)",
  },
};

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
export function ReviewVerdict() {
  const gameEval = useAtomValue(gameEvalAtom);
  const position = useAtomValue(currentPositionAtom);
  const { jump, findNext } = useJumpToClassification();

  const keys = useMemo(() => ({ n: () => jump(ERRORS) }), [jump]);
  useBoardKeys(keys);

  const lastMove = position.lastMove;
  const ply = position.currentMoveIdx;
  const classification = position.eval?.moveClassification;

  const bestSan = useMemo(() => {
    const best = position.lastEval?.bestMove;
    if (!best || !lastMove) return undefined;
    return moveLineUciToSan(lastMove.before)(best);
  }, [position.lastEval?.bestMove, lastMove]);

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
  const side = lastMove?.color === "b" ? "b" : "w";

  return (
    <Panel
      as="section"
      padding="md"
      aria-labelledby="review-headline"
      style={{ display: "grid", gap: "var(--space-sm)" }}
    >
      <Box
        sx={{
          display: "flex",
          gap: "var(--space-sm)",
          alignItems: "flex-start",
        }}
      >
        {parts && classification ? (
          <Box sx={{ paddingTop: "1px", flex: "none" }}>
            <QualityBadge
              quality={qualityFromClassification(classification)}
              size={24}
            />
          </Box>
        ) : (
          <Box
            aria-hidden
            sx={{
              flex: "none",
              display: "grid",
              placeItems: "center",
              width: 24,
              height: 24,
              color: "var(--color-muted)",
            }}
          >
            <UiIcon name="analysis" size={18} />
          </Box>
        )}
        <Box
          id="review-headline"
          aria-live="polite"
          sx={{
            minWidth: 0,
            flex: 1,
            margin: 0,
            fontFamily: "var(--font-display)",
            fontSize: "var(--text-lg)",
            lineHeight: 1.35,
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
                {parts.bestSan ? (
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
            "Step through the game to read the verdict on each move."
          )}
        </Box>
      </Box>

      {swing && (
        <Box
          component="p"
          sx={{
            margin: 0,
            paddingLeft: "calc(24px + var(--space-sm))",
            fontSize: "var(--text-sm)",
            lineHeight: 1.45,
            color: "var(--color-ink-2)",
          }}
        >
          {swing}
        </Box>
      )}

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          columnGap: "var(--space-sm)",
          rowGap: "var(--space-xs)",
          flexWrap: "wrap",
          paddingLeft: "calc(24px + var(--space-sm))",
          "@container review-panel (max-width: 399px)": { paddingLeft: 0 },
        }}
      >
        {parts && (before || after) ? (
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: "var(--space-xs)",
              fontSize: "var(--text-xs)",
              color: "var(--color-muted)",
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
        ) : (
          <span />
        )}
        <Button
          variant="outlined"
          size="medium"
          onClick={() => jump(ERRORS)}
          disabled={!hasNextError}
          aria-keyshortcuts="N"
          sx={HIT_44}
        >
          Next error
          <KeyHint keys={["N"]} tone="subtle" />
        </Button>
      </Box>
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

  const rows = [
    {
      color: Color.White,
      name: white.name,
      accuracy: gameEval.accuracy.white,
      elo: gameEval.estimatedElo?.white,
    },
    {
      color: Color.Black,
      name: black.name,
      accuracy: gameEval.accuracy.black,
      elo: gameEval.estimatedElo?.black,
    },
  ];

  return (
    <Box
      component="section"
      aria-label="Review summary"
      sx={{
        minWidth: 0,
        containerType: "inline-size",
        containerName: "review-summary",
      }}
    >
      <Box
        role="table"
        aria-label="Accuracy and errors per player"
        sx={{
          margin: "0 calc(-1 * var(--row-pad-x))",
          fontSize: "var(--text-sm)",
        }}
      >
        <Box
          role="row"
          sx={{
            display: "grid",
            gridTemplateColumns: COLUMNS,
            ...NARROW_COLUMNS,
            alignItems: "end",
            columnGap: "var(--space-xs)",
            padding: "0 var(--row-pad-x) var(--space-2xs)",
            color: "var(--color-muted)",
            fontSize: "var(--text-xs)",
            fontWeight: 500,
          }}
        >
          <Box role="columnheader">Player</Box>
          <Box role="columnheader">Accuracy</Box>
          {ERROR_QUALITIES.map((q) => (
            <Box
              key={q}
              role="columnheader"
              aria-label={PLURAL[q]}
              sx={{ display: "flex", justifyContent: "flex-end" }}
            >
              <QualityBadge quality={q} size={17} />
            </Box>
          ))}
        </Box>

        {rows.map(({ color, name, accuracy, elo }, i) => (
          <Box
            role="row"
            key={color}
            sx={{
              position: "relative",
              display: "grid",
              gridTemplateColumns: COLUMNS,
              ...NARROW_COLUMNS,
              alignItems: "center",
              columnGap: "var(--space-xs)",
              minHeight: 52,
              padding: "var(--space-2xs) var(--row-pad-x)",
              // sx reads a bare 1 as 100%, so the hairline height is spelled out.
              ...(i > 0 && { "&::before": { ...rowSeparator, height: "1px" } }),
            }}
          >
            <Box
              role="rowheader"
              sx={{
                display: "flex",
                alignItems: "center",
                gap: "var(--space-sm)",
                minWidth: 0,
              }}
            >
              <Box
                aria-hidden
                sx={{
                  width: 28,
                  height: 28,
                  flex: "none",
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
                  sx={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    fontWeight: 500,
                    color: "var(--color-ink)",
                  }}
                  title={name}
                >
                  {name}
                </Box>
                <Box
                  sx={{
                    fontSize: "var(--text-xs)",
                    color: "var(--color-muted)",
                    fontVariantNumeric: "tabular-nums",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {elo
                    ? `Played like ${Math.round(elo)}`
                    : "Rating not estimated"}
                </Box>
              </Box>
            </Box>
            <Box role="cell" sx={{ minWidth: 0 }}>
              <AccuracyBar value={accuracy} label={`${name} accuracy`} />
            </Box>
            {ERROR_QUALITIES.map((q) => {
              const n = counts[color][q];
              return (
                <Box
                  key={q}
                  role="cell"
                  sx={{ display: "flex", justifyContent: "flex-end" }}
                >
                  <Box
                    component="button"
                    type="button"
                    disabled={!n}
                    onClick={() => jump([ERROR_BY_QUALITY[q]], color)}
                    aria-label={`${n} ${n === 1 ? q : PLURAL[q]} by ${
                      color === Color.White ? "White" : "Black"
                    }${n ? ", go to the next one" : ""}`}
                    sx={{
                      position: "relative",
                      minWidth: 30,
                      height: 30,
                      padding: "0 var(--space-xs)",
                      border: 0,
                      borderRadius: "var(--radius-sm)",
                      background: n
                        ? `color-mix(in oklab, var(--q-${q}) 26%, transparent)`
                        : "transparent",
                      font: "inherit",
                      fontVariantNumeric: "tabular-nums",
                      textAlign: "center",
                      fontWeight: n ? 600 : 400,
                      color: n ? `var(--q-text-${q})` : "var(--color-muted)",
                      cursor: n ? "pointer" : "default",
                      transition:
                        "background-color var(--dur-micro) var(--ease-out)",
                      "@media (hover: hover)": {
                        "&:hover:not(:disabled)": {
                          background: `color-mix(in oklab, var(--q-${q}) 42%, transparent)`,
                        },
                      },
                      "&:active:not(:disabled)": {
                        background: `color-mix(in oklab, var(--q-${q}) 52%, transparent)`,
                      },
                      "&:disabled": { cursor: "default" },
                      "&:focus-visible": {
                        outline: "2px solid var(--color-focus)",
                        outlineOffset: 1,
                      },
                      // A 44 px hit target around the 30 px chip.
                      "&::after": {
                        content: '""',
                        position: "absolute",
                        inset: -7,
                      },
                    }}
                  >
                    {n}
                  </Box>
                </Box>
              );
            })}
          </Box>
        ))}
      </Box>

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
          marginTop: "var(--space-2xs)",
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
