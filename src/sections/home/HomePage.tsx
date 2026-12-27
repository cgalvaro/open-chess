import { Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { PageTitle } from "@/components/pageTitle";
import { StickyActionBar } from "@/components/ui";
import { shell } from "@/theme/tokens";
import { CoachNote } from "./CoachNote";
import { useHomeData } from "./hooks";
import { KeyMoment } from "./KeyMoment";
import { NextUp } from "./NextUp";
import { LadderCard, StreakCard } from "./Progress";
import { withoutHeroDuplicate } from "./planDedupe";
import { PuzzlesCard } from "./PuzzlesCard";
import { Ratings } from "./Ratings";
import { RecentGames } from "./RecentGames";
import { TodayPlan } from "./TodayPlan";

/*
 * The photograph and the one next step lead, edge to edge. Under them a page
 * of two columns with a thin rule between them. Every block is a title and
 * its content on the same left edge: no boxes, no rules beside a title. On a
 * phone the columns dissolve into one flow: plan, puzzles, ratings, games,
 * coach, ladder, streak, key moment.
 */
const Grid = styled("div")({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) minmax(0, 380px)",
  marginTop: "var(--space-2xl)",
  "@media (max-width: 1099px)": {
    gridTemplateColumns: "minmax(0, 1fr) minmax(0, 340px)",
  },
  "@media (max-width: 799px)": {
    display: "flex",
    flexDirection: "column",
    gap: "var(--space-2xl)",
    marginTop: "var(--space-xl)",
  },
});

const Column = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-3xl)",
  minWidth: 0,
  "@media (min-width: 800px)": { paddingRight: "var(--space-2xl)" },
  "@media (max-width: 799px)": { display: "contents" },
});

const Aside = styled(Column)({
  "@media (min-width: 800px)": {
    paddingRight: 0,
    paddingLeft: "var(--space-2xl)",
    borderLeft: "1px solid var(--color-rule-2)",
  },
});

/* A block of a column, with its place in the one-column phone order. */
const Block = styled("div", {
  shouldForwardProp: (p) => p !== "phone",
})<{ phone: number }>(({ phone }) => ({
  minWidth: 0,
  "&:empty": { display: "none" },
  "@media (max-width: 799px)": { order: phone },
}));

/* The bar is for phones, and only when the hero card has no action of its own. */
const Phones = styled("div")({
  [`@media (min-width: ${shell.mobileMax + 1}px)`]: { display: "none" },
});

const dateLine = (d: Date | null) =>
  d
    ? `${d.toLocaleDateString("en-GB", { weekday: "long" })} ${d.getDate()} ${d.toLocaleDateString("en-GB", { month: "long" })}`
    : "";

export default function HomePage() {
  const data = useHomeData();
  const plan =
    data.plan.status === "ready" && data.next.status === "ready"
      ? {
          ...data.plan,
          data: withoutHeroDuplicate(data.plan.data, data.next.data.href),
        }
      : data.plan;
  return (
    <>
      <PageTitle title="Home" />
      <NextUp state={data.next} date={dateLine(data.today)} />
      <Grid>
        <Column>
          <Block phone={2}>
            <PuzzlesCard data={data} />
          </Block>
          <Block phone={3}>
            <Ratings data={data} />
          </Block>
          <Block phone={4}>
            <RecentGames state={data.recent} total={data.gameCount} />
          </Block>
          <Block phone={5}>
            <CoachNote />
          </Block>
          <Block phone={8}>
            <KeyMoment state={data.keyMoment} />
          </Block>
        </Column>
        <Aside>
          <Block phone={1}>
            <TodayPlan state={plan} />
          </Block>
          <Block phone={6}>
            <LadderCard data={data} />
          </Block>
          <Block phone={7}>
            <StreakCard data={data} />
          </Block>
        </Aside>
      </Grid>
      {data.next.status === "error" && (
        <Phones>
          <StickyActionBar label="Play">
            <Button
              component={NextLink}
              href="/play"
              variant="contained"
              size="hero"
            >
              Play
            </Button>
          </StickyActionBar>
        </Phones>
      )}
    </>
  );
}
