import { styled } from "@mui/material/styles";
import {
  MoveSequence,
  StatusChip,
  rowHover,
  rowRecipe,
  rowSeparator,
} from "@/components/ui";
import type { ExplorerPosition, UserExplorerPosition } from "@/lib/explorer";
import { MastersBar, UserBar } from "./ResultBar";

/*
 * Moves as airy rows. The list is a size container: with room it shows the
 * move, games, results, average rating and last year; narrower (the analysis
 * side panel) it keeps move, games and results.
 */

const number = new Intl.NumberFormat("en");
export const formatCount = (n: number) => number.format(n);
export const formatShare = (pct: number) => (pct < 1 ? "<1%" : `${pct}%`);

const Frame = styled("div")({
  containerType: "inline-size",
  minWidth: 0,
});

const GRID_WIDE = "76px 64px minmax(170px, 1fr) 68px 76px";
const GRID_MID = "76px 64px minmax(120px, 1fr)";
const GRID_USER_WIDE = "76px 64px minmax(170px, 1fr) 132px";

const Head = styled("div")({
  display: "grid",
  alignItems: "end",
  columnGap: "var(--space-md)",
  padding: "0 var(--row-pad-x) var(--space-2xs)",
  fontSize: "var(--text-xs)",
  fontWeight: 500,
  color: "var(--color-muted)",
  gridTemplateColumns: GRID_MID,
  "& .num": { textAlign: "right" },
  "& .wide": { display: "none" },
  "@container (min-width: 520px)": {
    gridTemplateColumns: GRID_WIDE,
    "&[data-user='true']": { gridTemplateColumns: GRID_USER_WIDE },
    "& .wide": { display: "block" },
  },
  "@container (max-width: 359px)": {
    gridTemplateColumns: "74px 64px minmax(80px, 1fr)",
    columnGap: "var(--space-sm)",
  },
});

const List = styled("ul")({
  listStyle: "none",
  margin: "0 calc(-1 * var(--row-pad-x))",
  padding: 0,
  "& > li + li > .row::before": rowSeparator,
  "& > li:hover > .row::before, & > li:hover + li > .row::before": {
    opacity: 0,
  },
});

const Row = styled("button")({
  ...rowRecipe,
  ...rowHover,
  display: "grid",
  alignItems: "center",
  columnGap: "var(--space-md)",
  width: "100%",
  minHeight: 56,
  border: "none",
  background: "transparent",
  font: "inherit",
  textAlign: "left",
  color: "var(--color-ink-2)",
  cursor: "pointer",
  gridTemplateColumns: GRID_MID,
  "& .move": {
    fontSize: "var(--text-md)",
    fontWeight: 500,
    minWidth: 0,
  },
  "& .move > span": { fontSize: "inherit" },
  "& .games": {
    textAlign: "right",
    fontSize: "var(--text-sm)",
    color: "var(--color-ink)",
    fontVariantNumeric: "tabular-nums",
    lineHeight: 1.3,
  },
  "& .games small": {
    display: "block",
    fontSize: "var(--text-xs)",
    color: "var(--color-muted)",
  },
  "& .fig": {
    fontSize: "var(--text-sm)",
    fontVariantNumeric: "tabular-nums",
    color: "var(--color-ink-2)",
  },
  "& .wide": { display: "none" },
  "& .num": { textAlign: "right" },
  "& .stack": {
    flexDirection: "column",
    alignItems: "flex-end",
    gap: 3,
  },
  "& .note": { gridColumn: "1 / -1", marginTop: 4 },
  "@container (min-width: 520px)": {
    gridTemplateColumns: GRID_WIDE,
    "&[data-user='true']": { gridTemplateColumns: GRID_USER_WIDE },
    "& .wide": { display: "block" },
    "& .stack.wide": { display: "flex" },
    "& .narrow-only": { display: "none" },
  },
  "@container (max-width: 359px)": {
    gridTemplateColumns: "74px 64px minmax(80px, 1fr)",
    columnGap: "var(--space-sm)",
  },
  "&:focus-visible": { outlineOffset: -2 },
});

const Move = styled(MoveSequence)({
  "&&": { fontSize: "var(--text-md)", color: "var(--color-ink)" },
});

/** One row of a moves list: the same layout for both sources. */
const MoveCell = ({ san, ply }: { san: string; ply: number }) => (
  <span className="move">
    <Move moves={[san]} startPly={ply} />
  </span>
);

export interface MovesListProps {
  /** Ply of the position (0 at the start): numbers the moves. */
  ply: number;
  onPlay: (san: string, uci: string) => void;
  /** The row under the pointer or focus, for an arrow on the board. */
  onHover?: (uci: string | undefined) => void;
}

/** A touch screen has no hover: a tap would leave an arrow behind. */
const canHover = () =>
  typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches;

const hoverProps = (onHover: MovesListProps["onHover"], uci: string) => ({
  onMouseEnter: () => canHover() && onHover?.(uci),
  onMouseLeave: () => onHover?.(undefined),
  onFocus: () => onHover?.(uci),
  onBlur: () => onHover?.(undefined),
});

export function MastersMoves({
  position,
  ply,
  onPlay,
  onHover,
}: MovesListProps & { position: ExplorerPosition }) {
  return (
    <Frame>
      <Head>
        <span>Move</span>
        <span className="num">Games</span>
        <span>Results</span>
        <span className="num wide">Avg rating</span>
        <span className="num wide">Last played</span>
      </Head>
      <List aria-label="Moves played by masters">
        {position.moves.map((move) => (
          <li key={move.uci}>
            <Row
              type="button"
              className="row"
              onClick={() => onPlay(move.san, move.uci)}
              aria-label={`Play ${move.san}, ${formatCount(move.games)} games`}
              {...hoverProps(onHover, move.uci)}
            >
              <MoveCell san={move.san} ply={ply} />
              <span className="games">
                {formatCount(move.games)}
                <small>{formatShare(move.sharePct)}</small>
              </span>
              <MastersBar result={move.resultPct} />
              <span className="fig num wide">{move.avgRating}</span>
              <span className="fig num wide">{move.lastYear}</span>
            </Row>
          </li>
        ))}
      </List>
    </Frame>
  );
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

export const formatGameDate = (iso: string | undefined): string => {
  if (!iso) return "Not recorded";
  const date = new Date(`${iso.slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? iso : dateFormat.format(date);
};

export function UserMoves({
  position,
  ply,
  onPlay,
  onHover,
}: MovesListProps & { position: UserExplorerPosition }) {
  // The move the owner plays most from here, when the owner played any.
  const usual = position.moves.reduce<
    (typeof position.moves)[number] | undefined
  >(
    (best, m) => (m.userGames > (best?.userGames ?? 0) ? m : best),
    undefined
  )?.uci;
  return (
    <Frame>
      <Head data-user="true">
        <span>Move</span>
        <span className="num">Games</span>
        <span>Your results</span>
        <span className="num wide">Last played</span>
      </Head>
      <List aria-label="Moves from your games">
        {position.moves.map((move) => (
          <li key={move.uci}>
            <Row
              type="button"
              className="row"
              data-user="true"
              onClick={() => onPlay(move.san, move.uci)}
              aria-label={`Play ${move.san}, ${move.games} of your games`}
              {...hoverProps(onHover, move.uci)}
            >
              <MoveCell san={move.san} ply={ply} />
              <span className="games">
                {formatCount(move.games)}
                <small>{formatShare(move.sharePct)}</small>
              </span>
              <UserBar
                result={move.resultPct}
                counts={{
                  wins: move.wins,
                  draws: move.draws,
                  losses: move.losses,
                }}
              />
              <span className="fig num wide stack">
                {move.uci === usual && (
                  <StatusChip
                    variant="accent"
                    icon="check"
                    size="sm"
                    label="You play this"
                  />
                )}
                <span>{formatGameDate(move.lastDate)}</span>
              </span>
              {move.uci === usual && (
                <span className="note narrow-only">
                  <StatusChip
                    variant="accent"
                    icon="check"
                    size="sm"
                    label="You play this"
                  />
                </span>
              )}
            </Row>
          </li>
        ))}
      </List>
    </Frame>
  );
}

/** Full split of a position as words, under the big bar. */
export function SplitWords({
  a,
  b,
  c,
}: {
  a: [string, number];
  b: [string, number];
  c: [string, number];
}) {
  return (
    <Words>
      {[a, b, c]
        .filter(([, pct]) => pct > 0)
        .map(([word, pct]) => (
          <span key={word}>
            <b>{pct}%</b> {word}
          </span>
        ))}
    </Words>
  );
}

const Words = styled("p")({
  display: "flex",
  flexWrap: "wrap",
  gap: "var(--space-2xs) var(--space-md)",
  margin: "var(--space-xs) 0 0",
  fontSize: "var(--text-sm)",
  color: "var(--color-muted)",
  fontVariantNumeric: "tabular-nums",
  "& b": { color: "var(--color-ink)", fontWeight: 600 },
});
