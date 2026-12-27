import { Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { MiniBoard, ProgressBar, Section, UiIcon } from "@/components/ui";
import { HomeData } from "./hooks";
import { Block, RowsSkeleton } from "./parts";
import { POSITIONS } from "./positions";

/* The figure, the day and the way in at the left; a board at the right. It
 * looks at its own width, not the window's: when both do not fit with room to
 * read, the words take the whole line and the board steps out. */
const Fit = styled("div")({ containerType: "inline-size" });
const Layout = styled("div")({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: "var(--space-lg)",
  "& > .board": { maxWidth: 232 },
  "@container (min-width: 520px)": {
    gridTemplateColumns: "minmax(280px, 1fr) minmax(0, 232px)",
    columnGap: "var(--space-xl)",
    alignItems: "start",
  },
  "@container (max-width: 519px)": { "& > .board": { display: "none" } },
});

const Figure = styled("div")({
  "& .n": {
    display: "block",
    fontFamily: "var(--font-display)",
    fontSize: "var(--text-4xl)",
    fontWeight: "var(--figure-weight)",
    lineHeight: 0.95,
    letterSpacing: "var(--tracking-display)",
    fontVariantNumeric: "tabular-nums lining-nums",
    color: "var(--color-ink)",
  },
  "& .q": { cursor: "help" },
  "& .l": {
    display: "block",
    marginTop: "var(--space-xs)",
    fontSize: "var(--text-sm)",
    color: "var(--color-muted)",
  },
  "& .none .n": { fontSize: "var(--text-2xl)", lineHeight: 1.05 },
});

const Progress = styled("div")({
  marginTop: "var(--space-lg)",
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
  marginTop: "var(--space-lg)",
  "@media (max-width: 599px)": { "& > .MuiButton-root": { width: "100%" } },
});

/** Puzzles: the rating, today's progress against the goal and the way in. */
export function PuzzlesCard({ data }: { data: HomeData }) {
  const { ratings, puzzlesDay, streak } = data;
  return (
    <Section title="Puzzles" aria-label="Puzzles">
      <Fit>
        <Layout>
          <div>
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
                              {r.puzzle.provisional
                                ? ", still settling (?)"
                                : ""}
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
                      height={4}
                      label={`${day.solved} of ${day.goal} puzzles solved today`}
                    />
                  </Progress>
                </>
              )}
            </Block>
            <Foot>
              <Button component={NextLink} href="/puzzles" variant="outlined">
                Solve puzzles
              </Button>
            </Foot>
          </div>
          <div className="board">
            <MiniBoard
              fen={POSITIONS.backRank}
              size="100%"
              arrows={[{ from: "d1", to: "d8" }]}
              label="A back rank mate: Rd8"
            />
          </div>
        </Layout>
      </Fit>
    </Section>
  );
}
