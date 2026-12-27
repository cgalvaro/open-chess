import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { CSSProperties, Fragment, ReactNode } from "react";
import { rowHover, rowRecipe, rowSeparator } from "./RowList";

export interface DataColumn<T> {
  id: string;
  /** Column label: small, muted, sentence case. Empty for a visual column. */
  header: ReactNode;
  /** CSS grid track, e.g. "minmax(0, 1fr)" or "72px". Default "auto". */
  width?: string;
  align?: "start" | "end" | "center";
  /** Figures: tabular numerals, aligned right. */
  numeric?: boolean;
  /** Hide the column when the table is narrower than this many px. */
  hideBelow?: number;
  render: (row: T) => ReactNode;
}

const Root = styled("div")({
  display: "grid",
  // Rows reach past the text on both sides, so cells line up with the title.
  margin: "0 calc(-1 * var(--row-pad-x))",
  minWidth: 0,
  containerType: "inline-size",
});

const rowStyles = {
  ...rowRecipe,
  display: "grid",
  alignItems: "center",
  columnGap: "var(--space-md)",
  fontSize: "var(--text-sm)",
  color: "var(--color-ink-2)",
  textDecoration: "none",
  "&[data-head]": {
    minHeight: 0,
    paddingTop: 0,
    paddingBottom: "var(--space-2xs)",
    fontSize: "var(--text-xs)",
    fontWeight: 600,
    color: "var(--color-muted)",
    whiteSpace: "nowrap",
  },
  "& + &::before": rowSeparator,
  "&[data-head] + &::before": { display: "none" },
  "& .num": { textAlign: "right", fontVariantNumeric: "tabular-nums" },
  "& .end": { textAlign: "right", justifySelf: "end" },
  "& .center": { textAlign: "center", justifySelf: "center" },
  "& > *": { minWidth: 0 },
};

const RowEl = styled("div")(rowStyles);
const LinkRowEl = styled(NextLink)({ ...rowStyles, ...rowHover });

export interface DataTableProps<T> {
  columns: DataColumn<T>[];
  rows: T[];
  getKey: (row: T) => string | number;
  /** Makes each row a link. */
  rowHref?: (row: T) => string;
  /** Accessible name of the table. */
  label: string;
  /** Hide the column labels (a short list that explains itself). */
  hideHeader?: boolean;
}

/**
 * A table of rows: column labels small and muted with no rule under
 * them, comfortable rows with a faint separator and a hover wash. Columns
 * drop out by the table's own width (container queries), so the same table
 * fits a side column and a full page.
 */
export function DataTable<T>({
  columns,
  rows,
  getKey,
  rowHref,
  label,
  hideHeader = false,
}: DataTableProps<T>) {
  const tracks = (visible: DataColumn<T>[]) =>
    visible.map((c) => c.width ?? "auto").join(" ");
  const breakpoints = Array.from(
    new Set(columns.map((c) => c.hideBelow).filter((b): b is number => !!b))
  ).sort((a, b) => b - a);

  // Grid template and hidden cells per container width, widest first.
  const responsive: Record<string, CSSProperties> = {};
  breakpoints.forEach((bp) => {
    const visible = columns.filter(
      (c) => !c.hideBelow || c.hideBelow <= bp - 1
    );
    const hidden = columns.filter((c) => c.hideBelow && c.hideBelow > bp - 1);
    responsive[`@container (max-width: ${bp - 1}px)`] = {
      gridTemplateColumns: tracks(visible),
      ...Object.fromEntries(
        hidden.map((c) => [`& > [data-col='${c.id}']`, { display: "none" }])
      ),
    } as CSSProperties;
  });

  const cellClass = (c: DataColumn<T>) =>
    c.numeric
      ? "num"
      : c.align === "end"
        ? "end"
        : c.align === "center"
          ? "center"
          : undefined;

  const rowSx = { gridTemplateColumns: tracks(columns), ...responsive };

  return (
    <Root role="table" aria-label={label}>
      {!hideHeader && (
        <RowEl data-head role="row" sx={rowSx}>
          {columns.map((c) => (
            <span
              key={c.id}
              role="columnheader"
              data-col={c.id}
              className={cellClass(c)}
            >
              {c.header}
            </span>
          ))}
        </RowEl>
      )}
      {rows.map((row) => {
        const cells = columns.map((c) => (
          <span key={c.id} role="cell" data-col={c.id} className={cellClass(c)}>
            {c.render(row)}
          </span>
        ));
        const href = rowHref?.(row);
        return (
          <Fragment key={getKey(row)}>
            {href ? (
              <LinkRowEl href={href} role="row" sx={rowSx}>
                {cells}
              </LinkRowEl>
            ) : (
              <RowEl role="row" sx={rowSx}>
                {cells}
              </RowEl>
            )}
          </Fragment>
        );
      })}
    </Root>
  );
}
