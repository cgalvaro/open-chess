import { styled } from "@mui/material/styles";
import { useMemo, type ReactNode } from "react";
import { Section } from "@/components/ui";
import {
  analyseCoverage,
  buildMap,
  compareGames,
  countStates,
  type Gap,
} from "@/lib/repertoire";
import { dueLabel } from "@/lib/puzzles/srs";
import { CoverageCard, CURVE_MOVES } from "./CoverageCard";
import { GamesList } from "./GamesList";
import { GapList } from "./GapList";
import type { MasterData, OwnerGames, Repertoire } from "./hooks";
import { Lead, LeadBar } from "./Lead";
import { RepertoireMap } from "./RepertoireMap";
import { ErrorNote, Loading } from "./ui";

const Page = styled("div")({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: "var(--region-gap)",
});

/** Two lists parted by a hairline; one under the other when a line of moves would not fit. */
const Two = styled("div")({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  rowGap: "var(--region-gap)",
  "@media (min-width: 1200px)": {
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    "& > :first-of-type": { paddingRight: "var(--space-xl)" },
    "& > :last-of-type": {
      paddingLeft: "var(--space-xl)",
      borderLeft: "1px solid var(--color-rule-2)",
    },
  },
});

export function Overview({
  repertoire,
  master,
  games,
  now,
  horizon,
  onHorizon,
  newLimit,
  onNewLimit,
  onTrain,
  onPractise,
  onOpen,
  onFill,
  toolbar,
}: {
  repertoire: Repertoire;
  master: MasterData;
  games: OwnerGames;
  now: Date;
  horizon: number;
  onHorizon: (moves: number) => void;
  newLimit: number;
  onNewLimit: (n: number) => void;
  onTrain: () => void;
  onPractise: () => void;
  onOpen: (sans: string[]) => void;
  onFill: (items: { gap: Gap; uci: string }[]) => void;
  /** Side switch and page actions, under the lead. */
  toolbar: ReactNode;
}) {
  const { graph, cards } = repertoire;
  const { settled } = master;
  const counts = countStates(graph.ownMoves, cards, now);
  const nextDue = useMemo(() => {
    const active = new Set(graph.ownMoves.map((m) => `repertoire:${m.id}`));
    const next = [...cards.entries()]
      .filter(([id]) => active.has(id))
      .map(([, card]) => Date.parse(card.due))
      .filter((t) => t > now.getTime())
      .sort((a, b) => a - b)[0];
    return next === undefined ? undefined : dueLabel(new Date(next), now);
  }, [graph, cards, now]);
  const curve = useMemo(
    () =>
      settled && analyseCoverage(settled.graph, settled.shares, CURVE_MOVES),
    [settled]
  );
  const near = useMemo(
    () => settled && analyseCoverage(settled.graph, settled.shares, horizon),
    [settled, horizon]
  );
  const map = useMemo(
    () =>
      settled && buildMap(settled.graph, settled.shares, cards, now, horizon),
    [settled, cards, now, horizon]
  );
  const report = useMemo(
    () => compareGames(games.lines, graph),
    [games.lines, graph]
  );

  return (
    <>
      <Lead
        side={graph.side}
        counts={counts}
        nextDue={nextDue}
        newLimit={newLimit}
        onNewLimit={onNewLimit}
        onTrain={onTrain}
        onPractise={onPractise}
      />
      {toolbar}
      <Page>
        <CoverageCard
          coverage={curve}
          horizon={horizon}
          onHorizon={onHorizon}
          error={settled ? undefined : master.error}
          onRetry={master.retry}
        />
        <Section title="Map" note={`Your first ${horizon} moves`}>
          {map ? (
            <RepertoireMap side={graph.side} roots={map} onOpen={onOpen} />
          ) : (
            <div>
              {master.error ? (
                <ErrorNote onRetry={master.retry}>
                  The map is drawn from the master games, which could not be
                  loaded.
                </ErrorNote>
              ) : (
                <Loading
                  label="Drawing the map"
                  heights={[47, 47, 47, 47, 47]}
                />
              )}
            </div>
          )}
        </Section>
        <Two>
          <GapList
            gaps={near?.gaps}
            horizon={horizon}
            error={settled ? undefined : master.error}
            onRetry={master.retry}
            onOpen={onOpen}
            onFill={onFill}
          />
          <GamesList
            games={games}
            report={report}
            side={graph.side}
            today={now}
            onOpen={onOpen}
          />
        </Two>
      </Page>
      <LeadBar
        counts={counts}
        newLimit={newLimit}
        onTrain={onTrain}
        onPractise={onPractise}
      />
    </>
  );
}
