import { IconButton, Tooltip } from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import {
  AccuracyBar,
  Notation,
  ResultTile,
  rowRecipe,
  rowSeparator,
  UiIcon,
  VisuallyHidden,
} from "@/components/ui";
import { GameSummary } from "./gameSummary";

/* The rows bleed by their padding so the text lines up with the page while the hover wash reaches past it. */
const Table = styled("div")({
  display: "grid",
  width: "calc(100% + 2 * var(--row-pad-x))",
  margin: "0 calc(-1 * var(--row-pad-x))",
  containerType: "inline-size",
});

type Col = "op" | "date" | "moves" | "acc";

const WIDTH: Record<Col, string> = {
  op: "minmax(0, 1.4fr)",
  date: "96px",
  moves: "52px",
  acc: "112px",
};

/* Columns follow the table's own width (a container query), so the same table fits Home's column and the Games page. */
const template = (cols: Col[], withActions: boolean) =>
  [
    "28px",
    "minmax(120px, 1.2fr)",
    ...cols.map((c) => WIDTH[c]),
    "minmax(88px, auto)",
    ...(withActions ? ["88px"] : []),
  ].join(" ");

const ALL: Col[] = ["op", "date", "moves", "acc"];
const show = (cols: Col[]) =>
  Object.fromEntries(
    ALL.filter((c) => !cols.includes(c)).map((c) => [
      `& .${c}`,
      { display: "none" },
    ])
  );

const Row = styled("div", {
  shouldForwardProp: (p) => p !== "withActions",
})<{ withActions: boolean }>(({ withActions }) => {
  const wide: Col[] = withActions ? ALL : ["op", "date", "acc"];
  const mid: Col[] = withActions ? ["op", "date"] : ["op", "date", "acc"];
  const narrow: Col[] = withActions ? ["date"] : ["date", "acc"];
  return {
    display: "grid",
    gridTemplateColumns: template(wide, withActions),
    ...show(wide),
    ...rowRecipe,
    columnGap: "var(--space-md)",
    alignItems: "center",
    fontSize: "var(--text-sm)",
    color: "var(--color-ink-2)",
    "@media (hover: hover)": {
      "&:not([data-head]):hover": { background: "var(--color-paper-2)" },
    },
    // A faint inset separator between data rows; the wash hides it on hover.
    "&:not([data-head]) + &::before": rowSeparator,
    "&:hover::before, &:hover + &::before": { opacity: 0 },
    "&[data-head]": {
      minHeight: 0,
      paddingTop: 0,
      paddingBottom: "var(--space-2xs)",
      fontSize: "var(--text-xs)",
      fontWeight: 500,
      color: "var(--color-muted)",
      whiteSpace: "nowrap",
    },
    "& .num": { textAlign: "right", fontVariantNumeric: "tabular-nums" },
    "@container (max-width: 899px)": {
      gridTemplateColumns: template(mid, withActions),
      ...show(mid),
    },
    "@container (max-width: 679px)": {
      gridTemplateColumns: template(narrow, withActions),
      ...show(narrow),
    },
    "@container (max-width: 479px)": {
      gridTemplateColumns: template([], withActions).replace("80px", "44px"),
      columnGap: "var(--space-sm)",
      minHeight: 64,
      ...show([]),
      "&[data-head]": { display: "none" },
      "& .sub": { display: "block" },
      "& .copy": { display: "none" },
      "& .review": { justifySelf: "end" },
    },
  };
});

const Who = styled("div")({ minWidth: 0 });

const Name = styled(NextLink)({
  display: "block",
  fontSize: "var(--text-md)",
  fontWeight: 500,
  color: "var(--color-ink)",
  textDecoration: "none",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
  borderRadius: 2,
  "&:hover": {
    textDecoration: "underline",
    textDecorationColor: "var(--color-accent)",
  },
  "& .rating": {
    color: "var(--color-muted)",
    fontWeight: 400,
    marginLeft: 6,
    fontVariantNumeric: "tabular-nums",
  },
});

const Sub = styled("span")({
  display: "none",
  fontSize: "var(--text-xs)",
  color: "var(--color-muted)",
  marginTop: 2,
  lineHeight: 1.4,
});

const Opening = styled("div")({
  display: "flex",
  alignItems: "baseline",
  gap: "var(--space-xs)",
  minWidth: 0,
  "& .name": {
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  "& .none": { color: "var(--color-muted)" },
});

const ReviewLink = styled(NextLink, {
  shouldForwardProp: (p) => p !== "done",
})<{ done: boolean }>(({ done }) => ({
  position: "relative",
  justifySelf: "start",
  display: "inline-flex",
  alignItems: "center",
  gap: 5,
  whiteSpace: "nowrap",
  borderRadius: "var(--radius-pill)",
  "&::before": { content: '""', position: "absolute", inset: "-10px -4px" },
  "@container (max-width: 479px)": { justifySelf: "end" },
  ...(done
    ? {
        height: 26,
        padding: "0 11px",
        fontSize: "var(--text-xs)",
        fontWeight: 500,
        color: "var(--color-accent-soft-ink)",
        background: "var(--color-accent-soft)",
        textDecoration: "none",
        "&:hover": { textDecoration: "underline" },
      }
    : {
        height: 30,
        padding: "0 12px",
        fontSize: "var(--text-sm)",
        fontWeight: 600,
        color: "var(--color-ink)",
        background: "var(--color-paper)",
        boxShadow: "inset 0 0 0 1px var(--color-rule)",
        textDecoration: "none",
        transition: "background-color var(--dur-micro) var(--ease-out)",
        "&:hover": { background: "var(--color-paper-3)" },
      }),
}));

/** A game the owner did not play: the score itself, in mono, on a quiet tile. */
const RawResult = styled("span")({
  display: "inline-grid",
  placeItems: "center",
  width: 28,
  height: 28,
  borderRadius: "var(--radius-sm)",
  background: "var(--color-paper-2)",
  fontFamily: "var(--font-outlier)",
  fontSize: "0.6875rem",
  whiteSpace: "nowrap",
  color: "var(--color-muted)",
});

const Actions = styled("div")({
  display: "flex",
  justifyContent: "flex-end",
  gap: 0,
  "& .MuiIconButton-root": {
    width: 36,
    height: 36,
    color: "var(--color-muted)",
  },
  "& .MuiIconButton-root:hover": { color: "var(--color-ink)" },
  "& .danger:hover": { color: "var(--color-error)" },
});

export const analysisHref = (id: number) => `/analysis?gameId=${id}`;

const playerLabel = (p: { name: string; rating?: number }) => (
  <>
    {p.name}
    {p.rating ? <span className="rating">{p.rating}</span> : null}
  </>
);

const resultText = (result: string) =>
  result === "1/2-1/2"
    ? "½"
    : result === "1-0" || result === "0-1"
      ? result
      : "?";

export interface GamesTableProps {
  games: GameSummary[];
  /** Show copy and delete buttons (games page). */
  onCopy?: (id: number) => void;
  onDelete?: (id: number) => void;
  /** Accessible name for the table. */
  label?: string;
}

/** Saved games as a table with airy rows: result, opponent, opening, date, moves, accuracy, review. */
export function GamesTable({
  games,
  onCopy,
  onDelete,
  label,
}: GamesTableProps) {
  const withActions = !!(onCopy || onDelete);
  return (
    <Table role="table" aria-label={label ?? "Games"}>
      <Row withActions={withActions} data-head role="row">
        <span role="columnheader">
          <VisuallyHidden>Result</VisuallyHidden>
        </span>
        <span role="columnheader">Opponent</span>
        <span role="columnheader" className="op">
          Opening
        </span>
        <span role="columnheader" className="date">
          Date
        </span>
        <span role="columnheader" className="moves num">
          Moves
        </span>
        <span role="columnheader" className="acc num">
          Accuracy
        </span>
        <span role="columnheader">Review</span>
        {withActions && (
          <span role="columnheader">
            <VisuallyHidden>Actions</VisuallyHidden>
          </span>
        )}
      </Row>

      {games.map((g) => {
        const href = analysisHref(g.id);
        const openingText =
          g.opening.name ?? (g.opening.eco ? "" : "Not recorded");
        const subParts = [g.dateLabel];
        if (g.opening.name) subParts.push(g.opening.name);
        return (
          <Row key={g.id} withActions={withActions} role="row">
            <span role="cell">
              {g.outcome ? (
                <ResultTile outcome={g.outcome} />
              ) : (
                <RawResult
                  role="img"
                  aria-label={g.result ? `Result ${g.result}` : "No result"}
                  title={g.result ?? "No result"}
                >
                  {g.result ? resultText(g.result) : "?"}
                </RawResult>
              )}
            </span>
            <Who role="cell">
              <Name href={href} title="Open in analysis">
                {g.side ? (
                  playerLabel(g.opponent)
                ) : (
                  <>
                    {g.white.name}
                    <span className="rating">against</span> {g.black.name}
                  </>
                )}
              </Name>
              <Sub className="sub">{subParts.join(", ")}</Sub>
            </Who>
            <span role="cell" className="op" style={{ minWidth: 0 }}>
              <Opening>
                {g.opening.eco && (
                  <Notation tone="faint" size={12}>
                    {g.opening.eco}
                  </Notation>
                )}
                <span className={g.opening.name ? "name" : "name none"}>
                  {openingText}
                </span>
              </Opening>
            </span>
            <span role="cell" className="date" style={{ whiteSpace: "nowrap" }}>
              {g.dateLabel}
            </span>
            <span role="cell" className="moves num">
              {g.movesNb > 0 ? g.movesNb : ""}
            </span>
            <span
              role="cell"
              className="acc num"
              title={
                g.accuracy && g.accuracy.own === undefined
                  ? "White and Black accuracy"
                  : undefined
              }
            >
              {g.accuracy?.own !== undefined ? (
                <AccuracyBar value={g.accuracy.own} />
              ) : g.accuracy ? (
                `${Math.round(g.accuracy.white)} and ${Math.round(g.accuracy.black)}`
              ) : (
                <span style={{ color: "var(--color-muted)" }}>Not yet</span>
              )}
            </span>
            <span role="cell" style={{ display: "grid" }}>
              {g.reviewed ? (
                <ReviewLink done href={href} className="review">
                  Reviewed
                </ReviewLink>
              ) : (
                <ReviewLink done={false} href={href} className="review">
                  Review
                </ReviewLink>
              )}
            </span>
            {withActions && (
              <Actions role="cell">
                {onCopy && (
                  <Tooltip title="Copy PGN">
                    <IconButton
                      className="copy"
                      aria-label={`Copy PGN of the game against ${g.opponent.name}`}
                      onClick={() => onCopy(g.id)}
                    >
                      <UiIcon name="copy" size={17} />
                    </IconButton>
                  </Tooltip>
                )}
                {onDelete && (
                  <Tooltip title="Delete">
                    <IconButton
                      className="danger"
                      aria-label={`Delete the game against ${g.opponent.name}`}
                      onClick={() => onDelete(g.id)}
                    >
                      <UiIcon name="trash" size={17} />
                    </IconButton>
                  </Tooltip>
                )}
              </Actions>
            )}
          </Row>
        );
      })}
    </Table>
  );
}
