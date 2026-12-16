import { styled } from "@mui/material/styles";
import { PageTitle } from "@/components/pageTitle";
import { PageHeader } from "@/components/ui";
import { useHomeData } from "./hooks";
import { KeyMoment } from "./KeyMoment";
import { NextUp } from "./NextUp";
import { Progress } from "./Progress";
import { RecentGames } from "./RecentGames";
import { TodayPlan } from "./TodayPlan";

/*
 * The one next step leads. Under it two columns that flow on their own: the
 * plan and the games on the left, figures and the key moment on the right.
 * On a phone the columns dissolve into one in the order: plan, progress,
 * key moment, games.
 */
const Grid = styled("div")({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) minmax(0, 400px)",
  columnGap: "var(--space-3xl)",
  alignItems: "start",
  marginTop: "var(--region-gap)",
  "@media (max-width: 1099px)": {
    columnGap: "var(--space-xl)",
    gridTemplateColumns: "minmax(0, 1fr) minmax(0, 340px)",
  },
  "@media (max-width: 799px)": {
    display: "flex",
    flexDirection: "column",
    gap: "var(--space-2xl)",
    marginTop: "var(--space-2xl)",
  },
});

const Column = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--region-gap)",
  minWidth: 0,
  "@media (max-width: 799px)": { display: "contents" },
});

/* The figures stay in view while the left column scrolls. */
const Aside = styled("div")({
  position: "sticky",
  top: "var(--space-xl)",
  minWidth: 0,
  "@media (max-width: 799px)": { position: "static", order: 2 },
});

const dateLine = (d: Date | null) =>
  d
    ? `${d.toLocaleDateString("en-GB", { weekday: "long" })} ${d.getDate()} ${d.toLocaleDateString("en-GB", { month: "long" })}`
    : "";

export default function HomePage() {
  const data = useHomeData();
  return (
    <>
      <PageTitle title="Home" />
      <PageHeader title="Today" description={dateLine(data.today) || " "} />
      <NextUp state={data.next} />
      <Grid>
        <Column>
          <div style={{ order: 1 }}>
            <TodayPlan state={data.plan} />
          </div>
          <div style={{ order: 3 }}>
            <KeyMoment state={data.keyMoment} />
          </div>
          <div style={{ order: 4 }}>
            <RecentGames state={data.recent} total={data.gameCount} />
          </div>
        </Column>
        <Aside>
          <Progress data={data} />
        </Aside>
      </Grid>
    </>
  );
}
