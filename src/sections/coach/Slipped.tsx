import { Button } from "@mui/material";
import { styled } from "@mui/material/styles";
import NextLink from "next/link";
import { MiniBoard, Section, TextLink } from "@/components/ui";
import type { Profile, SlipGame } from "@/lib/insights";
import { BoardRow } from "./BoardRow";
import { momentHref } from "./Habits";
import { conversionText } from "./words";

const Lead = styled("p")({
  margin: "0 0 var(--space-lg)",
  maxWidth: "60ch",
  fontSize: "var(--text-md)",
  lineHeight: 1.55,
  color: "var(--color-ink-2)",
  textWrap: "pretty",
});

const List = styled(BoardRow)({
  gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
  "& .who": {
    margin: "var(--space-sm) 0 0",
    fontSize: "var(--text-md)",
    fontWeight: 600,
    color: "var(--color-ink)",
  },
  "& .chances": {
    margin: "2px 0 var(--space-sm)",
    fontSize: "var(--text-sm)",
    color: "var(--color-muted)",
  },
  "& .do": {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "var(--space-xs) var(--space-md)",
  },
});

const playHref = (g: SlipGame) =>
  `/play/game?${new URLSearchParams({
    custom: "1",
    opponent: "stockfish",
    elo: "1500",
    color: g.side === "w" ? "white" : "black",
    fen: g.fen,
  })}`;

/** Winning positions that were not won, to play again against the engine. */
export function Slipped({ profile }: { profile: Profile }) {
  const { winning } = profile;
  if (!winning.games) return null;
  return (
    <Section title="Games you had won">
      <Lead>
        {conversionText(profile)}
        {winning.slipped.length > 0 &&
          " Take the winning position again and finish it."}
      </Lead>
      {winning.slipped.length > 0 && (
        <List>
          {winning.slipped.slice(0, 4).map((g) => (
            <li key={g.id}>
              <MiniBoard
                fen={g.fen}
                size="100%"
                coordinates
                orientation={g.side === "w" ? "white" : "black"}
                label={`Your winning position against ${g.opponent}`}
              />
              <p className="who">Against {g.opponent}</p>
              <p className="chances">
                {Math.round(g.win)}% winning chances for you
              </p>
              <div className="do">
                <Button
                  component={NextLink}
                  href={playHref(g)}
                  variant="outlined"
                >
                  Win it this time
                </Button>
                <TextLink href={momentHref(g.id, g.ply)}>See the game</TextLink>
              </div>
            </li>
          ))}
        </List>
      )}
    </Section>
  );
}
