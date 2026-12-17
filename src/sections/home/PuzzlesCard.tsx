import { Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { Card, Illustration, ProgressBar, UiIcon } from "@/components/ui";
import { HomeData } from "./hooks";
import { Block, RowsSkeleton } from "./parts";

const Title = styled("h2")({
  margin: 0,
  fontFamily: "var(--font-display)",
  fontSize: "var(--text-lg)",
  fontWeight: "var(--title-weight)",
  letterSpacing: "var(--tracking-display)",
  color: "var(--color-ink)",
});

const Art = styled("div")({
  position: "absolute",
  top: 0,
  right: 0,
  pointerEvents: "none",
});

const Figure = styled("div")({
  marginTop: "var(--space-sm)",
  paddingRight: 88,
  "& .n": {
    display: "block",
    fontFamily: "var(--font-display)",
    fontSize: "var(--text-3xl, 36px)",
    fontWeight: "var(--figure-weight)",
    lineHeight: 1.05,
    fontVariantNumeric: "tabular-nums lining-nums",
    color: "var(--color-ink)",
  },
  "& .q": { cursor: "help" },
  "& .l": {
    display: "block",
    marginTop: 2,
    fontSize: "var(--text-sm)",
    fontWeight: 600,
    color: "var(--color-muted)",
  },
  "& .none .n": {
    fontSize: "var(--text-xl)",
    letterSpacing: "var(--tracking-display)",
  },
});

const Progress = styled("div")({
  marginTop: "var(--space-md)",
  "& .line": {
    display: "flex",
    justifyContent: "space-between",
    gap: "var(--space-sm)",
    marginBottom: "var(--space-xs)",
    fontSize: "var(--text-sm)",
    fontWeight: 600,
    color: "var(--color-ink-2)",
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
  },
  "& .streak": {
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    color: "var(--color-muted)",
  },
});

const Foot = styled("div")({
  marginTop: "var(--space-md)",
  "& > .MuiButton-root": { marginBottom: "var(--edge-button)" },
  "@media (max-width: 599px)": { "& > .MuiButton-root": { width: "100%" } },
});

/** Puzzles: the rating, today's progress against the goal and the way in. */
export function PuzzlesCard({ data }: { data: HomeData }) {
  const { ratings, puzzlesDay, streak } = data;
  return (
    <Card as="section" aria-label="Puzzles">
      <div style={{ position: "relative" }}>
        <Art aria-hidden>
          <Illustration name="puzzles" size={84} />
        </Art>
        <Title>Puzzles</Title>
      </div>
      <Block
        state={puzzlesDay}
        skeleton={<RowsSkeleton rows={1} />}
        what="Your puzzles"
      >
        {(day) => (
          <>
            <Block
              state={ratings}
              skeleton={<RowsSkeleton rows={1} />}
              what="Your puzzle rating"
            >
              {(r) => (
                <Figure>
                  {r.puzzle ? (
                    <>
                      <span className="n">
                        {r.puzzle.value}
                        {r.puzzle.provisional && (
                          <span
                            className="q"
                            title="The ? means the rating is still settling: it moves faster while you have solved few puzzles."
                          >
                            ?
                          </span>
                        )}
                      </span>
                      <span className="l">
                        Puzzle rating
                        {r.puzzle.provisional ? ", still settling (?)" : ""}
                      </span>
                    </>
                  ) : (
                    <div className="none">
                      <span className="n">Not rated yet</span>
                      <span className="l">
                        Solve a puzzle to get your first rating.
                      </span>
                    </div>
                  )}
                </Figure>
              )}
            </Block>
            <Progress>
              <div className="line">
                <span>
                  {day.solved >= day.goal
                    ? "Daily goal reached"
                    : `${day.solved} of ${day.goal} today`}
                </span>
                {streak.status === "ready" && streak.data.current > 0 && (
                  <span className="streak" title="Training streak">
                    <UiIcon name="flame" size={16} />
                    {streak.data.current}{" "}
                    {streak.data.current === 1 ? "day" : "days"}
                  </span>
                )}
              </div>
              <ProgressBar
                value={Math.min(100, (day.solved / day.goal) * 100)}
                height={10}
                label={`${day.solved} of ${day.goal} puzzles solved today`}
              />
            </Progress>
          </>
        )}
      </Block>
      <Foot>
        <Button
          component={NextLink}
          href="/puzzles"
          variant="outlined"
          size="large"
        >
          Solve puzzles
        </Button>
      </Foot>
    </Card>
  );
}
