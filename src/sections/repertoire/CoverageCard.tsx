import { ToggleButton, ToggleButtonGroup } from "@mui/material";
import { styled } from "@mui/material/styles";
import { Section } from "@/components/ui";
import type { Coverage } from "@/lib/repertoire";
import { ErrorNote, Skeleton, Text } from "./ui";
import { chance } from "./words";

export const HORIZONS = [4, 6, 8, 10] as const;
/** The curve is drawn this far. */
export const CURVE_MOVES = 10;

/** The figure beside the curve; under it when there is no room for both. */
const Body = styled("div")({
  containerType: "inline-size",
  "& > .pair": {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    gap: "var(--space-md)",
  },
  "@container (min-width: 720px)": {
    "& > .pair": {
      gridTemplateColumns: "minmax(0, 5fr) minmax(0, 7fr)",
      gap: "var(--space-2xl)",
      alignItems: "start",
    },
  },
});

const Figure = styled("div")({
  "& b": {
    display: "block",
    fontFamily: "var(--font-display)",
    fontSize: "var(--text-4xl)",
    fontWeight: "var(--figure-weight)",
    lineHeight: 1,
    letterSpacing: "var(--tracking-display)",
    fontVariantNumeric: "tabular-nums lining-nums",
    color: "var(--color-ink)",
  },
  "& p": {
    margin: "var(--space-xs) 0 0",
    maxWidth: "46ch",
    fontSize: "var(--text-md)",
    lineHeight: 1.4,
    color: "var(--color-ink-2)",
  },
});

const Curve = styled("ol")({
  listStyle: "none",
  display: "grid",
  gridAutoFlow: "column",
  gridAutoColumns: "minmax(0, 1fr)",
  gap: 4,
  margin: 0,
  padding: 0,
  "& li": {
    display: "grid",
    gap: 4,
    justifyItems: "center",
    fontSize: "var(--text-xs)",
    fontVariantNumeric: "tabular-nums",
    color: "var(--color-muted)",
  },
  "& .well": {
    position: "relative",
    width: "100%",
    height: 72,
    borderRadius: "var(--radius-sm)",
    background: "var(--color-paper-3)",
    overflow: "hidden",
  },
  "& .fill": {
    position: "absolute",
    inset: 0,
    transformOrigin: "center bottom",
    background:
      "color-mix(in oklch, var(--color-accent) 38%, var(--color-paper-3))",
  },
  "& li[data-in='true'] .fill": { background: "var(--color-accent)" },
  "& li[data-in='true']": { color: "var(--color-ink)", fontWeight: 600 },
});

export function CoverageCard({
  coverage,
  horizon,
  onHorizon,
  error,
  onRetry,
}: {
  /** Undefined while the master games load. */
  coverage?: Coverage;
  horizon: number;
  onHorizon: (moves: number) => void;
  error?: string;
  onRetry: () => void;
}) {
  const share = coverage?.curve[horizon - 1] ?? 0;
  const beyond = coverage?.beyond[horizon - 1] ?? 0;
  return (
    <Section
      title="Coverage"
      note={
        <ToggleButtonGroup
          exclusive
          size="small"
          value={horizon}
          onChange={(_, value: number | null) => value && onHorizon(value)}
          aria-label="How many moves to look ahead"
          sx={{
            "@media (max-width: 599px)": {
              "& .MuiToggleButton-root": {
                paddingInline: "10px",
                whiteSpace: "nowrap",
              },
            },
          }}
        >
          {HORIZONS.map((n) => (
            <ToggleButton key={n} value={n} aria-label={`First ${n} moves`}>
              {n} moves
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      }
    >
      {error ? (
        <ErrorNote onRetry={onRetry}>
          The master games could not be loaded, so coverage cannot be worked
          out. Your repertoire and training still work.
        </ErrorNote>
      ) : !coverage ? (
        <div role="status" aria-label="Reading the master games">
          <Skeleton style={{ height: 116 }} />
        </div>
      ) : (
        <Body>
          <div className="pair">
            <Figure>
              <b>{chance(share)}</b>
              <p>
                of what you will meet in the first {horizon} moves has an
                answer, if opponents choose as masters do.
                {beyond >= 0.005 &&
                  ` In ${chance(beyond)} the master games run out before move ${horizon}; they count as covered.`}
              </p>
            </Figure>
            <div>
              <Curve aria-label="Games still in your repertoire after each move">
                {coverage.curve.map((value, i) => (
                  <li
                    key={i}
                    data-in={i < horizon}
                    aria-label={`Move ${i + 1}: ${chance(value)}`}
                  >
                    <span aria-hidden className="well">
                      <span
                        className="fill"
                        style={{
                          display: "block",
                          transform: `scaleY(${value})`,
                        }}
                      />
                    </span>
                    <span aria-hidden>{i + 1}</span>
                  </li>
                ))}
              </Curve>
              <Text style={{ marginTop: "var(--space-xs)" }}>
                Games still in your repertoire after each move
              </Text>
            </div>
          </div>
        </Body>
      )}
    </Section>
  );
}
