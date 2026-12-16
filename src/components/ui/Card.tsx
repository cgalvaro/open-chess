import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import {
  Children,
  ComponentPropsWithoutRef,
  ElementType,
  ReactNode,
} from "react";
import { ProgressBar } from "./Progress";
import { UiIcon, UiIconName } from "./UiIcon";

/*
 * Cards: the raised surface of the kit. A card is a solid surface standing on
 * a hard lower edge (--elev-raised), so it reads as a thing on the page, and
 * a pressable card drops onto that edge when pressed. Never a card inside a
 * card: a nested one flattens to plain content.
 */

export type CardTone = "raised" | "flat" | "inset" | "tint";
export type CardPadding = "none" | "sm" | "md" | "lg";

const PAD: Record<CardPadding, string> = {
  none: "0",
  sm: "var(--space-sm)",
  md: "var(--space-md)",
  lg: "var(--card-pad)",
};

const toneStyles = (tone: CardTone) => {
  switch (tone) {
    case "flat":
      return { background: "var(--color-surface)", boxShadow: "none" };
    case "inset":
      return { background: "var(--color-inset)", boxShadow: "none" };
    case "tint":
      return {
        background: "var(--color-accent-soft)",
        color: "var(--color-accent-soft-ink)",
        boxShadow: "0 var(--edge-card) 0 0 var(--color-accent-soft-edge)",
      };
    default:
      return {
        background: "var(--color-surface)",
        boxShadow: "var(--elev-raised)",
      };
  }
};

const cardStyles = ({ tone, pad }: { tone: CardTone; pad: CardPadding }) => ({
  position: "relative" as const,
  display: "block",
  minWidth: 0,
  borderRadius: "var(--radius-card)",
  color: "var(--color-ink-2)",
  padding: PAD[pad],
  textDecoration: "none",
  // Room for the solid edge, so cards in a stack never touch.
  marginBottom: tone === "raised" || tone === "tint" ? "var(--edge-card)" : 0,
  ...toneStyles(tone),
  "@media (max-width: 599px)": {
    padding: pad === "lg" ? "var(--card-pad-phone)" : PAD[pad],
  },
  // Never a card inside a card.
  "[data-card] &, [data-panel] &": {
    background: "transparent",
    boxShadow: "none",
    padding: 0,
    marginBottom: 0,
    borderRadius: 0,
  },
});

const forward = (p: PropertyKey) => p !== "tone" && p !== "pad" && p !== "as";

const CardRoot = styled("div", { shouldForwardProp: forward })<{
  tone: CardTone;
  pad: CardPadding;
}>(cardStyles);

const pressable = {
  cursor: "pointer",
  transition: "transform var(--dur-micro) var(--ease-out)",
  "@media (hover: hover)": {
    "&:hover": { background: "var(--color-paper-2)" },
    "&[data-tone='tint']:hover": {
      background:
        "color-mix(in oklch, var(--color-accent-soft) 88%, var(--color-accent))",
    },
  },
  "&:active": {
    transform: "translateY(var(--edge-press))",
    boxShadow:
      "0 0 0 1px var(--color-rule-2), 0 calc(var(--edge-card) - var(--edge-press)) 0 0 var(--color-edge)",
  },
  "&[data-tone='tint']:active": {
    boxShadow:
      "0 calc(var(--edge-card) - var(--edge-press)) 0 0 var(--color-accent-soft-edge)",
  },
  "&:focus-visible": {
    outline: "2px solid var(--color-focus)",
    outlineOffset: 3,
  },
  "@media (prefers-reduced-motion: reduce)": {
    transition: "none",
    "&:active": { transform: "none" },
  },
};

const LinkCardRoot = styled(NextLink, { shouldForwardProp: forward })<{
  tone: CardTone;
  pad: CardPadding;
}>((props) => ({ ...cardStyles(props), ...pressable }));

const ButtonCardRoot = styled("button", { shouldForwardProp: forward })<{
  tone: CardTone;
  pad: CardPadding;
}>((props) => ({
  ...cardStyles(props),
  ...pressable,
  width: "100%",
  border: "none",
  font: "inherit",
  textAlign: "left",
}));

const Hero = styled("div")({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  alignItems: "center",
  gap: "var(--space-md)",
  "& > .card-art": {
    display: "grid",
    placeItems: "center",
    alignSelf: "stretch",
    minWidth: 0,
  },
  "@container (max-width: 340px)": {
    gridTemplateColumns: "minmax(0, 1fr) 96px",
  },
});

const HeroWrap = styled("div")({ containerType: "inline-size" });

export interface CardProps
  extends Omit<ComponentPropsWithoutRef<"div">, "onClick"> {
  /** Element to render for a static card. Default div; use section with a heading inside. */
  as?: ElementType;
  /** raised (default): surface on its solid edge. flat: surface, no edge. inset: a recessed well. tint: the green, for the one thing to do now. */
  tone?: CardTone;
  /** Inner space. Default "lg" (24px, 16px on phones). */
  padding?: CardPadding;
  /** Makes the whole card a link: hover wash, press drop, focus ring. */
  href?: string;
  /** Makes the whole card a button (ignored with href). */
  onClick?: () => void;
  /** A spot illustration beside the content: a hero card. Decorative. */
  illustration?: ReactNode;
}

/** The raised card: a solid surface on a hard lower edge. */
export function Card({
  as,
  tone = "raised",
  padding = "lg",
  href,
  onClick,
  illustration,
  children,
  ...rest
}: CardProps) {
  const body = illustration ? (
    <HeroWrap>
      <Hero>
        <div style={{ minWidth: 0 }}>{children}</div>
        <div className="card-art" aria-hidden>
          {illustration}
        </div>
      </Hero>
    </HeroWrap>
  ) : (
    children
  );
  if (href) {
    return (
      <LinkCardRoot
        href={href}
        tone={tone}
        pad={padding}
        data-card=""
        data-tone={tone}
        {...(rest as ComponentPropsWithoutRef<"a">)}
      >
        {body}
      </LinkCardRoot>
    );
  }
  if (onClick) {
    return (
      <ButtonCardRoot
        type="button"
        onClick={onClick}
        tone={tone}
        pad={padding}
        data-card=""
        data-tone={tone}
        {...(rest as ComponentPropsWithoutRef<"button">)}
      >
        {body}
      </ButtonCardRoot>
    );
  }
  return (
    <CardRoot
      as={as}
      tone={tone}
      pad={padding}
      data-card=""
      data-tone={tone}
      {...rest}
    >
      {body}
    </CardRoot>
  );
}

/* ---------- Tile: a card with one big figure ---------- */

const TileIcon = styled("span")({
  display: "grid",
  placeItems: "center",
  width: 36,
  height: 36,
  borderRadius: "var(--radius-control)",
  background: "var(--color-accent-soft)",
  color: "var(--color-accent-soft-ink)",
  flex: "none",
});

const TileTop = styled("div")({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "var(--space-xs)",
  minHeight: 36,
});

const TileValue = styled("div", {
  shouldForwardProp: (p) => p !== "empty",
})<{ empty: boolean }>(({ empty }) => ({
  marginTop: "var(--space-sm)",
  fontFamily: "var(--font-display)",
  fontSize: empty ? "var(--text-md)" : "var(--text-2xl)",
  fontWeight: empty ? 600 : "var(--figure-weight)",
  lineHeight: 1.05,
  letterSpacing: empty ? 0 : "var(--tracking-display)",
  fontVariantNumeric: "tabular-nums lining-nums",
  color: empty ? "var(--color-ink-2)" : "var(--color-ink)",
  whiteSpace: "nowrap",
}));

const TileLabel = styled("div")({
  marginTop: "var(--space-2xs)",
  fontSize: "var(--text-sm)",
  fontWeight: 600,
  lineHeight: 1.35,
  color: "var(--color-ink-2)",
});

const TileSub = styled("div")({
  marginTop: 2,
  fontSize: "var(--text-xs)",
  lineHeight: 1.4,
  color: "var(--color-muted)",
  fontVariantNumeric: "tabular-nums",
});

const TileCorner = styled("span")({
  fontSize: "var(--text-xs)",
  fontWeight: 700,
  color: "var(--color-ink-2)",
  fontVariantNumeric: "tabular-nums",
});

export interface TileProps {
  /** The figure, e.g. 814. Leave undefined to show `emptyValue`. */
  value?: ReactNode;
  /** What the figure is, e.g. "Rapid". */
  label: ReactNode;
  /** Shown instead of the figure while there is none. Default "Not yet". */
  emptyValue?: ReactNode;
  icon?: UiIconName;
  /** A short fact at the top right, e.g. "+12". */
  corner?: ReactNode;
  /** One muted line under the label. */
  sub?: ReactNode;
  /** 0 to 100: a progress bar at the foot of the tile. */
  progress?: number;
  progressLabel?: string;
  /** Makes the whole tile a link. */
  href?: string;
  onClick?: () => void;
  tone?: CardTone;
  "aria-label"?: string;
}

/** A card with one big figure and its label ("814 Rapid"), an optional icon and progress bar. */
export function Tile({
  value,
  label,
  emptyValue = "Not yet",
  icon,
  corner,
  sub,
  progress,
  progressLabel,
  href,
  onClick,
  tone = "raised",
  ...rest
}: TileProps) {
  const empty = value === undefined || value === null;
  return (
    <Card href={href} onClick={onClick} tone={tone} padding="md" {...rest}>
      {(icon || corner !== undefined) && (
        <TileTop>
          {icon ? (
            <TileIcon aria-hidden>
              <UiIcon name={icon} size={20} strokeWidth={2} />
            </TileIcon>
          ) : (
            <span />
          )}
          {corner !== undefined && <TileCorner>{corner}</TileCorner>}
        </TileTop>
      )}
      <TileValue empty={empty}>{empty ? emptyValue : value}</TileValue>
      <TileLabel>{label}</TileLabel>
      {sub && <TileSub>{sub}</TileSub>}
      {progress !== undefined && (
        <div style={{ marginTop: "var(--space-sm)" }}>
          <ProgressBar
            value={progress}
            height={8}
            label={
              progressLabel ?? (typeof label === "string" ? label : undefined)
            }
          />
        </div>
      )}
    </Card>
  );
}

/* ---------- TileRow: tiles side by side, scrolling sideways on a phone ---------- */

const RowRoot = styled("div", {
  shouldForwardProp: (p) => p !== "min",
})<{ min: number }>(({ min }) => ({
  display: "grid",
  gridAutoFlow: "column",
  gridAutoColumns: `minmax(${min}px, 1fr)`,
  gap: "var(--space-sm)",
  overflowX: "auto",
  overscrollBehaviorX: "contain",
  scrollSnapType: "x mandatory",
  scrollPaddingInline: "var(--space-md)",
  // Room for the solid edges and the focus ring inside the scroller.
  padding: "4px 2px calc(var(--edge-card) + 6px)",
  margin: "-4px -2px 0",
  scrollbarWidth: "none",
  "&::-webkit-scrollbar": { display: "none" },
  "& > *": { scrollSnapAlign: "start", marginBottom: 0 },
  "@media (max-width: 599px)": {
    // Bleed to the screen edge so the next tile peeks in.
    margin: "-4px calc(-1 * var(--space-md)) 0",
    padding: "4px var(--space-md) calc(var(--edge-card) + 6px)",
    gridAutoColumns: `${min}px`,
  },
}));

export interface TileRowProps extends ComponentPropsWithoutRef<"div"> {
  /** Smallest tile width in px. Default 140. */
  minTileWidth?: number;
}

/** A row of tiles: an even grid on wide screens, a sideways scroller with the next tile peeking on phones. */
export function TileRow({
  minTileWidth = 140,
  children,
  ...rest
}: TileRowProps) {
  return (
    <RowRoot min={minTileWidth} role="list" {...rest}>
      {Children.map(children, (child) =>
        child == null ? null : (
          <div role="listitem" style={{ minWidth: 0 }}>
            {child}
          </div>
        )
      )}
    </RowRoot>
  );
}
