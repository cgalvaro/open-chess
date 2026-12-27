import { styled } from "@mui/material/styles";
import { ReactNode } from "react";
import { UiIcon, UiIconName } from "./UiIcon";

type Size = "page" | "card" | "inline";

const Root = styled("div", {
  shouldForwardProp: (p) =>
    p !== "size" && p !== "align" && p !== "withVisual" && p !== "above",
})<{
  size: Size;
  align: "center" | "start";
  withVisual: boolean;
  above: boolean;
}>(({ size, align, withVisual, above }) => ({
  display: "grid",
  gridTemplateColumns:
    size === "page" && withVisual
      ? "minmax(0, 1fr) minmax(0, 280px)"
      : "minmax(0, 1fr)",
  alignItems: "start",
  justifyItems: align === "center" ? "center" : "start",
  textAlign: align === "center" ? "center" : "left",
  gap: size === "page" ? "var(--space-2xl)" : "var(--space-md)",
  padding:
    size === "page"
      ? "var(--space-lg) 0"
      : size === "card"
        ? "var(--space-lg) 0"
        : "0",
  "@media (max-width: 899px)": {
    gridTemplateColumns: "minmax(0, 1fr)",
    gap: "var(--space-lg)",
    "& > .es-visual": { maxWidth: 280 },
  },
  "& > .es-visual": { width: "100%", minWidth: 0 },
  ...(above && {
    justifyItems: "center",
    textAlign: "center",
    "& > .es-visual": {
      order: -1,
      width: "auto",
      justifySelf: "center",
    },
    "& > div:first-of-type": { alignItems: "center", width: "100%" },
    "@media (max-width: 599px)": {
      "& .MuiButton-root": { width: "100%" },
      "& > div:first-of-type > div:last-child": { width: "100%" },
    },
  }),
}));

const Copy = styled("div", {
  shouldForwardProp: (p) => p !== "align",
})<{ align: "center" | "start" }>(({ align }) => ({
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-sm)",
  alignItems: align === "center" ? "center" : "flex-start",
  minWidth: 0,
  maxWidth: "60ch",
}));

const Title = styled("h2", {
  shouldForwardProp: (p) => p !== "size",
})<{ size: Size }>(({ size }) => ({
  margin: 0,
  fontFamily: size === "inline" ? "var(--font-body)" : "var(--font-display)",
  fontSize:
    size === "page"
      ? "var(--text-xl)"
      : size === "card"
        ? "var(--text-lg)"
        : "var(--text-md)",
  lineHeight: 1.25,
  fontWeight: size === "inline" ? 600 : "var(--title-weight)",
  letterSpacing: "var(--tracking-head)",
  color: "var(--color-ink)",
  textWrap: "balance",
}));

const Text = styled("p", {
  shouldForwardProp: (p) => p !== "size",
})<{ size: Size }>(({ size }) => ({
  margin: 0,
  maxWidth: "56ch",
  fontSize: size === "inline" ? "var(--text-sm)" : "var(--text-md)",
  lineHeight: 1.55,
  color: "var(--color-ink-2)",
  textWrap: "pretty",
}));

const List = styled("ol")({
  listStyle: "none",
  margin: "var(--space-xs) 0 0",
  padding: 0,
  width: "100%",
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-sm)",
  counterReset: "es",
  textAlign: "left",
  "& li": {
    display: "grid",
    gridTemplateColumns: "28px minmax(0, 1fr)",
    gap: "var(--space-sm)",
    alignItems: "start",
    fontSize: "var(--text-sm)",
    lineHeight: 1.55,
    color: "var(--color-ink-2)",
    counterIncrement: "es",
  },
  // The step number in a small soft square: it is content (the order), not decoration.
  "& li::before": {
    content: "counter(es)",
    display: "grid",
    placeItems: "center",
    width: 24,
    height: 24,
    marginTop: -1,
    borderRadius: "var(--radius-sm)",
    background: "var(--color-paper-3)",
    fontSize: "var(--text-xs)",
    fontWeight: 600,
    color: "var(--color-ink-2)",
    fontVariantNumeric: "tabular-nums",
  },
  "& li b": { color: "var(--color-ink)", fontWeight: 600 },
});

const Actions = styled("div")({
  display: "flex",
  gap: "var(--space-sm)",
  flexWrap: "wrap",
  alignItems: "center",
  marginTop: "var(--space-xs)",
});

const Icon = styled("span")({
  color: "var(--color-ink-2)",
  display: "inline-flex",
  marginBottom: "var(--space-2xs)",
});

export interface EmptyStateProps {
  /** A small muted icon from the kit above the title. Ignored when `illustration` is set. */
  icon?: UiIconName;
  /** A visual of the real thing, usually a MiniBoard, beside (page) or above the copy. */
  illustration?: ReactNode;
  /** What is empty, in a few words. */
  title: ReactNode;
  /** Why it matters or what will appear here. */
  description?: ReactNode;
  /** What will live here, as a short numbered list. */
  items?: ReactNode[];
  /** The one action that fills it (a primary at most once per screen). */
  actions?: ReactNode;
  /** page: two columns with a visual; card: inside a Section; inline: compact. */
  size?: Size;
  align?: "center" | "start";
  /** Put the illustration centred above the title (all sizes). */
  visualAbove?: boolean;
}

/** An honest empty or not-built-yet state: what is empty, why it matters, the action that fills it. */
export function EmptyState({
  icon,
  illustration,
  title,
  description,
  items,
  actions,
  size = "card",
  align = "start",
  visualAbove = false,
}: EmptyStateProps) {
  return (
    <Root
      size={size}
      align={align}
      withVisual={!!illustration}
      above={visualAbove && !!illustration}
    >
      <Copy align={align}>
        {!illustration && icon && (
          <Icon aria-hidden>
            <UiIcon name={icon} size={size === "inline" ? 22 : 28} />
          </Icon>
        )}
        <Title size={size}>{title}</Title>
        {description && <Text size={size}>{description}</Text>}
        {items && items.length > 0 && (
          <List>
            {items.map((item, i) => (
              <li key={i}>
                <span>{item}</span>
              </li>
            ))}
          </List>
        )}
        {actions && <Actions>{actions}</Actions>}
      </Copy>
      {illustration && <div className="es-visual">{illustration}</div>}
    </Root>
  );
}
