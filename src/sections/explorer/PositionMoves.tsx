import { Button } from "@mui/material";
import { reachedPositionTail } from "./copy";
import { styled } from "@mui/material/styles";
import { ReactNode, useEffect, useState } from "react";
import { EmptyState, Illustration, TextLink } from "@/components/ui";
import { formatCount, MastersMoves, SplitWords, UserMoves } from "./MovesList";
import { hasTinyPart, MastersBar, UserBar } from "./ResultBar";
import { useMasterPosition, useUserExplorer } from "./hooks";

export type Source = "masters" | "mine";

export interface PositionMovesProps {
  fen: string;
  /** Ply of the position (0 at the start). */
  ply: number;
  onPlay: (san: string, uci: string) => void;
  onHover?: (uci: string | undefined) => void;
  /** page: a full summary above the rows; panel: a one line summary. */
  variant?: "page" | "panel";
  /** Gets the most played move of the shown position (undefined when there is none). */
  onTopMove?: (san: string | undefined) => void;
  /** What to draw when the position is not in the master database. */
  outOfBook?: ReactNode;
}

const Skeleton = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-xs)",
  "& i": {
    display: "block",
    height: 60,
    borderRadius: "var(--radius-control)",
    background: "var(--color-inset)",
  },
  "& i:nth-of-type(2)": { opacity: 0.75 },
  "& i:nth-of-type(3)": { opacity: 0.55 },
  "& i:nth-of-type(4)": { opacity: 0.4 },
  "@media (prefers-reduced-motion: no-preference)": {
    "& i": { animation: "explorer-pulse 1.4s var(--ease-in-out) infinite" },
  },
  "@keyframes explorer-pulse": {
    "0%, 100%": { opacity: 1 },
    "50%": { opacity: 0.55 },
  },
});

const Loading = ({ label }: { label: string }) => (
  <Skeleton role="status" aria-label={label}>
    <i />
    <i />
    <i />
    <i />
  </Skeleton>
);

/** A position with no data: the illustration, then what it means. */
const Empty = ({ title, children }: { title: string; children: ReactNode }) => (
  <EmptyState
    size="inline"
    align="center"
    visualAbove
    illustration={<Illustration name="explorer" size={56} />}
    title={title}
    description={children}
  />
);

const MOBILE = "@media (max-width: 959px)";

const Summary = styled("div")({
  marginBottom: "var(--space-sm)",
  "& .count": {
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: "var(--space-sm)",
    marginBottom: "var(--space-xs)",
    fontSize: "var(--text-sm)",
    color: "var(--color-muted)",
  },
  "& .short": { display: "none" },
  [MOBILE]: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: "var(--space-sm)",
    rowGap: "var(--space-2xs)",
    marginBottom: "var(--space-xs)",
    "& .count": { marginBottom: 0, flex: "none", whiteSpace: "nowrap" },
    "& .count .tail": { display: "none" },
    "& .count .short": { display: "inline" },
    "& > span": { flex: "1 1 150px", minWidth: 0 },
    "& > p": { flexBasis: "100%", margin: 0 },
  },
  "& .count b": {
    fontSize: "var(--text-lg)",
    fontWeight: 600,
    color: "var(--color-ink)",
    fontVariantNumeric: "tabular-nums",
    letterSpacing: "var(--tracking-head)",
  },
});

const Quiet = styled("div")({
  padding: "var(--space-sm) 0",
  fontSize: "var(--text-sm)",
  lineHeight: 1.55,
  color: "var(--color-ink-2)",
  "& p": { margin: 0, maxWidth: "52ch" },
  "& p + p, & p + div": { marginTop: "var(--space-xs)" },
  "& strong": { color: "var(--color-ink)", fontWeight: 600 },
});

const ErrorBlock = ({
  what,
  message,
  onRetry,
}: {
  what: string;
  message: string;
  onRetry: () => void;
}) => (
  <Quiet role="alert">
    <p>
      <strong>{what} could not be loaded.</strong> {message}
    </p>
    <div>
      <Button size="small" variant="outlined" onClick={onRetry}>
        Try again
      </Button>
    </div>
  </Quiet>
);

function MastersView({
  fen,
  ply,
  onPlay,
  onHover,
  variant = "page",
  outOfBook,
  onTopMove,
}: PositionMovesProps) {
  const [retry, setRetry] = useState(0);
  const state = useMasterPosition(fen, retry);
  const top = state.status === "ready" ? state.data?.moves[0]?.san : undefined;
  useEffect(() => {
    onTopMove?.(top);
    return () => onTopMove?.(undefined);
  }, [top, onTopMove]);

  if (state.status === "loading")
    return <Loading label="Loading master games" />;
  if (state.status === "error")
    return (
      <ErrorBlock
        what="The master games"
        message={state.message}
        onRetry={() => setRetry((n) => n + 1)}
      />
    );
  const position = state.data;
  if (!position)
    return (
      outOfBook ?? (
        <Empty title="Out of the book">
          Fewer than five master games reached this position.
        </Empty>
      )
    );

  const { resultPct } = position;
  return (
    <>
      <Summary>
        <div className="count">
          <span>
            <b>{formatCount(position.games)}</b>
            <span className="tail"> games reached this position</span>
            <span className="short"> games</span>
          </span>
        </div>
        <MastersBar tinyNote={false} result={resultPct} size="sm" />
        {(variant === "panel" ||
          hasTinyPart([resultPct.white, resultPct.draws, resultPct.black])) && (
          <SplitWords
            a={["White wins", resultPct.white]}
            b={["draws", resultPct.draws]}
            c={["Black wins", resultPct.black]}
          />
        )}
      </Summary>
      <MastersMoves
        position={position}
        ply={ply}
        onPlay={onPlay}
        onHover={onHover}
      />
    </>
  );
}

function MineView({
  fen,
  ply,
  onPlay,
  onHover,
  variant = "page",
  onTopMove,
}: PositionMovesProps) {
  const all = useUserExplorer();
  const top =
    all.status === "ready" ? all.data.lookup(fen)?.moves[0]?.san : undefined;
  useEffect(() => {
    onTopMove?.(top);
    return () => onTopMove?.(undefined);
  }, [top, onTopMove]);

  if (all.status === "loading") return <Loading label="Loading your games" />;
  if (all.status === "error")
    return (
      <Quiet role="alert">
        <p>
          <strong>Your games could not be read.</strong> {all.message}
        </p>
      </Quiet>
    );
  const total = all.data;
  if (total.games === 0)
    return (
      <EmptyState
        size="inline"
        align="center"
        visualAbove
        illustration={<Illustration name="explorer" size={56} />}
        title="No games to learn from yet"
        description={
          total.skipped > 0
            ? `${total.skipped} saved games could not be used, because your side or the result is unknown. Add your chess.com username in Settings so your games can be told apart.`
            : "Save a game you played and this tab shows what you chose in each position and how it went."
        }
        actions={<TextLink href="/games">Go to your games</TextLink>}
      />
    );
  const position = total.lookup(fen);
  if (!position)
    return (
      <Empty title="None of your games got here">
        {`${total.games} saved ${total.games === 1 ? "game was" : "games were"} checked. Play on with the masters, or go back a move.`}
      </Empty>
    );

  const { resultPct } = position;
  return (
    <>
      <Summary>
        <div className="count">
          <span>
            <b>{position.games}</b>
            <span className="tail">{reachedPositionTail()}</span>
            <span className="short"> games</span>
          </span>
        </div>
        <UserBar
          tinyNote={false}
          size="sm"
          result={resultPct}
          counts={{
            wins: position.wins,
            draws: position.draws,
            losses: position.losses,
          }}
        />
        {(variant === "panel" ||
          hasTinyPart([resultPct.wins, resultPct.draws, resultPct.losses])) && (
          <SplitWords
            a={["won", resultPct.wins]}
            b={["drawn", resultPct.draws]}
            c={["lost", resultPct.losses]}
          />
        )}
      </Summary>
      <UserMoves
        position={position}
        ply={ply}
        onPlay={onPlay}
        onHover={onHover}
      />
    </>
  );
}

/** The moves of a position from one source, with its loading, error, empty and out of book states. */
export function PositionMoves({
  source,
  ...props
}: PositionMovesProps & { source: Source }) {
  return source === "masters" ? (
    <MastersView {...props} />
  ) : (
    <MineView {...props} />
  );
}
