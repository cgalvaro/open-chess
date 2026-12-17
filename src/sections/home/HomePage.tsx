import { Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { PageTitle } from "@/components/pageTitle";
import { StickyActionBar } from "@/components/ui";
import { shell } from "@/theme/tokens";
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
 * The one next step leads, full width. Under it two columns: the puzzles,
 * ratings and games on the left; the plan, ladder, streak and key moment on
 * the right. On a phone the columns dissolve into one flow ordered: plan,
 * puzzles, ratings, games, ladder, streak, key moment.
 */
const Title = styled("header")({
  display: "flex",
  alignItems: "baseline",
  flexWrap: "wrap",
  gap: "0 var(--space-md)",
  marginBottom: "var(--space-lg)",
  "& h1": {
    margin: 0,
    fontFamily: "var(--font-display)",
    fontSize: "var(--text-display)",
    lineHeight: 1.15,
    fontWeight: "var(--title-weight)",
    letterSpacing: "var(--tracking-display)",
    color: "var(--color-ink)",
  },
  "& p": {
    margin: 0,
    fontSize: "var(--text-md)",
    color: "var(--color-muted)",
  },
});

const Grid = styled("div")({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) minmax(0, 400px)",
  columnGap: "var(--space-3xl)",
  alignItems: "start",
  marginTop: "var(--space-xl)",
  "@media (max-width: 1099px)": {
    columnGap: "var(--space-xl)",
    gridTemplateColumns: "minmax(0, 1fr) minmax(0, 340px)",
  },
  "@media (max-width: 799px)": {
    display: "flex",
    flexDirection: "column",
    alignItems: "stretch",
    gap: "var(--space-2xl)",
    marginTop: "var(--space-xl)",
  },
});

const Column = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-xl)",
  minWidth: 0,
  "@media (max-width: 799px)": { display: "contents" },
});

const Aside = styled(Column)({
  "@media (min-width: 800px)": {
    position: "sticky",
    top: "var(--space-xl)",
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
      <Title>
        <h1>Today</h1>
        <p>{dateLine(data.today) || " "}</p>
      </Title>
      <NextUp state={data.next} />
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
        </Column>
        <Aside>
          <Block phone={1}>
            <TodayPlan state={plan} />
          </Block>
          <Block phone={5}>
            <LadderCard data={data} />
          </Block>
          <Block phone={6}>
            <StreakCard data={data} />
          </Block>
          <Block phone={7}>
            <KeyMoment state={data.keyMoment} />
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
