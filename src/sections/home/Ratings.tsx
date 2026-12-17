import { styled } from "@mui/material/styles";
import { ReactNode } from "react";
import { Tile, TextLink } from "@/components/ui";
import { HomeData, RatingStat } from "./hooks";
import { Block, RowsSkeleton } from "./parts";

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `\u2212${-n}` : "0");
const figure = (s: RatingStat) => `${s.value}${s.provisional ? "?" : ""}`;

/* Two tiles to a row on phones (an odd last one spans), one row from 600 px. */
const Grid = styled("div", {
  shouldForwardProp: (p) => p !== "count",
})<{ count: number }>(({ count }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "var(--space-sm)",
  "& > *:last-child:nth-child(odd)": { gridColumn: "1 / -1" },
  "@media (min-width: 600px)": {
    gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`,
    "& > *:last-child:nth-child(odd)": { gridColumn: "auto" },
  },
}));

const Hint = styled("p")({
  margin: "var(--space-sm) 0 0",
  fontSize: "var(--text-sm)",
  color: "var(--color-muted)",
});

const note = (s: RatingStat) =>
  [
    s.delta30d !== undefined ? "last 30 days" : null,
    s.provisional ? "settling" : null,
  ]
    .filter(Boolean)
    .join(", ");

/**
 * The ratings that exist, side by side. A rating with no data gets no tile
 * (the Puzzles card and the first game say how to start); chess.com only
 * shows when an account is linked.
 */
export function Ratings({ data }: { data: HomeData }) {
  const { ratings, chessCom } = data;
  return (
    <Block
      state={ratings}
      skeleton={<RowsSkeleton rows={1} />}
      what="Your ratings"
    >
      {(r) => {
        const tiles: ReactNode[] = [];
        if (r.play)
          tiles.push(
            <Tile
              key="play"
              icon="swords"
              label="Game rating"
              href="/play"
              value={figure(r.play)}
              corner={
                r.play.delta30d !== undefined
                  ? signed(r.play.delta30d)
                  : undefined
              }
              sub={note(r.play) || undefined}
            />
          );
        if (r.puzzle)
          tiles.push(
            <Tile
              key="puzzle"
              icon="puzzle"
              label="Puzzle rating"
              href="/puzzles"
              value={figure(r.puzzle)}
              corner={
                r.puzzle.delta30d !== undefined
                  ? signed(r.puzzle.delta30d)
                  : undefined
              }
              sub={note(r.puzzle) || undefined}
            />
          );
        if (chessCom.linked)
          tiles.push(
            <Tile
              key="cc"
              icon="user"
              label="chess.com Rapid"
              href="/settings#accounts"
              value={chessCom.rapid}
              emptyValue="Not synced"
              sub={chessCom.username}
            />
          );
        if (tiles.length === 0) return null;
        return (
          <section aria-label="Ratings">
            <Grid count={tiles.length} role="list">
              {tiles.map((t, i) => (
                <div role="listitem" key={i} style={{ minWidth: 0 }}>
                  {t}
                </div>
              ))}
            </Grid>
            {(r.play?.provisional || r.puzzle?.provisional) && (
              <Hint>
                A ? after a rating means it is still settling: it moves faster
                while you have played few games or puzzles.
              </Hint>
            )}
            {!chessCom.linked && (
              <Hint>
                <TextLink href="/settings#accounts">Link chess.com</TextLink> to
                see your Rapid rating here.
              </Hint>
            )}
          </section>
        );
      }}
    </Block>
  );
}
