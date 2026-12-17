import { styled } from "@mui/material/styles";
import { Card, GameOutcome, ResultBadge } from "@/components/ui";
import { Record3 } from "./gameFacts";

const Counts = styled("div")({
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: "var(--space-sm)",
  marginTop: 0,
  "& > div": { display: "flex", alignItems: "center", gap: 8, minWidth: 0 },
  "& .v": {
    fontFamily: "var(--font-display)",
    fontSize: "var(--text-xl)",
    fontWeight: "var(--figure-weight)",
    lineHeight: 1,
    color: "var(--color-ink)",
    fontVariantNumeric: "tabular-nums lining-nums",
  },
  "& .l": { fontSize: "var(--text-xs)", color: "var(--color-muted)" },
});

const Bar = styled("div")({
  display: "flex",
  gap: 2,
  height: 8,
  marginTop: "var(--space-sm)",
  borderRadius: "var(--radius-pill)",
  overflow: "hidden",
  background: "var(--color-inset)",
  "& > i": { display: "block", height: "100%" },
});

const Facts = styled("div")({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "var(--space-md)",
  marginTop: "var(--space-md)",
  paddingTop: "var(--space-sm)",
  borderTop: "1px solid var(--color-rule)",
  "& .v": {
    fontFamily: "var(--font-display)",
    fontSize: "var(--text-xl)",
    fontWeight: "var(--figure-weight)",
    lineHeight: 1.1,
    color: "var(--color-ink)",
    fontVariantNumeric: "tabular-nums lining-nums",
  },
  "& .l": {
    fontSize: "var(--text-sm)",
    fontWeight: 400,
    color: "var(--color-muted)",
    marginTop: 2,
  },
  "& .s": { fontSize: "var(--text-xs)", color: "var(--color-muted)" },
  "@media (max-width: 599px)": {
    gap: "var(--space-sm)",
    marginTop: "var(--space-sm)",
    paddingTop: "var(--space-xs)",
    "& .v": { fontSize: "var(--text-lg)" },
    "& .l": { marginTop: 0 },
  },
});

const Track = styled("div")({
  height: 6,
  marginTop: 6,
  borderRadius: "var(--radius-pill)",
  background: "var(--color-inset)",
  boxShadow: "inset 0 0 0 1px var(--color-rule)",
  overflow: "hidden",
  "& > i": {
    display: "block",
    height: "100%",
    background: "var(--color-accent)",
    borderRadius: "var(--radius-pill)",
  },
});

const SEG: Record<GameOutcome, string> = {
  win: "var(--color-accent)",
  draw: "var(--color-muted)",
  loss: "var(--color-error)",
};
const WORD: Record<GameOutcome, string> = {
  win: "Won",
  draw: "Drawn",
  loss: "Lost",
};
const O = ["win", "draw", "loss"] as const;

/** The whole library in one card: record, then average accuracy and how many were reviewed here. */
export function Summary({ r }: { r: Record3 }) {
  const own = r.win + r.draw + r.loss;
  return (
    <Card
      padding="md"
      aria-label={`Summary of ${r.total} saved games`}
      as="section"
    >
      {own ? (
        <>
          <Counts aria-label={`${r.win} won, ${r.draw} drawn, ${r.loss} lost`}>
            {O.map((o) => (
              <div key={o}>
                <ResultBadge outcome={o} size={28} />
                <div>
                  <div className="v">{r[o]}</div>
                  <div className="l">{WORD[o]}</div>
                </div>
              </div>
            ))}
          </Counts>
          <Bar aria-hidden>
            {O.map((o) =>
              r[o] ? (
                <i key={o} style={{ flex: r[o], background: SEG[o] }} />
              ) : null
            )}
          </Bar>
        </>
      ) : (
        <div
          style={{
            marginTop: 6,
            fontSize: "var(--text-sm)",
            color: "var(--color-muted)",
          }}
        >
          Wins, draws and losses show once a game has you as a player. Add your
          chess.com or Lichess name in Settings.
        </div>
      )}
      <Facts>
        <div>
          <div className="v">
            {r.accuracy !== undefined ? Math.round(r.accuracy) : "Not yet"}
          </div>
          <div className="l">Average accuracy</div>
          <div className="s">
            {r.accuracyCount
              ? `${r.accuracyCount} ${r.accuracyCount === 1 ? "game" : "games"} with a score`
              : "No scored games yet"}
          </div>
        </div>
        <div>
          <div className="v">
            {r.reviewed ? `${r.reviewed} of ${r.total}` : "None"}
          </div>
          <div className="l">
            {r.reviewed ? "Reviewed here" : "reviewed yet"}
          </div>
          {r.reviewed > 0 && (
            <Track
              role="progressbar"
              aria-label="Share of games reviewed here"
              aria-valuenow={
                r.total ? Math.round((r.reviewed / r.total) * 100) : 0
              }
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <i
                style={{
                  width: `${r.total ? (r.reviewed / r.total) * 100 : 0}%`,
                }}
              />
            </Track>
          )}
        </div>
      </Facts>
    </Card>
  );
}
