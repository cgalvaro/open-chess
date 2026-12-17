import { styled } from "@mui/material/styles";
import { useEffect, useRef } from "react";
import { MoveText, moveNumberLabel, sideOfPly } from "@/components/ui";

const Root = styled("nav")({
  display: "flex",
  alignItems: "center",
  gap: 2,
  minHeight: 44,
  margin: "0 calc(-1 * var(--space-xs))",
  padding: "0 var(--space-xs)",
  overflowX: "auto",
  scrollbarWidth: "none",
  "&::-webkit-scrollbar": { display: "none" },
});

const Step = styled("button")({
  flex: "none",
  display: "inline-flex",
  justifyContent: "center",
  minWidth: 44,
  alignItems: "baseline",
  gap: "0.2em",
  minHeight: 44,
  padding: "0 var(--space-xs)",
  border: "none",
  borderRadius: "var(--radius-control)",
  background: "transparent",
  font: "inherit",
  fontSize: "var(--text-md)",
  fontWeight: 600,
  color: "var(--color-ink)",
  cursor: "pointer",
  alignSelf: "center",
  lineHeight: "44px",
  transition: "background-color var(--dur-micro) var(--ease-out)",
  "& .num": {
    fontWeight: 400,
    color: "var(--color-muted)",
    fontVariantNumeric: "tabular-nums",
  },
  "@media (hover: hover)": {
    "&:hover": { background: "var(--color-paper-2)" },
  },
  "&:active": { background: "var(--color-paper-3)" },
  "&[aria-current='step']": {
    background: "var(--color-accent-soft)",
    color: "var(--color-accent-soft-ink)",
    boxShadow: "inset 0 0 0 2px var(--color-accent)",
  },
  "&:focus-visible": {
    outline: "2px solid var(--color-focus)",
    outlineOffset: -2,
  },
});

/** The line played so far as a row of 44 px steps; tap one to go back to it. */
export function Trail({
  moves,
  onGoTo,
}: {
  moves: string[];
  onGoTo: (count: number) => void;
}) {
  const last = useRef<HTMLButtonElement>(null);
  const count = moves.length;
  useEffect(() => {
    const el = last.current;
    if (el?.parentElement)
      el.parentElement.scrollLeft = el.offsetLeft + el.offsetWidth;
  }, [count]);
  return (
    <Root aria-label="Line played">
      {moves.map((san, i) => {
        const num = moveNumberLabel(i, i === 0);
        const isLast = i === count - 1;
        return (
          <Step
            key={`${i}-${san}`}
            ref={isLast ? last : undefined}
            type="button"
            aria-current={isLast ? "step" : undefined}
            onClick={() => onGoTo(i + 1)}
          >
            {num && <span className="num">{num}</span>}
            <MoveText san={san} side={sideOfPly(i)} />
          </Step>
        );
      })}
    </Root>
  );
}
