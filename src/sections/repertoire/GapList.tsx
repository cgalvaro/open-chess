import { Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import { useEffect, useState } from "react";
import {
  EmptyState,
  MoveSequence,
  MoveText,
  rowHover,
  rowRecipe,
  rowSeparator,
  Section,
  sideOfPly,
} from "@/components/ui";
import { explorer, type ExplorerMove } from "@/lib/explorer";
import { loadShares, mostPlayed, type Gap } from "@/lib/repertoire";
import { ErrorNote, Loading, Text } from "./ui";
import { chance, gapText, plural } from "./words";

const SHOWN = 6;
/** One press fills this many gaps. */
export const FILL_MANY = 5;

/** The position where the owner has to answer. */
export const answerKey = (gap: Gap): string => gap.reply?.toKey ?? gap.key;

/** The most played master answer to each gap, when masters have one. */
const useAnswers = (gaps: readonly Gap[]) => {
  const [answers, setAnswers] = useState<
    ReadonlyMap<string, ExplorerMove | undefined>
  >(new Map());
  const wanted = gaps.map(answerKey).join("|");
  useEffect(() => {
    let active = true;
    const keys = wanted ? wanted.split("|") : [];
    loadShares(keys, explorer.lookup)
      .then((shares) => {
        if (active)
          setAnswers(
            new Map(keys.map((key) => [key, mostPlayed(shares.get(key))]))
          );
      })
      // Without a suggestion the row still opens the position.
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [wanted]);
  return answers;
};

export const List = styled("ul")({
  listStyle: "none",
  // The rows reach past the text, so words and titles share one left edge.
  margin: "0 calc(-1 * var(--row-pad-x))",
  padding: 0,
  containerType: "inline-size",
  "& > li": { position: "relative" },
  "& > li + li::before": rowSeparator,
});

export const Row = styled("li")({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  alignItems: "center",
  gap: "var(--space-xs)",
  paddingRight: "var(--row-pad-x)",
});

export const RowButton = styled("button")({
  ...rowRecipe,
  ...rowHover,
  display: "grid",
  gridTemplateColumns: "56px minmax(0, 1fr)",
  alignItems: "center",
  gap: "var(--space-sm)",
  width: "100%",
  border: "none",
  background: "transparent",
  font: "inherit",
  textAlign: "left",
  color: "var(--color-ink-2)",
  // Narrow: the figure joins the line under the moves, which get the width.
  "& .inline": { display: "none" },
  "@container (max-width: 479px)": {
    gridTemplateColumns: "minmax(0, 1fr)",
    "& .figure, & .wide": { display: "none" },
    "& .inline": { display: "inline" },
  },
  "& .figure": {
    fontSize: "var(--text-md)",
    fontWeight: "var(--figure-weight)",
    color: "var(--color-ink)",
    fontVariantNumeric: "tabular-nums",
  },
  "& .meta": {
    display: "block",
    fontSize: "var(--text-sm)",
    color: "var(--color-muted)",
  },
  "&:focus-visible": {
    outline: "2px solid var(--color-focus)",
    outlineOffset: -2,
  },
});

export function GapList({
  gaps,
  horizon,
  error,
  onRetry,
  onOpen,
  onFill,
}: {
  gaps?: Gap[];
  horizon: number;
  error?: string;
  onRetry: () => void;
  onOpen: (sans: string[]) => void;
  /** Adds the answers to the repertoire. */
  onFill: (items: { gap: Gap; uci: string }[]) => void;
}) {
  const [all, setAll] = useState(false);
  const shown = (gaps ?? []).slice(0, all ? 24 : SHOWN);
  const answers = useAnswers(shown);
  const many = shown.slice(0, FILL_MANY).flatMap((gap) => {
    const answer = answers.get(answerKey(gap));
    return answer ? [{ gap, uci: answer.uci }] : [];
  });

  return (
    <Section
      title="Biggest gaps"
      note={
        many.length > 1 ? (
          <Button size="small" variant="outlined" onClick={() => onFill(many)}>
            Fill the top {many.length}
          </Button>
        ) : undefined
      }
    >
      <div>
        {error ? (
          <ErrorNote onRetry={onRetry}>
            The gaps come from the master games, which could not be loaded.
          </ErrorNote>
        ) : !gaps ? (
          <Loading label="Looking for gaps" heights={[56, 56, 56]} />
        ) : gaps.length === 0 ? (
          <EmptyState
            size="inline"
            title={`No gaps in the first ${horizon} moves`}
            description="Every reply in the master games has an answer. Look further ahead to find the next ones."
          />
        ) : (
          <>
            <List aria-label="Gaps, the most likely first">
              {shown.map((gap) => {
                const sans = gap.reply
                  ? [...gap.sans, gap.reply.san]
                  : gap.sans;
                const answer = answers.get(answerKey(gap));
                const from = Math.max(0, sans.length - 5);
                return (
                  <Row key={gap.id}>
                    <RowButton
                      type="button"
                      onClick={() => onOpen(sans)}
                      aria-label={`${sans.join(" ") || "First move"}. ${gapText(gap)}, ${chance(gap.probability)} of games. Open the position`}
                    >
                      <span className="figure">{chance(gap.probability)}</span>
                      <span style={{ minWidth: 0 }}>
                        {sans.length > 0 ? (
                          <MoveSequence
                            moves={sans.slice(from)}
                            startPly={from}
                            emphasizeFirst={false}
                            wrap
                          />
                        ) : null}
                        <span className="meta">
                          <span className="inline">
                            {chance(gap.probability)} of games, your move{" "}
                            {gap.move}
                          </span>
                          <span className="wide">{gapText(gap)}</span>
                        </span>
                      </span>
                    </RowButton>
                    {answer ? (
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => onFill([{ gap, uci: answer.uci }])}
                        aria-label={`Answer with ${answer.san}, the most played master move`}
                        title={`Most played by masters, ${formatShare(answer)} of games`}
                      >
                        <span>
                          Add{" "}
                          <MoveText
                            san={answer.san}
                            side={sideOfPly(sans.length)}
                          />
                        </span>
                      </Button>
                    ) : (
                      <span />
                    )}
                  </Row>
                );
              })}
            </List>
            {gaps.length > SHOWN && (
              <Button
                variant="text"
                fullWidth
                onClick={() => setAll((v) => !v)}
              >
                {all ? "Show fewer" : "Show more"}
              </Button>
            )}
          </>
        )}
      </div>
      {gaps && gaps.length > 0 && (
        <Text style={{ marginTop: "var(--space-xs)" }}>
          {plural(gaps.length, "reply", "replies")} in the first {horizon} moves
          without an answer. Add uses the move masters play most.
        </Text>
      )}
    </Section>
  );
}

const formatShare = (move: ExplorerMove) => `${move.sharePct}%`;
