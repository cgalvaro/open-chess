import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { ComponentPropsWithoutRef, ReactNode } from "react";

/*
 * Rows: the list recipe. A tall row (64px, 48 compact) with generous inline
 * padding, a clear inset separator between rows, a hover wash with rounded
 * corners and a pressed step. Tables (DataTable, GamesTable) share these
 * values. Lists of rows usually sit inside a Card.
 */

/** Shared row recipe, also used by the table rows. */
export const rowRecipe = {
  position: "relative" as const,
  minHeight: "var(--row-h)",
  padding: "var(--space-xs) var(--row-pad-x)",
  borderRadius: "var(--radius-control)",
  transition: "background-color var(--dur-micro) var(--ease-out)",
};

/** The hover wash and pressed step for interactive rows. */
export const rowHover = {
  cursor: "pointer",
  "@media (hover: hover)": {
    "&:hover": { background: "var(--color-paper-2)" },
  },
  "&:active": { background: "var(--color-paper-3)" },
};

/** The separator between rows: a clear 1px rule, inset so it never runs edge to edge. */
export const rowSeparator = {
  content: '""',
  position: "absolute" as const,
  left: "var(--row-pad-x)",
  right: "var(--row-pad-x)",
  top: -1,
  height: 1,
  background: "var(--color-rule-2)",
};

const List = styled("ul", {
  shouldForwardProp: (p) => p !== "separators" && p !== "bleed",
})<{ separators: boolean; bleed: boolean }>(({ separators, bleed }) => ({
  listStyle: "none",
  margin: bleed ? "0 calc(-1 * var(--row-pad-x))" : 0,
  padding: 0,
  display: "flex",
  flexDirection: "column",
  minWidth: 0,
  ...(separators && {
    "& > li + li > .row::before": rowSeparator,
    // The wash hides the separators around the hovered row.
    "& > li:hover > .row::before, & > li:hover + li > .row::before": {
      opacity: 0,
    },
  }),
}));

export interface RowListProps extends ComponentPropsWithoutRef<"ul"> {
  /** Faint separators between rows. Default true. */
  separators?: boolean;
  /**
   * Pull the rows out by their padding so the text lines up with the heading
   * above while the hover wash reaches past it. Default true.
   */
  bleed?: boolean;
  /** Use an ordered list (steps in an order). */
  ordered?: boolean;
}

/** A list of rows. Children are RowItem or GameRow elements. */
export function RowList({
  separators = true,
  bleed = true,
  ordered = false,
  ...rest
}: RowListProps) {
  return (
    <List
      as={ordered ? "ol" : "ul"}
      separators={separators}
      bleed={bleed}
      {...rest}
    />
  );
}

const rowLayout = {
  ...rowRecipe,
  display: "grid",
  gridTemplateColumns: "auto minmax(0, 1fr) auto",
  alignItems: "center",
  columnGap: "var(--space-md)",
  color: "var(--color-ink-2)",
  textDecoration: "none",
  "&[data-leading='false']": {
    gridTemplateColumns: "minmax(0, 1fr) auto",
  },
  "&[aria-current='true'], &[aria-selected='true']": {
    background: "var(--color-accent-soft)",
    color: "var(--color-accent-soft-ink)",
  },
  "@media (max-width: 599px)": { columnGap: "var(--space-sm)" },
};

const StaticRow = styled("div")(rowLayout);
const LinkRow = styled(NextLink)({ ...rowLayout, ...rowHover });
const ButtonRow = styled("button")({
  ...rowLayout,
  ...rowHover,
  width: "100%",
  border: "none",
  background: "transparent",
  font: "inherit",
  textAlign: "left",
  cursor: "pointer",
});

const Lead = styled("span")({
  display: "grid",
  placeItems: "center",
  minWidth: 24,
  color: "var(--color-muted)",
});

const Main = styled("span")({ minWidth: 0, display: "block" });

const Title = styled("span")({
  display: "block",
  fontSize: "var(--text-md)",
  fontWeight: 600,
  lineHeight: 1.35,
  color: "var(--color-ink)",
  overflow: "hidden",
  textOverflow: "ellipsis",
});

const Meta = styled("span")({
  display: "block",
  marginTop: 2,
  fontSize: "var(--text-sm)",
  lineHeight: 1.45,
  color: "var(--color-muted)",
});

const Trail = styled("span")({
  display: "flex",
  alignItems: "center",
  gap: "var(--space-sm)",
  justifySelf: "end",
  color: "var(--color-ink-2)",
  fontSize: "var(--text-sm)",
  whiteSpace: "nowrap",
});

export interface RowItemProps {
  /** Icon, result letter, small board: something that helps recognise the row. */
  leading?: ReactNode;
  title: ReactNode;
  /** One line under the title, muted. */
  meta?: ReactNode;
  /** Right side: a figure, a chip, an action. */
  trailing?: ReactNode;
  /** Makes the whole row a link. */
  href?: string;
  /** Makes the whole row a button (ignored with href). */
  onClick?: () => void;
  /** Marks the current row with the soft green tint. */
  current?: boolean;
  /** Extra content under the meta line (a progress bar, a sequence). */
  children?: ReactNode;
  "aria-label"?: string;
}

/** One row: leading mark, title and meta, trailing figure or action. */
export function RowItem({
  leading,
  title,
  meta,
  trailing,
  href,
  onClick,
  current,
  children,
  ...rest
}: RowItemProps) {
  const inner = (
    <>
      {leading !== undefined && <Lead aria-hidden>{leading}</Lead>}
      <Main>
        <Title>{title}</Title>
        {meta && <Meta>{meta}</Meta>}
        {children}
      </Main>
      {trailing !== undefined ? <Trail>{trailing}</Trail> : <span />}
    </>
  );
  const common = {
    className: "row",
    "data-leading": leading !== undefined ? "true" : "false",
    "aria-current": current ? ("true" as const) : undefined,
    ...rest,
  };
  return (
    <li>
      {href ? (
        <LinkRow href={href} {...common}>
          {inner}
        </LinkRow>
      ) : onClick ? (
        <ButtonRow type="button" onClick={onClick} {...common}>
          {inner}
        </ButtonRow>
      ) : (
        <StaticRow {...common}>{inner}</StaticRow>
      )}
    </li>
  );
}
