import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { ReactNode } from "react";
import { ResultBadge } from "./ResultBadge";
import { GameOutcome } from "./ResultTile";
import { rowHover, rowRecipe } from "./RowList";
import { UiIcon, UiIconName } from "./UiIcon";

export type TimeClass = "bullet" | "blitz" | "rapid" | "classical" | "daily";

export const TIME_CLASS: Record<
  TimeClass,
  { icon: UiIconName; label: string }
> = {
  bullet: { icon: "bullet", label: "Bullet" },
  blitz: { icon: "bolt", label: "Blitz" },
  rapid: { icon: "clock", label: "Rapid" },
  classical: { icon: "clock", label: "Classical" },
  daily: { icon: "calendar", label: "Daily" },
};

const layout = {
  ...rowRecipe,
  minHeight: "var(--row-h)",
  display: "grid",
  gridTemplateColumns: "auto minmax(0, 1fr) auto",
  alignItems: "center",
  columnGap: "var(--space-sm)",
  color: "var(--color-ink-2)",
  textDecoration: "none",
  "@media (min-width: 600px)": { columnGap: "var(--space-md)" },
  "&[aria-current='true']": { background: "var(--color-accent-soft)" },
};

const Static = styled("div")(layout);
const Linked = styled(NextLink)({
  ...layout,
  ...rowHover,
  "&:focus-visible": { outlineOffset: -2 },
});

const Main = styled("span")({ minWidth: 0, display: "block" });

const Name = styled("span")({
  display: "flex",
  alignItems: "baseline",
  gap: "var(--space-xs)",
  minWidth: 0,
  fontSize: "var(--text-md)",
  fontWeight: 600,
  lineHeight: 1.3,
  color: "var(--color-ink)",
  "& .n": {
    display: "-webkit-box",
    WebkitLineClamp: 2,
    WebkitBoxOrient: "vertical",
    overflow: "hidden",
    overflowWrap: "anywhere",
  },
  "& .r": {
    flex: "none",
    fontWeight: 500,
    fontSize: "var(--text-sm)",
    color: "var(--color-muted)",
    fontVariantNumeric: "tabular-nums",
  },
});

const Meta = styled("span")({
  display: "flex",
  alignItems: "flex-start",
  gap: 6,
  marginTop: 3,
  minWidth: 0,
  fontSize: "var(--text-sm)",
  lineHeight: 1.35,
  color: "var(--color-muted)",
  // The second line may wrap: an opening name is never cut with an ellipsis.
  "& svg": { flex: "none", marginTop: 2 },
  "& .t": { minWidth: 0, overflowWrap: "anywhere" },
});

const Figure = styled("span")({
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-end",
  "& .v": {
    fontFamily: "var(--font-display)",
    fontSize: "var(--text-lg)",
    fontWeight: "var(--figure-weight)",
    lineHeight: 1.1,
    color: "var(--color-ink)",
    fontVariantNumeric: "tabular-nums lining-nums",
  },
  "& .l": { fontSize: "var(--text-xs)", color: "var(--color-muted)" },
});

const reviewLook = {
  display: "inline-flex",
  alignItems: "center",
  gap: 4,
  height: 36,
  padding: "0 12px",
  borderRadius: "var(--radius-control)",
  background: "var(--color-surface)",
  border: "1px solid var(--color-rule)",
  boxShadow: "0 2px 0 0 var(--color-edge)",
  color: "var(--color-ink)",
  fontSize: "var(--text-sm)",
  fontWeight: 700,
  textDecoration: "none",
  whiteSpace: "nowrap" as const,
};

const ReviewTag = styled("span")(reviewLook);
const ReviewLink = styled(NextLink)({
  ...reviewLook,
  position: "relative",
  transition: "transform var(--dur-micro) var(--ease-out)",
  "@media (hover: hover)": {
    "&:hover": { background: "var(--color-paper-2)" },
  },
  "&:active": { transform: "translateY(2px)", boxShadow: "none" },
  // A 44px target around the 36px chip.
  "&::before": { content: '""', position: "absolute", inset: "-4px" },
});

const visuallyHidden = {
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;

export interface GameRowProps {
  outcome: GameOutcome;
  opponent: ReactNode;
  /** The opponent's rating, shown muted after the name. */
  rating?: number;
  timeClass?: TimeClass;
  /** One muted line: opening, date. */
  meta?: ReactNode;
  /** The owner's accuracy, 0 to 100. Without it the row offers a review. */
  accuracy?: number;
  /** Makes the whole row a link (to the game or its review). */
  href?: string;
  /** With no `href`: the Review action on the right goes here. */
  reviewHref?: string;
  /** Marks the current row. */
  current?: boolean;
}

/**
 * One game in a history list: the result badge, the opponent with their
 * rating, the time class and a short meta line, and the accuracy (or a
 * Review action) on the right. Renders an <li>; put it in a RowList.
 */
export function GameRow({
  outcome,
  opponent,
  rating,
  timeClass,
  meta,
  accuracy,
  href,
  reviewHref,
  current,
}: GameRowProps) {
  const tc = timeClass ? TIME_CLASS[timeClass] : undefined;
  const trailing =
    accuracy !== undefined ? (
      <Figure
        role="group"
        aria-label={`Accuracy ${Math.round(accuracy)} percent`}
      >
        <span className="v" aria-hidden>
          {Math.round(accuracy)}
        </span>
        <span className="l" aria-hidden>
          acc.
        </span>
      </Figure>
    ) : href ? (
      <ReviewTag>
        Review<span style={visuallyHidden}> game</span>
      </ReviewTag>
    ) : reviewHref ? (
      <ReviewLink href={reviewHref}>
        Review<span style={visuallyHidden}> game</span>
      </ReviewLink>
    ) : (
      <span />
    );
  const inner = (
    <>
      <ResultBadge outcome={outcome} />
      <Main>
        <Name>
          <span className="n">{opponent}</span>
          {rating !== undefined && <span className="r">{rating}</span>}
        </Name>
        {(tc || meta) && (
          <Meta>
            {tc && <UiIcon name={tc.icon} size={16} title={tc.label} />}
            <span className="t">
              {tc?.label}
              {tc && meta ? ", " : null}
              {meta}
            </span>
          </Meta>
        )}
      </Main>
      {trailing}
    </>
  );
  const common = {
    className: "row",
    "aria-current": current ? ("true" as const) : undefined,
  };
  return (
    <li>
      {href ? (
        <Linked href={href} {...common}>
          {inner}
        </Linked>
      ) : (
        <Static {...common}>{inner}</Static>
      )}
    </li>
  );
}
