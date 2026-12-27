import { Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import { useMemo, type ReactNode } from "react";
import {
  ItemTitle,
  MiniBoard,
  Scene,
  SceneActions,
  SceneContext,
  SceneText,
  Section,
} from "@/components/ui";
import {
  fenOfKey,
  playOnKey,
  sideWord,
  START_KEY,
  STARTERS,
  turnOf,
  type Side,
  type Starter,
} from "@/lib/repertoire";
import { Text } from "./ui";
import { plural } from "./words";

const Grid = styled("ul")({
  listStyle: "none",
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))",
  gap: "var(--space-xl) var(--space-2xl)",
  margin: 0,
  padding: 0,
});

const Body = styled("article")({
  display: "grid",
  gridTemplateColumns: "128px minmax(0, 1fr)",
  gap: "var(--space-md)",
  alignItems: "start",
});

/** The picture's position, and how many moves there are to learn. */
const factsOf = (starter: Starter) => {
  let key = START_KEY;
  const own = new Set<string>();
  for (const line of starter.lines) {
    let at = START_KEY;
    for (const uci of line) {
      if (turnOf(at) === starter.side) own.add(at);
      at = playOnKey(at, uci)?.toKey ?? at;
    }
  }
  for (const uci of starter.face) key = playOnKey(key, uci)?.toKey ?? key;
  return { moves: own.size, fen: fenOfKey(key) };
};

export function StarterCards({
  side,
  onPick,
}: {
  side: Side;
  onPick: (starter: Starter) => void;
}) {
  const starters = useMemo(
    () =>
      STARTERS.filter((s) => s.side === side).map((s) => ({
        starter: s,
        ...factsOf(s),
      })),
    [side]
  );
  return (
    <Grid aria-label="Starter repertoires">
      {starters.map(({ starter, moves, fen }) => (
        <li key={starter.id}>
          <Body>
            <MiniBoard
              fen={fen}
              size={128}
              orientation={side === "w" ? "white" : "black"}
            />
            <div>
              <ItemTitle as="h3">{starter.name}</ItemTitle>
              <Text style={{ marginTop: 4 }}>{starter.description}</Text>
              <Text style={{ marginTop: 4 }}>
                {plural(moves, "move")} to learn
              </Text>
              <Button
                variant="outlined"
                sx={{ marginTop: "var(--space-sm)" }}
                onClick={() => onPick(starter)}
                aria-label={`Start with ${starter.name}`}
              >
                Start with this
              </Button>
            </div>
          </Body>
        </li>
      ))}
    </Grid>
  );
}

/** What a side shows before it has any move. */
export function StartScreen({
  side,
  onPick,
  onBuild,
  onImport,
  toolbar,
}: {
  side: Side;
  onPick: (starter: Starter) => void;
  onBuild: () => void;
  onImport: () => void;
  toolbar: ReactNode;
}) {
  return (
    <>
      <Scene name="opening" aria-label="Start your repertoire">
        <SceneContext>{sideWord(side)} repertoire</SceneContext>
        <h1>Nothing prepared yet</h1>
        <SceneText>
          Choose one move for each position you reach, and the replies you want
          to be ready for. Then train them until they stick, and see where your
          games leave them.
        </SceneText>
        <SceneActions>
          <Button
            variant="contained"
            color="wood"
            size="hero"
            onClick={onBuild}
          >
            Build your own
          </Button>
          <Button variant="outlined" size="hero" onClick={onImport}>
            Import a PGN
          </Button>
        </SceneActions>
      </Scene>
      {toolbar}
      <Section
        title="Start from a small one"
        note="The moves masters play most, ready to change"
      >
        <StarterCards side={side} onPick={onPick} />
      </Section>
    </>
  );
}
