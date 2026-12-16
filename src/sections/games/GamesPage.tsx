import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  InputAdornment,
  Snackbar,
  Tab,
  Tabs,
  TextField,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { useMemo, useState } from "react";
import { PageTitle } from "@/components/pageTitle";
import {
  EmptyState,
  Label,
  Meta,
  MiniBoard,
  PageHeader,
  Panel,
  ProgressBar,
  ResultTile,
  StatTile,
  TextLink,
  UiIcon,
} from "@/components/ui";
import LoadGameButton from "@/sections/loadGame/loadGameButton";
import { GamesTable } from "./GamesTable";
import { useGameSummaries } from "./useGameSummaries";

type Filter = "all" | "toReview" | "reviewed";

const Toolbar = styled("div")({
  display: "flex",
  alignItems: "flex-end",
  justifyContent: "space-between",
  gap: "var(--space-md)",
  flexWrap: "wrap",
  marginBottom: "var(--space-xs)",
  "& .MuiTabs-root": { borderBottom: 0 },
  "& .count": {
    marginLeft: 6,
    fontWeight: 400,
    color: "var(--color-muted)",
    fontVariantNumeric: "tabular-nums",
  },
  "@media (max-width: 699px)": {
    flexDirection: "column-reverse",
    alignItems: "stretch",
  },
});

const Search = styled("div")({
  width: 280,
  paddingBottom: "var(--space-xs)",
  "@media (max-width: 699px)": { width: "100%" },
});

const Body = styled("div")({
  marginTop: "var(--space-sm)",
});

const Skeleton = styled("div")({
  display: "flex",
  flexDirection: "column",
  gap: "var(--space-xs)",
  "& i": {
    display: "block",
    height: 52,
    borderRadius: "var(--radius-control)",
    background: "var(--color-paper-2)",
  },
});

/* The record in one soft panel: real figures from the saved games. */
const Figures = styled("div")({
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: "var(--space-lg) var(--space-xl)",
  "@media (max-width: 699px)": { gridTemplateColumns: "minmax(0, 1fr)" },
});

const Record = styled("div")({
  display: "flex",
  alignItems: "center",
  gap: "var(--space-md)",
  marginTop: "var(--space-xs)",
  "& > span": {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    fontSize: "var(--text-lg)",
    fontWeight: 600,
    color: "var(--color-ink)",
    fontVariantNumeric: "tabular-nums",
  },
});

const ITALIAN =
  "r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4";

export default function GamesPage() {
  const { summaries, games, loaded, deleteGame } = useGameSummaries();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [pendingDelete, setPendingDelete] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const counts = useMemo(
    () => ({
      all: summaries.length,
      toReview: summaries.filter((s) => !s.reviewed).length,
      reviewed: summaries.filter((s) => s.reviewed).length,
    }),
    [summaries]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return summaries.filter((s) => {
      if (filter === "toReview" && s.reviewed) return false;
      if (filter === "reviewed" && !s.reviewed) return false;
      if (!q) return true;
      return [s.white.name, s.black.name, s.opening.name, s.opening.eco]
        .filter(Boolean)
        .some((v) => v!.toLowerCase().includes(q));
    });
  }, [summaries, filter, query]);

  const handleCopy = async (id: number) => {
    const game = games.find((g) => g.id === id);
    if (!game) return;
    try {
      await navigator.clipboard.writeText(game.pgn);
      setToast("PGN copied");
    } catch {
      setToast("Could not copy. Your browser blocked clipboard access.");
    }
  };

  const confirmDelete = async () => {
    if (pendingDelete === null) return;
    await deleteGame(pendingDelete);
    setPendingDelete(null);
    setToast("Game deleted");
  };

  const pending = summaries.find((s) => s.id === pendingDelete);

  const record = useMemo(() => {
    const own = summaries.filter((s) => s.outcome);
    const accs = summaries
      .map((s) => s.accuracy?.own)
      .filter((a): a is number => a !== undefined);
    return {
      win: own.filter((s) => s.outcome === "win").length,
      draw: own.filter((s) => s.outcome === "draw").length,
      loss: own.filter((s) => s.outcome === "loss").length,
      own: own.length,
      accuracy: accs.length
        ? accs.reduce((a, b) => a + b, 0) / accs.length
        : undefined,
      accuracyCount: accs.length,
    };
  }, [summaries]);
  const empty = loaded && summaries.length === 0;

  return (
    <>
      <PageTitle title="Games" />
      <PageHeader
        title="Games"
        description={
          loaded && !empty
            ? `${counts.all} saved on this device, ${
                counts.toReview
                  ? `${counts.toReview} waiting for a review.`
                  : "every one reviewed."
              }`
            : undefined
        }
        actions={!empty ? <LoadGameButton label="Add game" /> : undefined}
      />

      {empty ? (
        <EmptyState
          size="page"
          illustration={
            <MiniBoard
              fen={ITALIAN}
              size="100%"
              coordinates
              label="The Italian Game after 3...Bc5"
            />
          }
          title="No saved games yet"
          description="Games you import or play here are kept on this device. A review finds the moves that decided each one."
          items={[
            <>
              <b>Import</b> from chess.com or Lichess, or paste a PGN.
            </>,
            <>
              <b>Play</b> a bot on the ladder; finished games are saved here.
            </>,
            <>
              <b>Review</b> it in Analysis for accuracy and the key mistake.
            </>,
          ]}
          actions={
            <>
              <LoadGameButton label="Add a game" />
              <TextLink href="/play">Open the ladder</TextLink>
            </>
          }
        />
      ) : (
        <section aria-busy={!loaded} aria-label="Saved games">
          {loaded && (
            <Panel
              aria-label="Your record"
              style={{ marginBottom: "var(--space-xl)" }}
            >
              <Figures>
                <div>
                  <Label>Your results</Label>
                  {record.own ? (
                    <Record
                      aria-label={`${record.win} won, ${record.draw} drawn, ${record.loss} lost`}
                    >
                      <span>
                        <ResultTile outcome="win" size={24} />
                        {record.win}
                      </span>
                      <span>
                        <ResultTile outcome="draw" size={24} />
                        {record.draw}
                      </span>
                      <span>
                        <ResultTile outcome="loss" size={24} />
                        {record.loss}
                      </span>
                    </Record>
                  ) : (
                    <Meta style={{ marginTop: "var(--space-xs)" }}>
                      Shown once a game has you as a player. Add your chess.com
                      or Lichess name in Settings.
                    </Meta>
                  )}
                </div>
                <StatTile
                  label="Your average accuracy"
                  size="md"
                  value={
                    record.accuracy !== undefined
                      ? Math.round(record.accuracy)
                      : undefined
                  }
                  emptyValue="Not yet"
                  sub={
                    record.accuracyCount
                      ? `Over ${record.accuracyCount} reviewed ${record.accuracyCount === 1 ? "game" : "games"}`
                      : "Review a game of yours to see it"
                  }
                />
                <div>
                  <StatTile
                    label="Reviewed"
                    size="md"
                    value={`${counts.reviewed} of ${counts.all}`}
                  />
                  <div style={{ marginTop: "var(--space-sm)", maxWidth: 200 }}>
                    <ProgressBar
                      value={
                        counts.all ? (counts.reviewed / counts.all) * 100 : 0
                      }
                      height={6}
                      label="Share of games reviewed"
                    />
                  </div>
                </div>
              </Figures>
            </Panel>
          )}
          <Toolbar>
            <Tabs
              value={filter}
              onChange={(_, v: Filter) => setFilter(v)}
              aria-label="Filter games"
              variant="scrollable"
              scrollButtons={false}
            >
              <Tab
                value="all"
                label={
                  <span>
                    All<span className="count">{counts.all}</span>
                  </span>
                }
              />
              <Tab
                value="toReview"
                label={
                  <span>
                    To review<span className="count">{counts.toReview}</span>
                  </span>
                }
              />
              <Tab
                value="reviewed"
                label={
                  <span>
                    Reviewed<span className="count">{counts.reviewed}</span>
                  </span>
                }
              />
            </Tabs>
            <Search>
              <TextField
                fullWidth
                type="search"
                placeholder="Player, opening or ECO"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                slotProps={{
                  htmlInput: { "aria-label": "Search games" },
                  input: {
                    startAdornment: (
                      <InputAdornment
                        position="start"
                        sx={{ color: "var(--color-muted)" }}
                      >
                        <UiIcon name="search" size={16} />
                      </InputAdornment>
                    ),
                  },
                }}
              />
            </Search>
          </Toolbar>
          <Body>
            {!loaded ? (
              <Skeleton aria-hidden>
                <i />
                <i />
                <i />
                <i />
              </Skeleton>
            ) : visible.length ? (
              <GamesTable
                games={visible}
                onCopy={handleCopy}
                onDelete={setPendingDelete}
                label="Saved games"
              />
            ) : (
              <EmptyState
                size="inline"
                title={
                  query
                    ? "No games match"
                    : filter === "toReview"
                      ? "Nothing waits for a review"
                      : "No reviewed games yet"
                }
                description={
                  query
                    ? `Nothing found for \u201c${query.trim()}\u201d. Search looks at player names and openings.`
                    : filter === "toReview"
                      ? "Every saved game has been reviewed."
                      : "Open a game in Analysis and run a review."
                }
              />
            )}
          </Body>
        </section>
      )}

      <Dialog
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        aria-labelledby="delete-game-title"
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle id="delete-game-title">Delete this game?</DialogTitle>
        <DialogContent>
          {pending
            ? `The game against ${pending.opponent.name} (${pending.dateLabel}) and its review will be removed from this device.`
            : "The game and its review will be removed from this device."}
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setPendingDelete(null)}>
            Cancel
          </Button>
          <Button variant="contained" color="error" onClick={confirmDelete}>
            Delete game
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={!!toast}
        autoHideDuration={2600}
        onClose={() => setToast(null)}
        message={toast}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        sx={{ bottom: { xs: 84, md: 24 } }}
      />
    </>
  );
}
